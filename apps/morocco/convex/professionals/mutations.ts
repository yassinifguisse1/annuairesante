import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { mutation } from "../listingQuality/trackedMutation";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { recordProfessionalStatusEvent, sanitizeStatusReason } from "../providers/listingStatus";
import type { ListingProfileStatus, ListingStatusAction } from "../providers/validators";
import { requireProfession } from "../taxonomies/helpers";
import { lowerProfessionalVerificationForIdentityEdit } from "../verification/identityEdit";
import {
  MAXIMUM_BIO_LENGTH,
  MAXIMUM_HEADLINE_LENGTH,
  assertMemberRole,
  assertNotRemovingLastOwner,
  ensureUniqueProfessionalSlug,
  findMembership,
  professionalError,
  requireCompatibleProfessionSpecialty,
  requireProfessional,
  requireProfessionalAdmin,
  requireProfessionalMembersAdmin,
  requireProfessionalManageAccess,
  requireProfessionalPublisher,
  sanitizeDisplayName,
  sanitizeOptionalNarrative,
  sanitizeOptionalPersonName,
  sanitizeProfessionalSlug,
} from "./helpers";
import { loadProfessionalPublicationRevision } from "./present";
import { professionalMemberRoleValidator } from "./validators";

export const createProfessional = mutation({
  args: {
    slug: v.string(),
    displayName: v.string(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    headlineFr: v.optional(v.string()),
    headlineAr: v.optional(v.string()),
    headlineEn: v.optional(v.string()),
    bioFr: v.optional(v.string()),
    bioAr: v.optional(v.string()),
    bioEn: v.optional(v.string()),
    primaryProfessionId: v.optional(v.id("professions")),
    primarySpecialtyId: v.optional(v.id("specialties")),
  },
  returns: v.id("professionals"),
  handler: async (ctx, args) => {
    await requireProfessionalAdmin(ctx);
    const slug = sanitizeProfessionalSlug(args.slug);
    await ensureUniqueProfessionalSlug(ctx, slug);
    const firstName = sanitizeOptionalPersonName(args.firstName, "firstName");
    const lastName = sanitizeOptionalPersonName(args.lastName, "lastName");
    const headlineFr = sanitizeOptionalNarrative(
      args.headlineFr,
      "headlineFr",
      MAXIMUM_HEADLINE_LENGTH,
    );
    const headlineAr = sanitizeOptionalNarrative(
      args.headlineAr,
      "headlineAr",
      MAXIMUM_HEADLINE_LENGTH,
    );
    const headlineEn = sanitizeOptionalNarrative(
      args.headlineEn,
      "headlineEn",
      MAXIMUM_HEADLINE_LENGTH,
    );
    const bioFr = sanitizeOptionalNarrative(
      args.bioFr,
      "bioFr",
      MAXIMUM_BIO_LENGTH,
    );
    const bioAr = sanitizeOptionalNarrative(
      args.bioAr,
      "bioAr",
      MAXIMUM_BIO_LENGTH,
    );
    const bioEn = sanitizeOptionalNarrative(
      args.bioEn,
      "bioEn",
      MAXIMUM_BIO_LENGTH,
    );

    if (args.primarySpecialtyId !== undefined && args.primaryProfessionId === undefined) {
      professionalError(
        "PROFESSION_NOT_ASSIGNED",
        "A primary specialty requires a primary profession.",
      );
    }
    if (args.primaryProfessionId !== undefined) {
      const profession = await requireProfession(ctx, args.primaryProfessionId);
      if (profession.status !== "active") {
        professionalError(
          "INACTIVE_PROFESSION",
          "Only an active profession can be assigned to a Professional.",
        );
      }
      if (args.primarySpecialtyId !== undefined) {
        await requireCompatibleProfessionSpecialty(ctx, args.primaryProfessionId, args.primarySpecialtyId);
      }
    }

    const now = Date.now();
    const professionalId = await ctx.db.insert("professionals", {
      slug,
      displayName: sanitizeDisplayName(args.displayName),
      ...(firstName === undefined ? {} : { firstName }),
      ...(lastName === undefined ? {} : { lastName }),
      ...(headlineFr === undefined ? {} : { headlineFr }),
      ...(headlineAr === undefined ? {} : { headlineAr }),
      ...(headlineEn === undefined ? {} : { headlineEn }),
      ...(bioFr === undefined ? {} : { bioFr }),
      ...(bioAr === undefined ? {} : { bioAr }),
      ...(bioEn === undefined ? {} : { bioEn }),
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: now,
    });
    if (args.primaryProfessionId !== undefined) {
      await ctx.db.insert("professionalProfessions", {
        professionalId,
        professionId: args.primaryProfessionId,
        isPrimary: true,
        status: "active",
        updatedAt: now,
      });
      if (args.primarySpecialtyId !== undefined) {
        await ctx.db.insert("professionalSpecialties", {
          professionalId,
          professionId: args.primaryProfessionId,
          specialtyId: args.primarySpecialtyId,
          isPrimary: true,
          status: "active",
          updatedAt: now,
        });
      }
    }
    return professionalId;
  },
});

const narrativeFieldLimits = {
  headlineFr: MAXIMUM_HEADLINE_LENGTH,
  headlineAr: MAXIMUM_HEADLINE_LENGTH,
  headlineEn: MAXIMUM_HEADLINE_LENGTH,
  bioFr: MAXIMUM_BIO_LENGTH,
  bioAr: MAXIMUM_BIO_LENGTH,
  bioEn: MAXIMUM_BIO_LENGTH,
};
type NarrativeField = keyof typeof narrativeFieldLimits;
const narrativeFields = Object.keys(narrativeFieldLimits) as NarrativeField[];

function professionalNarrativePatch(
  args: Partial<Record<NarrativeField, string | null>>,
) {
  const patch: Partial<Record<NarrativeField, string | undefined>> = {};
  for (const field of narrativeFields) {
    const input = args[field];
    if (input === null) {
      patch[field] = undefined;
    } else if (input !== undefined) {
      const value = sanitizeOptionalNarrative(input, field, narrativeFieldLimits[field]);
      if (value !== undefined) patch[field] = value;
    }
  }
  return patch;
}

export const updateProfessionalProfile = mutation({
  args: {
    professionalId: v.id("professionals"),
    displayName: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    headlineFr: v.optional(v.union(v.string(), v.null())),
    headlineAr: v.optional(v.union(v.string(), v.null())),
    headlineEn: v.optional(v.union(v.string(), v.null())),
    bioFr: v.optional(v.union(v.string(), v.null())),
    bioAr: v.optional(v.union(v.string(), v.null())),
    bioEn: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalManageAccess(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "Archived Professionals cannot be edited through profile updates.",
      );
    }

    const displayName = args.displayName === undefined ? undefined : sanitizeDisplayName(args.displayName);
    const firstName = sanitizeOptionalPersonName(args.firstName, "firstName");
    const lastName = sanitizeOptionalPersonName(args.lastName, "lastName");
    await ctx.db.patch("professionals", professional._id, {
      ...(displayName === undefined ? {} : { displayName }),
      ...(firstName === undefined ? {} : { firstName }),
      ...(lastName === undefined ? {} : { lastName }),
      ...professionalNarrativePatch(args),
      updatedAt: Math.max(Date.now(), professional.updatedAt + 1),
    });
    // A new public name is no longer covered by the reviewed verification (B4).
    if (displayName !== undefined && displayName !== professional.displayName) {
      await lowerProfessionalVerificationForIdentityEdit(
        ctx, professional._id, countryUser._id, "display_name",
      );
    }
    return null;
  },
});

