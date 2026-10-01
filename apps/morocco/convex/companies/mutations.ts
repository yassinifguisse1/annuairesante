import { v } from "convex/values";

import { mutation } from "../adminAnalytics/functions";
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
  requireCompanyPublisher,
  sanitizeCompanyDisplayName,
  sanitizeCompanySlug,
  sanitizeOptionalCompanyNarrative,
} from "./helpers";
import { companyMemberRoleValidator } from "./validators";

const companyNarrativeArgs = {
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  descriptionFr: v.optional(v.string()),
  descriptionAr: v.optional(v.string()),
  descriptionEn: v.optional(v.string()),
};

function narrativePatch(args: {
  headlineFr?: string;
  headlineAr?: string;
  headlineEn?: string;
  descriptionFr?: string;
  descriptionAr?: string;
  descriptionEn?: string;
}) {
  const patch: {
    headlineFr?: string;
    headlineAr?: string;
    headlineEn?: string;
    descriptionFr?: string;
    descriptionAr?: string;
    descriptionEn?: string;
  } = {};

  for (const locale of ["Fr", "Ar", "En"] as const) {
    const headlineKey = ("headline" + locale) as
      "headlineFr" | "headlineAr" | "headlineEn";
    const descriptionKey = ("description" + locale) as
      "descriptionFr" | "descriptionAr" | "descriptionEn";
    if (args[headlineKey] !== undefined) {
      const value = sanitizeOptionalCompanyNarrative(
        args[headlineKey],
        headlineKey,
        MAXIMUM_COMPANY_HEADLINE_LENGTH,
      );
      if (value !== undefined) patch[headlineKey] = value;
    }
    if (args[descriptionKey] !== undefined) {
      const value = sanitizeOptionalCompanyNarrative(
        args[descriptionKey],
        descriptionKey,
        MAXIMUM_COMPANY_DESCRIPTION_LENGTH,
      );
      if (value !== undefined) patch[descriptionKey] = value;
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
    ...companyNarrativeArgs,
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
      updatedAt: Date.now(),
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
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const publishCompany = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyPublisher(ctx);
    const company = await requireCompany(ctx, args.companyId);
    assertCompanyMutable(company);
    const now = Date.now();
    await ctx.db.patch("companies", company._id, {
      profileStatus: "published",
      publishedAt: company.publishedAt ?? now,
      updatedAt: now,
    });
    return null;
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
    await requireCompanyMembersAdmin(ctx);
    const company = await requireCompany(ctx, args.companyId);
    assertCompanyMutable(company);
    const countryUser = await ctx.db.get("countryUsers", args.countryUserId);
    if (countryUser === null || countryUser.status !== "active") {
      companyError(
        "COUNTRY_USER_NOT_FOUND",
        "The membership target must be an active Morocco Country User.",
      );
    }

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
        updatedAt: now,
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
    await requireCompanyMembersAdmin(ctx);
    const membership = await ctx.db.get("companyMembers", args.membershipId);
    if (membership === null) {
      companyError(
        "COMPANY_MEMBER_NOT_FOUND",
        "Company membership was not found.",
      );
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
      updatedAt: Date.now(),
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
      updatedAt: Date.now(),
    });
    return null;
  },
});
