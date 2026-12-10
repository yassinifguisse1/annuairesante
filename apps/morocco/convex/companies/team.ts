import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertCompanyMutable,
  assertNotRemovingLastCompanyOwner,
  companyError,
  findActingCompanyMembership,
  findCompanyMembership,
  hasCompanyCrmRole,
  listCurrentCompanyMembers,
  requireCompany,
  requireCompanyOwner,
} from "./helpers";
import { companyMemberRoleValidator, companyMemberStatusValidator } from "./validators";

export const getCompanyTeam = query({
  args: { slug: v.string() },
  returns: v.union(v.null(), v.object({
    companyId: v.id("companies"),
    displayName: v.string(),
    canManage: v.boolean(),
    viewerMembershipId: v.id("companyMembers"),
    members: v.array(v.object({
      membershipId: v.id("companyMembers"),
      displayName: v.string(),
      /** Present only for an Owner viewing the roster. */
      email: v.optional(v.string()),
      role: companyMemberRoleValidator,
      status: companyMemberStatusValidator,
      updatedAt: v.number(),
      hasCrmAccess: v.boolean(),
    })),
  })),
  handler: async (ctx, { slug }) => {
    const user = await requireActiveCountryUser(ctx);
    const company = await ctx.db.query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", slug.trim())).unique();
    if (company === null) return null;

    const membership = await findActingCompanyMembership(ctx, company._id, user._id);
    if (membership?.status !== "active" ||
        (membership.role !== "owner" && membership.role !== "manager")) return null;
    const isOwner = membership.role === "owner";

    // Removed (archived) memberships are kept for Lead history but leave the roster.
    const rows = await listCurrentCompanyMembers(ctx, company._id);
    const members = await Promise.all(rows.map(async (row) => {
      const account = await ctx.db.get("countryUsers", row.countryUserId);
      if (account === null) {
        companyError("COMPANY_MEMBER_ACCOUNT_NOT_FOUND", "Company member account was not found.");
      }
      return {
        membershipId: row._id,
        displayName: account.displayName,
        ...(isOwner && account.email ? { email: account.email } : {}),
        role: row.role,
        status: row.status,
        updatedAt: row.updatedAt,
        hasCrmAccess: account.status === "active" && row.status === "active" && hasCompanyCrmRole(row.role),
      };
    }));
    members.sort((left, right) => left.displayName.localeCompare(right.displayName));
    return {
      companyId: company._id,
      displayName: company.displayName,
      canManage: isOwner && company.profileStatus !== "archived",
      viewerMembershipId: membership._id,
      members,
    };
  },
});

export const updateCompanyTeamMember = mutation({
  args: {
    companyId: v.id("companies"),
    membershipId: v.id("companyMembers"),
    role: companyMemberRoleValidator,
    status: v.union(v.literal("active"), v.literal("suspended")),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { companyId, membershipId, role, status, expectedUpdatedAt }) => {
    await requireCompanyOwner(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    const membership = await requireCurrentTeamMembership(ctx, companyId, membershipId, expectedUpdatedAt);
    if (membership.role === role && membership.status === status) return null;

    if (status === "active") {
      const account = await ctx.db.get("countryUsers", membership.countryUserId);
      if (account?.status !== "active") {
        companyError("COMPANY_MEMBER_ACCOUNT_NOT_FOUND", "An active member account is required.");
      }
      if (membership.status !== "active") {
        await assertCanHoldProviderMembership(ctx, membership.countryUserId);
      }
    }
    await assertNotRemovingLastCompanyOwner(ctx, companyId, membership, role, status);
    await ctx.db.patch("companyMembers", membershipId, {
      role,
      status,
      updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
    });
    return null;
  },
});

/**
 * An Owner removes a member from the Company Team. The row is archived rather
 * than deleted so Lead assignments that reference it stay resolvable (shown as
 * inactive until reassigned); a later invitation reactivates the same row.
 */
export const removeCompanyTeamMember = mutation({
  args: {
    companyId: v.id("companies"),
    membershipId: v.id("companyMembers"),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { companyId, membershipId, expectedUpdatedAt }) => {
    await requireCompanyOwner(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    const membership = await requireCurrentTeamMembership(ctx, companyId, membershipId, expectedUpdatedAt);
    await archiveCompanyMembership(ctx, membership);
    return null;
  },
});

/** A member leaves a Company Team voluntarily; the last active Owner cannot. */
export const leaveCompany = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, { companyId }) => {
    const user = await requireActiveCountryUser(ctx);
    const membership = await findCompanyMembership(ctx, companyId, user._id);
    if (membership === null || membership.status === "archived") {
      companyError("COMPANY_MEMBER_NOT_FOUND", "Company team member was not found.");
    }
    await archiveCompanyMembership(ctx, membership);
    return null;
  },
});

async function requireCurrentTeamMembership(
  ctx: MutationCtx,
  companyId: Doc<"companies">["_id"],
  membershipId: Doc<"companyMembers">["_id"],
  expectedUpdatedAt: number,
) {
  const membership = await ctx.db.get("companyMembers", membershipId);
  if (membership === null || membership.companyId !== companyId || membership.status === "archived") {
    companyError("COMPANY_MEMBER_NOT_FOUND", "Company team member was not found.");
  }
  if (membership.updatedAt !== expectedUpdatedAt) {
    companyError("COMPANY_TEAM_MEMBER_CHANGED", "This Company membership has already changed.");
  }
  return membership;
}

async function archiveCompanyMembership(ctx: MutationCtx, membership: Doc<"companyMembers">) {
  await assertNotRemovingLastCompanyOwner(ctx, membership.companyId, membership, membership.role, "archived");
  await ctx.db.patch("companyMembers", membership._id, {
    status: "archived",
    updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
  });
}