type ProfessionalStatusChange = {
  professional: Doc<"professionals">;
  actor: Doc<"countryUsers">;
  action: ListingStatusAction;
  newStatus: ListingProfileStatus;
  reason: string | undefined;
};

async function applyProfessionalStatusChange(
  ctx: MutationCtx,
  { professional, actor, action, newStatus, reason }: ProfessionalStatusChange,
) {
  const now = Math.max(Date.now(), professional.updatedAt + 1);
  await ctx.db.patch("professionals", professional._id, {
    profileStatus: newStatus,
    ...(newStatus === "published" ? { publishedAt: professional.publishedAt ?? now } : {}),
    updatedAt: now,
  });
  await recordProfessionalStatusEvent(ctx, professional._id, {
    action,
    previousStatus: professional.profileStatus,
    newStatus,
    reason,
    actorCountryUserId: actor._id,
    createdAt: now,
  });
}

function assertProfessionalNotArchived(professional: Doc<"professionals">, message: string) {
  if (professional.profileStatus === "archived") {
    professionalError("ARCHIVED_PROFESSIONAL_IMMUTABLE", message);
  }
}

/**
 * Publishes a draft, pending, or suspended Professional. Republishing a
 * suspended listing reverses a moderation decision, so it requires a reason.
 * `expectedRevision` comes from the review the administrator opened
 * (`listProfessionalsPendingReviewAdmin` / `getProfessionalOverviewAdmin`);
 * a listing edited since then is refused with `PROFESSIONAL_REVIEW_CHANGED`.
 */
