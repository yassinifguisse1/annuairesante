import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../_generated/server";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertNotRemovingLastOwner,
  findActingMembership,
  findMembership,
  listActiveMemberships,
  professionalError,
  requireProfessional,
  requireProfessionalOwner,
} from "./helpers";
import { professionalMemberRoleValidator } from "./validators";

/**
 * The Professional team: Owners and managers of one Professional listing.
 * Owners manage it (invite, remove); managers see a read-only roster. Removed
 * members are archived rather than deleted, matching the admin member flow.
 */
export const getProfessionalTeam = query({
  args: { slug: v.string() },
  returns: v.union(v.null(), v.object({
    professionalId: v.id("professionals"),
    displayName: v.string(),
    canManage: v.boolean(),
    canLeave: v.boolean(),
    viewerMembershipId: v.id("professionalMembers"),
    members: v.array(v.object({
      membershipId: v.id("professionalMembers"),
      displayName: v.string(),
      /** Present only for an Owner viewing the roster. */
      email: v.optional(v.string()),
      role: professionalMemberRoleValidator,
      updatedAt: v.number(),
    })),
  })),
  handler: async (ctx, { slug }) => {
    const user = await requireActiveCountryUser(ctx);
    const professional = await ctx.db.query("professionals")
      .withIndex("by_slug", (q) => q.eq("slug", slug.trim())).unique();
    if (professional === null) return null;

    const membership = await findActingMembership(ctx, professional._id, user._id);
    if (membership?.status !== "active") return null;
    const isOwner = membership.role === "owner";

    const rows = await listActiveMemberships(ctx, professional._id);
    const activeOwnerCount = rows.filter((row) => row.role === "owner").length;
    const members = await Promise.all(rows.map(async (row) => {
      const account = await ctx.db.get("countryUsers", row.countryUserId);
      if (account === null) {
        professionalError("MEMBERSHIP_NOT_FOUND", "Professional member account was not found.");
      }
      return {
        membershipId: row._id,
        displayName: account.displayName,
        ...(isOwner && account.email ? { email: account.email } : {}),
        role: row.role,
        updatedAt: row.updatedAt,
      };
    }));
    members.sort((left, right) => left.displayName.localeCompare(right.displayName));
    return {
      professionalId: professional._id,
      displayName: professional.displayName,
      canManage: isOwner && professional.profileStatus !== "archived",
      canLeave: !(isOwner && activeOwnerCount <= 1),
      viewerMembershipId: membership._id,
      members,
    };
  },
});

/** An Owner removes a member from the Professional listing. */
export const removeProfessionalTeamMember = mutation({
  args: {
    professionalId: v.id("professionals"),
    membershipId: v.id("professionalMembers"),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { professionalId, membershipId, expectedUpdatedAt }) => {
    await requireProfessionalOwner(ctx, professionalId);
    const professional = await requireProfessional(ctx, professionalId);
    if (professional.profileStatus === "archived") {
      professionalError("FORBIDDEN", "Archived Professional listings cannot be edited.");
    }
    const membership = await ctx.db.get("professionalMembers", membershipId);
    if (membership === null || membership.professionalId !== professionalId || membership.status === "archived") {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    if (membership.updatedAt !== expectedUpdatedAt) {
      professionalError("PROFESSIONAL_TEAM_MEMBER_CHANGED", "This Professional membership has already changed.");
    }
    await archiveProfessionalMembership(ctx, membership);
    return null;
  },
});

/** A member leaves a Professional listing voluntarily; the last active Owner cannot. */
export const leaveProfessional = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, { professionalId }) => {
    const user = await requireActiveCountryUser(ctx);
    const membership = await findMembership(ctx, professionalId, user._id);
    if (membership === null || membership.status === "archived") {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    await archiveProfessionalMembership(ctx, membership);
    return null;
  },
});

async function archiveProfessionalMembership(ctx: MutationCtx, membership: Doc<"professionalMembers">) {
  await assertNotRemovingLastOwner(ctx, membership.professionalId, membership, membership.role, "archived");
  await ctx.db.patch("professionalMembers", membership._id, {
    status: "archived",
    updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
  });
}
