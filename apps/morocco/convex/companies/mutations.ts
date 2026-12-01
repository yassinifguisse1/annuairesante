import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation, type MutationCtx } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { appLocaleValidator } from "../localization";
import {
  MAXIMUM_COMPANY_DESCRIPTION_LENGTH,
  MAXIMUM_COMPANY_HEADLINE_LENGTH,
  MAXIMUM_COMPANY_MEMBERS,
  assertCompanyMutable,
  assertNotRemovingLastCompanyOwner,
  companyError,
  ensureUniqueCompanySlug,
  findCompanyMembership,
  requireCompany,
  requireCompanyAdmin,
  requireCompanyManageAccess,
  requireCompanyMembersAdmin,
  requireCompanyOwner,
  requireCompanyPublisher,
  sanitizeCompanyDisplayName,
  sanitizeCompanySlug,
  sanitizeOptionalCompanyNarrative,
} from "./helpers";
import { loadCompanyPublicationReview } from "./publicationReview";
import { companyMemberRoleValidator } from "./validators";

const companyNarrativeArgs = {
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  descriptionFr: v.optional(v.string()),
  descriptionAr: v.optional(v.string()),
  descriptionEn: v.optional(v.string()),
};

const companyNarrativeUpdateArgs = {
  headlineFr: v.optional(v.union(v.string(), v.null())),
  headlineAr: v.optional(v.union(v.string(), v.null())),
  headlineEn: v.optional(v.union(v.string(), v.null())),
  descriptionFr: v.optional(v.union(v.string(), v.null())),
  descriptionAr: v.optional(v.union(v.string(), v.null())),
  descriptionEn: v.optional(v.union(v.string(), v.null())),
};

type NarrativeField = keyof typeof companyNarrativeArgs;
const narrativeFields = Object.keys(companyNarrativeArgs) as NarrativeField[];

function narrativePatch(
  args: Partial<Record<NarrativeField, string>>,
): Partial<Record<NarrativeField, string>>;
function narrativePatch(
  args: Partial<Record<NarrativeField, string | null>>,
): Partial<Record<NarrativeField, string | undefined>>;
function narrativePatch(args: Partial<Record<NarrativeField, string | null>>) {
  const patch: Partial<Record<NarrativeField, string | undefined>> = {};
  for (const key of narrativeFields) {
    const input = args[key];
    if (input === null) {
      patch[key] = undefined;
    } else if (input !== undefined) {
      const maxLength = key.startsWith("headline")
        ? MAXIMUM_COMPANY_HEADLINE_LENGTH
        : MAXIMUM_COMPANY_DESCRIPTION_LENGTH;
      const value = sanitizeOptionalCompanyNarrative(input, key, maxLength);
      if (value !== undefined) patch[key] = value;
    }
  }
  return patch;
}

export const createCompany = mutation({
  args: {
    slug: v.string(),
    displayName: v.string(),
    ...companyNarrativeArgs,
  },
  returns: v.id("companies"),
  handler: async (ctx, args) => {
    await requireCompanyAdmin(ctx);
    const slug = sanitizeCompanySlug(args.slug);
    await ensureUniqueCompanySlug(ctx, slug);
    return await ctx.db.insert("companies", {
      slug,
      displayName: sanitizeCompanyDisplayName(args.displayName),
      ...narrativePatch(args),
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: Date.now(),
    });
  },
});

export const updateCompanyProfile = mutation({
  args: {
    companyId: v.id("companies"),
    displayName: v.optional(v.string()),
    ...companyNarrativeUpdateArgs,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    await ctx.db.patch("companies", company._id, {
      ...(args.displayName === undefined
        ? {}
        : { displayName: sanitizeCompanyDisplayName(args.displayName) }),
      ...narrativePatch(args),
      updatedAt: Math.max(Date.now(), company.updatedAt + 1),
    });
    return null;
  },
});

export const submitCompanyForReview = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    if (company.profileStatus !== "draft") {
      companyError(
        "INVALID_COMPANY_STATUS_TRANSITION",
        "Only a draft Company can be submitted for review.",
      );
    }
    await ctx.db.patch("companies", company._id, {
      profileStatus: "pending_review",
      updatedAt: Math.max(Date.now(), company.updatedAt + 1),
    });
    return null;
  },
});

async function publishCompanyProfile(
  ctx: MutationCtx,
  company: Doc<"companies">,
) {
  const now = Date.now();
  await ctx.db.patch("companies", company._id, {
    profileStatus: "published",
    publishedAt: company.publishedAt ?? now,
    updatedAt: now,
  });
}

export const publishCompany = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyPublisher(ctx);
    const company = await requireCompany(ctx, args.companyId);
    assertCompanyMutable(company);
    await publishCompanyProfile(ctx, company);
    return null;
  },
});