export const publishProfessional = mutation({
  args: {
    professionalId: v.id("professionals"),
    expectedRevision: v.string(),
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    assertProfessionalNotArchived(professional, "Archived Professionals cannot be published.");
    if (professional.profileStatus === "published") return null;
    if (await loadProfessionalPublicationRevision(ctx, professional) !== args.expectedRevision) {
      professionalError(
        "PROFESSIONAL_REVIEW_CHANGED",
        "The Professional changed after the review was opened.",
      );
    }
    const reason = sanitizeStatusReason(args.reason, professional.profileStatus === "suspended");
    await applyProfessionalStatusChange(ctx, {
      professional, actor, action: "published", newStatus: "published", reason,
    });
    return null;
  },
});

/** Returns a published Professional to draft so it leaves every public surface. */
export const unpublishProfessional = mutation({
  args: { professionalId: v.id("professionals"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus !== "published") {
      professionalError(
        "INVALID_PROFESSIONAL_STATUS_TRANSITION",
        "Only a published Professional can be unpublished.",
      );
    }
    const reason = sanitizeStatusReason(args.reason, true);
    await applyProfessionalStatusChange(ctx, {
      professional, actor, action: "unpublished", newStatus: "draft", reason,
    });
    return null;
  },
});

export const suspendProfessional = mutation({
  args: { professionalId: v.id("professionals"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    assertProfessionalNotArchived(professional, "Archived Professionals cannot be suspended.");
    const reason = sanitizeStatusReason(args.reason, true);
    if (professional.profileStatus === "suspended") return null;
    await applyProfessionalStatusChange(ctx, {
      professional, actor, action: "suspended", newStatus: "suspended", reason,
    });
    return null;
  },
});

export const archiveProfessional = mutation({
  args: { professionalId: v.id("professionals"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    const reason = sanitizeStatusReason(args.reason, true);
    if (professional.profileStatus === "archived") return null;
    await applyProfessionalStatusChange(ctx, {
      professional, actor, action: "archived", newStatus: "archived", reason,
    });
    return null;
  },
});

export const assignProfessionalMember = mutation({
  args: {
    professionalId: v.id("professionals"),
    countryUserId: v.id("countryUsers"),
    role: professionalMemberRoleValidator,
  },
  returns: v.id("professionalMembers"),
  handler: async (ctx, args) => {
    await requireProfessionalMembersAdmin(ctx);
    await requireProfessional(ctx, args.professionalId);
    assertMemberRole(args.role);
    const countryUser = await ctx.db.get("countryUsers", args.countryUserId);
    if (countryUser === null || countryUser.status !== "active") {
      professionalError(
        "COUNTRY_USER_NOT_FOUND",
        "The membership target must be an active Morocco Country User.",
      );
    }
    await assertCanHoldProviderMembership(ctx, countryUser._id);

    const existing = await findMembership(
      ctx,
      args.professionalId,
      args.countryUserId,
    );
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active" && existing.role === args.role) {
        professionalError(
          "DUPLICATE_PROFESSIONAL_MEMBER",
          "This Country User already has this Professional membership.",
        );
      }
      if (existing.status === "active") {
        await assertNotRemovingLastOwner(
          ctx,
          args.professionalId,
          existing,
          args.role,
          "active",
        );
      }
      await ctx.db.patch("professionalMembers", existing._id, {
        role: args.role,
        permissions: undefined,
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("professionalMembers", {
      professionalId: args.professionalId,
      countryUserId: args.countryUserId,
      role: args.role,
      status: "active",
      updatedAt: now,
    });
  },
});

export const updateProfessionalMemberRole = mutation({
  args: {
    membershipId: v.id("professionalMembers"),
    role: professionalMemberRoleValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalMembersAdmin(ctx);
    assertMemberRole(args.role);
    const membership = await ctx.db.get(
      "professionalMembers",
      args.membershipId,
    );
    if (membership === null) {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    await assertNotRemovingLastOwner(
      ctx,
      membership.professionalId,
      membership,
      args.role,
      membership.status,
    );
    await ctx.db.patch("professionalMembers", membership._id, {
      role: args.role,
      permissions: undefined,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const archiveProfessionalMember = mutation({
  args: {
    membershipId: v.id("professionalMembers"),
    /** Set only when an administrator explicitly removes the final active owner. */
    allowLastOwnerRemoval: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalMembersAdmin(ctx);
    const membership = await ctx.db.get(
      "professionalMembers",
      args.membershipId,
    );
    if (membership === null) {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    if (membership.status === "archived") return null;
    if (args.allowLastOwnerRemoval !== true) {
      await assertNotRemovingLastOwner(
        ctx,
        membership.professionalId,
        membership,
        membership.role,
        "archived",
      );
    }
    await ctx.db.patch("professionalMembers", membership._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
