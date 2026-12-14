import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import {
  canManageProfessionalTeam,
  canManageTargetProfessionalMember,
  canViewProfessionalTeam,
  isCustomProfessionalPermissions,
  professionalMemberPermissionValidator,
  resolveProfessionalPermissions,
  samePermissionList,
  storedProfessionalPermissions,
} from "../providers/permissions";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertMemberRole,
  assertNotRemovingLastOwner,
  findActingMembership,
  findMembership,
  listCurrentMemberships,
  professionalError,
  requireProfessional,
  requireProfessionalTeamManager,
} from "./helpers";
import {
  professionalMemberRoleValidator,
  professionalMemberStatusValidator,
} from "./validators";

/**
 * The Professional team: Owners and delegated members of one Professional listing.
 * Members with `team.view` see the roster; Owners and members with `team.manage`
 * see member email addresses and manage roles, permissions, status, invitations,
 * and removals. Only Owners can manage Owners or grant `team.manage`.
 */
export const getProfessionalTeam = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      professionalId: v.id("professionals"),
      displayName: v.string(),
      canManage: v.boolean(),
      canManageOwners: v.boolean(),
      canGrantTeamManage: v.boolean(),
      canLeave: v.boolean(),
      viewerMembershipId: v.id("professionalMembers"),
      viewerRole: professionalMemberRoleValidator,
      viewerPermissions: v.array(professionalMemberPermissionValidator),
      members: v.array(
        v.object({
          membershipId: v.id("professionalMembers"),
          displayName: v.string(),
          /** Present only for viewers who can manage the team. */
          email: v.optional(v.string()),
          role: professionalMemberRoleValidator,
          status: professionalMemberStatusValidator,
          permissions: v.array(professionalMemberPermissionValidator),
          hasCustomPermissions: v.boolean(),
          isEditable: v.boolean(),
          isRemovable: v.boolean(),
          updatedAt: v.number(),
        }),
      ),
    }),
  ),
  handler: async (ctx, { slug }) => {
    const user = await requireActiveCountryUser(ctx);
    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (q) => q.eq("slug", slug.trim()))
      .unique();
    if (professional === null) return null;

    const membership = await findActingMembership(ctx, professional._id, user._id);
    if (membership?.status !== "active" || !canViewProfessionalTeam(membership)) {
      return null;
    }

    const isOwner = membership.role === "owner";
    const mutable = professional.profileStatus !== "archived";
    const canManage = canManageProfessionalTeam(membership) && mutable;
    const canManageOwners = isOwner && mutable;
    const canGrantTeamManage = isOwner && mutable;
    const canSeeEmails = canManageProfessionalTeam(membership);
    const viewerPermissions = resolveProfessionalPermissions(
      membership.role,
      membership.permissions,
    );
    const viewerAccess = {
      membershipId: membership._id,
      role: membership.role,
      permissions: viewerPermissions,
    };

    const rows = await listCurrentMemberships(ctx, professional._id);
    let activeOwnerCount = 0;
    const members = await Promise.all(
      rows.map(async (row) => {
        const account = await ctx.db.get("countryUsers", row.countryUserId);
        if (account === null) {
          professionalError(
            "MEMBERSHIP_NOT_FOUND",
            "Professional member account was not found.",
          );
        }
        if (
          row.role === "owner" &&
          row.status === "active" &&
          account.status === "active"
        ) {
          activeOwnerCount += 1;
        }
        const permissions = resolveProfessionalPermissions(row.role, row.permissions);
        const targetAccess = {
          membershipId: row._id,
          role: row.role,
          permissions,
        };
        const targetManageable =
          canManage && canManageTargetProfessionalMember(viewerAccess, targetAccess);
        return {
          membershipId: row._id,
          displayName: account.displayName,
          ...(canSeeEmails && account.email ? { email: account.email } : {}),
          role: row.role,
          status: row.status,
          permissions,
          hasCustomPermissions: isCustomProfessionalPermissions(row.role, permissions),
          isEditable: targetManageable && row.status !== "archived",
          isRemovable: targetManageable && row._id !== membership._id,
          updatedAt: row.updatedAt,
        };
      }),
    );
    members.sort((left, right) => left.displayName.localeCompare(right.displayName));
    return {
      professionalId: professional._id,
      displayName: professional.displayName,
      canManage,
      canManageOwners,
      canGrantTeamManage,
      canLeave: !(isOwner && activeOwnerCount <= 1),
      viewerMembershipId: membership._id,
      viewerRole: membership.role,
      viewerPermissions,
      members,
    };
  },
});