export const publishCompanyFromReview = mutation({
  args: {
    companyId: v.id("companies"),
    locale: appLocaleValidator,
    expectedRevision: v.string(),
  },
  returns: v.union(v.literal("published"), v.literal("already_published")),
  handler: async (ctx, { companyId, locale, expectedRevision }) => {
    await requireCompanyPublisher(ctx);
    const company = await requireCompany(ctx, companyId);
    if (company.profileStatus === "published") return "already_published" as const;
    if (company.profileStatus !== "pending_review") {
      companyError(
        "INVALID_COMPANY_STATUS_TRANSITION",
        "Only a Company awaiting review can be published from the review queue.",
      );
    }

    const { revision } = await loadCompanyPublicationReview(ctx, company, locale);
    if (revision !== expectedRevision) {
      companyError("COMPANY_REVIEW_CHANGED", "The Company changed after the review was opened.");
    }
    await publishCompanyProfile(ctx, company);
    return "published" as const;
  },
});

export const suspendCompany = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyPublisher(ctx);
    const company = await requireCompany(ctx, args.companyId);
    assertCompanyMutable(company);
    await ctx.db.patch("companies", company._id, {
      profileStatus: "suspended",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const archiveCompany = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyPublisher(ctx);
    const company = await requireCompany(ctx, args.companyId);
    if (company.profileStatus === "archived") return null;
    await ctx.db.patch("companies", company._id, {
      profileStatus: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const assignCompanyMember = mutation({
  args: {
    companyId: v.id("companies"),
    countryUserId: v.id("countryUsers"),
    role: companyMemberRoleValidator,
  },
  returns: v.id("companyMembers"),
  handler: async (ctx, args) => {
    const actor = await requireCompanyMembersAdmin(ctx);
    if (actor._id === args.countryUserId) {
      await requireCompanyOwner(ctx, args.companyId);
    }
    const company = await requireCompany(ctx, args.companyId);
    assertCompanyMutable(company);
    const countryUser = await ctx.db.get("countryUsers", args.countryUserId);
    if (countryUser === null || countryUser.status !== "active") {
      companyError(
        "COUNTRY_USER_NOT_FOUND",
        "The membership target must be an active Morocco Country User.",
      );
    }
    await assertCanHoldProviderMembership(ctx, countryUser._id);

    const existing = await findCompanyMembership(
      ctx,
      args.companyId,
      args.countryUserId,
    );
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active" && existing.role === args.role) {
        companyError(
          "DUPLICATE_COMPANY_MEMBER",
          "This Country User already has this Company membership.",
        );
      }
      await assertNotRemovingLastCompanyOwner(
        ctx,
        args.companyId,
        existing,
        args.role,
        "active",
      );
      await ctx.db.patch("companyMembers", existing._id, {
        role: args.role,
        status: "active",
        updatedAt: Math.max(now, existing.updatedAt + 1),
      });
      return existing._id;
    }

    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_MEMBERS + 1);
    if (memberships.length >= MAXIMUM_COMPANY_MEMBERS) {
      companyError(
        "COMPANY_MEMBER_LIMIT",
        "This Company has too many memberships.",
      );
    }

    return await ctx.db.insert("companyMembers", {
      companyId: args.companyId,
      countryUserId: args.countryUserId,
      role: args.role,
      status: "active",
      updatedAt: now,
    });
  },
});

export const updateCompanyMember = mutation({
  args: {
    membershipId: v.id("companyMembers"),
    role: companyMemberRoleValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireCompanyMembersAdmin(ctx);
    const membership = await ctx.db.get("companyMembers", args.membershipId);
    if (membership === null) {
      companyError(
        "COMPANY_MEMBER_NOT_FOUND",
        "Company membership was not found.",
      );
    }
    if (actor._id === membership.countryUserId) {
      await requireCompanyOwner(ctx, membership.companyId);
    }
    await assertNotRemovingLastCompanyOwner(
      ctx,
      membership.companyId,
      membership,
      args.role,
      membership.status,
    );
    await ctx.db.patch("companyMembers", membership._id, {
      role: args.role,
      updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
    });
    return null;
  },
});

export const archiveCompanyMember = mutation({
  args: { membershipId: v.id("companyMembers") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyMembersAdmin(ctx);
    const membership = await ctx.db.get("companyMembers", args.membershipId);
    if (membership === null) {
      companyError(
        "COMPANY_MEMBER_NOT_FOUND",
        "Company membership was not found.",
      );
    }
    if (membership.status === "archived") return null;
    await assertNotRemovingLastCompanyOwner(
      ctx,
      membership.companyId,
      membership,
      membership.role,
      "archived",
    );
    await ctx.db.patch("companyMembers", membership._id, {
      status: "archived",
      updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
    });
    return null;
  },
});
