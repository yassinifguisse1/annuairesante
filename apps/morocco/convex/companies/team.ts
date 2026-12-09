import { v } from "convex/values";

import { mutation, query } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { requireActiveCountryUser } from "../users/helpers";
import {
  MAXIMUM_COMPANY_MEMBERS,
  assertCompanyMutable,
  assertNotRemovingLastCompanyOwner,
  companyError,
  findActingCompanyMembership,
  hasCompanyCrmRole,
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
    members: v.array(v.object({
      membershipId: v.id("companyMembers"),
      displayName: v.string(),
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

    const rows = await ctx.db.query("companyMembers")
      .withIndex("by_company", (q) => q.eq("companyId", company._id))
      .take(MAXIMUM_COMPANY_MEMBERS + 1);
    if (rows.length > MAXIMUM_COMPANY_MEMBERS) {
      companyError("COMPANY_MEMBER_LIMIT", "This Company has too many memberships.");
    }

    const members = await Promise.all(rows.map(async (row) => {
      const account = await ctx.db.get("countryUsers", row.countryUserId);
      if (account === null) {
        companyError("COMPANY_MEMBER_ACCOUNT_NOT_FOUND", "Company member account was not found.");
      }
      return {
        membershipId: row._id,
        displayName: account.displayName,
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
      canManage: membership.role === "owner" && company.profileStatus !== "archived",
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
    const membership = await ctx.db.get("companyMembers", membershipId);
    if (membership === null || membership.companyId !== companyId || membership.status === "archived") {
      companyError("COMPANY_MEMBER_NOT_FOUND", "Company team member was not found.");
    }
    if (membership.updatedAt !== expectedUpdatedAt) {
      companyError("COMPANY_TEAM_MEMBER_CHANGED", "This Company membership has already changed.");
    }
    if (membership.role === role && membership.status === status) return;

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
  },
});
