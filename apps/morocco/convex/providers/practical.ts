import { ConvexError, v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../_generated/server";
import {
  assertCompanyMutable,
  requireCompanyManageAccess,
} from "../companies/helpers";
import {
  requireProfessional,
  requireProfessionalManageAccess,
} from "../professionals/helpers";
import { assertStorageIdUnused } from "../verification/helpers";
import { applicableProfessionalRegistrationKeys } from "./registration";
import {
  professionalRegistrationKeyValidator,
  sanitizeRegistrationNumber,
} from "./registrationValidators";
import {
  consultationFeeValidator,
  isAllowedProfileImageType,
  MAXIMUM_PROFILE_IMAGE_BYTES,
  openingHoursValidator,
  sanitizeConsultationFee,
  sanitizeOpeningHours,
} from "./practicalValidators";

/**
 * Practical details a provider manages for its public profile: a profile
 * image (professional photo or company logo), opening hours and, for
 * Professionals, an indicative consultation fee.
 */

function practicalError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

const profileTargetValidator = v.union(
  v.object({ kind: v.literal("professional"), id: v.id("professionals") }),
  v.object({ kind: v.literal("company"), id: v.id("companies") }),
);

async function requireEditableProfessional(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
) {
  await requireProfessionalManageAccess(ctx, professionalId);
  const professional = await requireProfessional(ctx, professionalId);
  if (professional.profileStatus === "archived") {
    practicalError(
      "ARCHIVED_PROFESSIONAL_IMMUTABLE",
      "Archived Professionals cannot be edited.",
    );
  }
  return professional;
}

async function requireEditableCompany(
  ctx: MutationCtx,
  companyId: Id<"companies">,
) {
  const { company } = await requireCompanyManageAccess(ctx, companyId);
  assertCompanyMutable(company);
  return company;
}

/**
 * Checks a fresh upload. Returns false after deleting a file that cannot be a
 * profile image: the caller must then return without throwing, because a
 * thrown error would roll the deletion back.
 */
async function validateProfileImage(
  ctx: MutationCtx,
  storageId: Id<"_storage">,
  declaredContentType: string,
): Promise<boolean> {
  const metadata = await ctx.db.system.get("_storage", storageId);
  if (metadata === null) {
    practicalError("INVALID_PROFILE_IMAGE", "Uploaded image was not found.");
  }
  // Never let a private verification document become a public image.
  await assertStorageIdUnused(ctx, storageId);
  const [professionalHit, companyHit] = await Promise.all([
    ctx.db
      .query("professionals")
      .withIndex("by_photo_storage_id", (q) => q.eq("photoStorageId", storageId))
      .first(),
    ctx.db
      .query("companies")
      .withIndex("by_logo_storage_id", (q) => q.eq("logoStorageId", storageId))
      .first(),
  ]);
  if (professionalHit !== null || companyHit !== null) {
    practicalError(
      "INVALID_PROFILE_IMAGE",
      "This image is already used by another profile.",
    );
  }
  const storedType = metadata.contentType ?? "";
  const contentType = storedType.length > 0 ? storedType : declaredContentType;
  if (
    metadata.size > MAXIMUM_PROFILE_IMAGE_BYTES ||
    !isAllowedProfileImageType(contentType) ||
    contentType !== declaredContentType
  ) {
    await ctx.storage.delete(storageId);
    return false;
  }
  return true;
}

export const generateProfileImageUploadUrl = mutation({
  args: { target: profileTargetValidator },
  returns: v.string(),
  handler: async (ctx, args) => {
    if (args.target.kind === "professional") {
      await requireEditableProfessional(ctx, args.target.id);
    } else {
      await requireEditableCompany(ctx, args.target.id);
    }
    return await ctx.storage.generateUploadUrl();
  },
});

/** Returns "rejected" when the file was not an allowed image (now deleted). */
export const setProfileImage = mutation({
  args: {
    target: profileTargetValidator,
    storageId: v.id("_storage"),
    contentType: v.string(),
  },
  returns: v.union(v.literal("saved"), v.literal("rejected")),
  handler: async (ctx, args) => {
    const now = Date.now();
    if (args.target.kind === "professional") {
      const professional = await requireEditableProfessional(
        ctx,
        args.target.id,
      );
      if (!(await validateProfileImage(ctx, args.storageId, args.contentType))) {
        return "rejected";
      }
      const previous = professional.photoStorageId;
      await ctx.db.patch("professionals", professional._id, {
        photoStorageId: args.storageId,
        updatedAt: now,
      });
      if (previous !== undefined) await ctx.storage.delete(previous);
    } else {
      const company = await requireEditableCompany(ctx, args.target.id);
      if (!(await validateProfileImage(ctx, args.storageId, args.contentType))) {
        return "rejected";
      }
      const previous = company.logoStorageId;
      await ctx.db.patch("companies", company._id, {
        logoStorageId: args.storageId,
        updatedAt: Math.max(now, company.updatedAt + 1),
      });
      if (previous !== undefined) await ctx.storage.delete(previous);
    }
    return "saved";
  },
});

export const removeProfileImage = mutation({
  args: { target: profileTargetValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const now = Date.now();
    if (args.target.kind === "professional") {
      const professional = await requireEditableProfessional(
        ctx,
        args.target.id,
      );
      if (professional.photoStorageId === undefined) return null;
      await ctx.db.patch("professionals", professional._id, {
        photoStorageId: undefined,
        updatedAt: now,
      });
      await ctx.storage.delete(professional.photoStorageId);
    } else {
      const company = await requireEditableCompany(ctx, args.target.id);
      if (company.logoStorageId === undefined) return null;
      await ctx.db.patch("companies", company._id, {
        logoStorageId: undefined,
        updatedAt: Math.max(now, company.updatedAt + 1),
      });
      await ctx.storage.delete(company.logoStorageId);
    }
    return null;
  },
});

export const updateProfessionalPracticalDetails = mutation({
  args: {
    professionalId: v.id("professionals"),
    openingHours: v.union(openingHoursValidator, v.null()),
    consultationFee: v.union(consultationFeeValidator, v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const professional = await requireEditableProfessional(
      ctx,
      args.professionalId,
    );
    await ctx.db.patch("professionals", professional._id, {
      openingHours:
        args.openingHours === null
          ? undefined
          : sanitizeOpeningHours(args.openingHours, practicalError),
      consultationFee:
        args.consultationFee === null
          ? undefined
          : sanitizeConsultationFee(args.consultationFee, practicalError),
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const updateCompanyPracticalDetails = mutation({
  args: {
    companyId: v.id("companies"),
    openingHours: v.union(openingHoursValidator, v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const company = await requireEditableCompany(ctx, args.companyId);
    await ctx.db.patch("companies", company._id, {
      openingHours:
        args.openingHours === null
          ? undefined
          : sanitizeOpeningHours(args.openingHours, practicalError),
      updatedAt: Math.max(Date.now(), company.updatedAt + 1),
    });
    return null;
  },
});

const nullableString = v.union(v.string(), v.null());

const practicalDetailsValidator = v.object({
  registration: v.object({
    inpe: nullableString,
    ordreNumber: nullableString,
    ice: nullableString,
    rcNumber: nullableString,
    locked: v.boolean(),
    /** Fields the editor should show; empty when none apply. */
    applicable: v.array(
      v.union(
        professionalRegistrationKeyValidator,
        v.literal("ice"),
        v.literal("rcNumber"),
      ),
    ),
  }),
  imageUrl: v.union(v.string(), v.null()),
  openingHours: v.union(openingHoursValidator, v.null()),
  consultationFee: v.union(consultationFeeValidator, v.null()),
});

/** Editor view of the practical details; managers and admins only. */
export const getPracticalDetails = query({
  args: { target: profileTargetValidator },
  returns: practicalDetailsValidator,
  handler: async (ctx, args) => {
    if (args.target.kind === "professional") {
      await requireProfessionalManageAccess(ctx, args.target.id);
      const professional = await requireProfessional(ctx, args.target.id);
      return {
        registration: {
          inpe: professional.inpe ?? null,
          ordreNumber: professional.ordreNumber ?? null,
          ice: null,
          rcNumber: null,
          locked: professional.verificationStatus === "professional_verified",
          applicable: await applicableProfessionalRegistrationKeys(
            ctx,
            professional._id,
          ),
        },
        imageUrl: professional.photoStorageId
          ? await ctx.storage.getUrl(professional.photoStorageId)
          : null,
        openingHours: professional.openingHours ?? null,
        consultationFee: professional.consultationFee ?? null,
      };
    }
    const { company } = await requireCompanyManageAccess(ctx, args.target.id);
    return {
      registration: {
        inpe: null,
        ordreNumber: null,
        ice: company.ice ?? null,
        rcNumber: company.rcNumber ?? null,
        locked: company.verificationStatus === "company_verified",
        applicable: ["ice" as const, "rcNumber" as const],
      },
      imageUrl: company.logoStorageId
        ? await ctx.storage.getUrl(company.logoStorageId)
        : null,
      openingHours: company.openingHours ?? null,
      consultationFee: null,
    };
  },
});

function normalized(
  key: Parameters<typeof sanitizeRegistrationNumber>[0],
  value: string | null,
): string | undefined {
  if (value === null || value.trim() === "") return undefined;
  return sanitizeRegistrationNumber(key, value, practicalError);
}

function assertUnlockedChange(
  locked: boolean,
  changes: readonly [string | undefined, string | undefined][],
) {
  if (locked && changes.some(([next, current]) => next !== current)) {
    practicalError(
      "REGISTRATION_LOCKED",
      "Registration numbers of a verified listing can only be changed by the Annuaire Santé team.",
    );
  }
}

/**
 * Declares the INPE and Ordre numbers. An INPE belongs to one listing only,
 * and a verified listing keeps the numbers that were checked.
 */
export const updateProfessionalRegistration = mutation({
  args: {
    professionalId: v.id("professionals"),
    inpe: v.union(v.string(), v.null()),
    ordreNumber: v.union(v.string(), v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const professional = await requireEditableProfessional(
      ctx,
      args.professionalId,
    );
    const inpe = normalized("inpe", args.inpe);
    const ordreNumber = normalized("ordreNumber", args.ordreNumber);
    const applicable = await applicableProfessionalRegistrationKeys(
      ctx,
      professional._id,
    );
    if (
      (inpe !== undefined && !applicable.includes("inpe")) ||
      (ordreNumber !== undefined && !applicable.includes("ordreNumber"))
    ) {
      practicalError(
        "REGISTRATION_NOT_APPLICABLE",
        "This registration number does not apply to the listing's professions.",
      );
    }
    assertUnlockedChange(
      professional.verificationStatus === "professional_verified",
      [
        [inpe, professional.inpe],
        [ordreNumber, professional.ordreNumber],
      ],
    );
    if (inpe !== undefined) {
      const holder = await ctx.db
        .query("professionals")
        .withIndex("by_inpe", (q) => q.eq("inpe", inpe))
        .first();
      if (holder !== null && holder._id !== professional._id) {
        practicalError(
          "REGISTRATION_NUMBER_TAKEN",
          "This INPE is already declared on another listing.",
        );
      }
    }
    await ctx.db.patch("professionals", professional._id, {
      inpe,
      ordreNumber,
      updatedAt: Date.now(),
    });
    return null;
  },
});

/** Declares the ICE and RC numbers, with the same rules as Professionals. */
export const updateCompanyRegistration = mutation({
  args: {
    companyId: v.id("companies"),
    ice: v.union(v.string(), v.null()),
    rcNumber: v.union(v.string(), v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const company = await requireEditableCompany(ctx, args.companyId);
    const ice = normalized("ice", args.ice);
    const rcNumber = normalized("rcNumber", args.rcNumber);
    assertUnlockedChange(company.verificationStatus === "company_verified", [
      [ice, company.ice],
      [rcNumber, company.rcNumber],
    ]);
    if (ice !== undefined) {
      const holder = await ctx.db
        .query("companies")
        .withIndex("by_ice", (q) => q.eq("ice", ice))
        .first();
      if (holder !== null && holder._id !== company._id) {
        practicalError(
          "REGISTRATION_NUMBER_TAKEN",
          "This ICE is already declared on another listing.",
        );
      }
    }
    await ctx.db.patch("companies", company._id, {
      ice,
      rcNumber,
      updatedAt: Math.max(Date.now(), company.updatedAt + 1),
    });
    return null;
  },
});
