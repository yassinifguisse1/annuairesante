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
import { applicableProfessionalRegistrationKeys } from "./registration";
import {
  professionalRegistrationKeyValidator,
  sanitizeRegistrationNumber,
} from "./registrationValidators";
import {
  consultationFeeValidator,
  sanitizeConsultationFee,
} from "./practicalValidators";

/**
 * Practical details a provider manages for its public profile: registration
 * numbers and, for Professionals, an indicative consultation fee. The Profile
 * Image lives in `listingMedia` and Opening Hours in `openingHours`; the
 * Practical details editor section shows all of them together.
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

export const updateProfessionalPracticalDetails = mutation({
  args: {
    professionalId: v.id("professionals"),
    consultationFee: v.union(consultationFeeValidator, v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const professional = await requireEditableProfessional(
      ctx,
      args.professionalId,
    );
    await ctx.db.patch("professionals", professional._id, {
      consultationFee:
        args.consultationFee === null
          ? undefined
          : sanitizeConsultationFee(args.consultationFee, practicalError),
      updatedAt: Date.now(),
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