/** Update a Professional member's role, status, and granular permissions. */
export const updateProfessionalTeamMember = mutation({
  args: {
    professionalId: v.id("professionals"),
    membershipId: v.id("professionalMembers"),
    role: professionalMemberRoleValidator,
    status: v.union(v.literal("active"), v.literal("suspended")),
    permissions: v.optional(v.array(professionalMemberPermissionValidator)),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (
    ctx,
    { professionalId, membershipId, role, status, permissions, expectedUpdatedAt },
  ) => {
    const { membership: actor } = await requireProfessionalTeamManager(
      ctx,
      professionalId,
    );
    const professional = await requireProfessional(ctx, professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "FORBIDDEN",
        "Archived Professional listings cannot be edited.",
      );
    }
    assertMemberRole(role);

    const membership = await ctx.db.get("professionalMembers", membershipId);
    if (
      membership === null ||
      membership.professionalId !== professionalId ||
      membership.status === "archived"
    ) {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    if (membership.updatedAt !== expectedUpdatedAt) {
      professionalError(
        "PROFESSIONAL_TEAM_MEMBER_CHANGED",
        "This Professional membership has already changed.",
      );
    }

    const actorAccess = {
      membershipId: actor._id,
      role: actor.role,
      permissions: resolveProfessionalPermissions(actor.role, actor.permissions),
    };
    const targetAccess = {
      membershipId: membership._id,
      role: membership.role,
      permissions: resolveProfessionalPermissions(
        membership.role,
        membership.permissions,
      ),
    };
    if (!canManageTargetProfessionalMember(actorAccess, targetAccess)) {
      professionalError(
        "PROFESSIONAL_OWNER_REQUIRED",
        "Only an active Owner can update this membership.",
      );
    }

    const nextStoredPermissions = storedProfessionalPermissions(role, permissions);
    const nextEffective = resolveProfessionalPermissions(role, nextStoredPermissions);
    if (actor.role !== "owner") {
      if (role === "owner" || nextEffective.includes("team.manage")) {
        professionalError(
          "PROFESSIONAL_OWNER_REQUIRED",
          "Only an active Owner can grant owner or team management access.",
        );
      }
    }

    if (
      membership.role === role &&
      membership.status === status &&
      samePermissionList(targetAccess.permissions, nextEffective)
    ) {
      return null;
    }

    if (status === "active") {
      const account = await ctx.db.get("countryUsers", membership.countryUserId);
      if (account?.status !== "active") {
        professionalError(
          "MEMBERSHIP_NOT_FOUND",
          "An active member account is required.",
        );
      }
      if (membership.status !== "active") {
        await assertCanHoldProviderMembership(ctx, membership.countryUserId);
      }
    }

    await assertNotRemovingLastOwner(ctx, professionalId, membership, role, status);
    await ctx.db.patch("professionalMembers", membership._id, {
      role,
      status,
      permissions: nextStoredPermissions,
      updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
    });
    return null;
  },
});

/** Remove a member from the Professional listing (archived rather than deleted). */
export const removeProfessionalTeamMember = mutation({
  args: {
    professionalId: v.id("professionals"),
    membershipId: v.id("professionalMembers"),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { professionalId, membershipId, expectedUpdatedAt }) => {
    const { membership: actor } = await requireProfessionalTeamManager(
      ctx,
      professionalId,
    );
    const professional = await requireProfessional(ctx, professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "FORBIDDEN",
        "Archived Professional listings cannot be edited.",
      );
    }
    const membership = await ctx.db.get("professionalMembers", membershipId);
    if (
      membership === null ||
      membership.professionalId !== professionalId ||
      membership.status === "archived"
    ) {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    if (membership.updatedAt !== expectedUpdatedAt) {
      professionalError(
        "PROFESSIONAL_TEAM_MEMBER_CHANGED",
        "This Professional membership has already changed.",
      );
    }

    const actorAccess = {
      membershipId: actor._id,
      role: actor.role,
      permissions: resolveProfessionalPermissions(actor.role, actor.permissions),
    };
    const targetAccess = {
      membershipId: membership._id,
      role: membership.role,
      permissions: resolveProfessionalPermissions(
        membership.role,
        membership.permissions,
      ),
    };
    if (!canManageTargetProfessionalMember(actorAccess, targetAccess)) {
      professionalError(
        "PROFESSIONAL_OWNER_REQUIRED",
        "Only an active Owner can remove this membership.",
      );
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

async function archiveProfessionalMembership(
  ctx: MutationCtx,
  membership: Doc<"professionalMembers">,
) {
  await assertNotRemovingLastOwner(
    ctx,
    membership.professionalId,
    membership,
    membership.role,
    "archived",
  );
  await ctx.db.patch("professionalMembers", membership._id, {
    status: "archived",
    updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
  });
}
