import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import {
  CUSTOM_COMPANY_ROLE_BASE,
  canManageCompanyTeam,
  canManageTargetCompanyMember,
  canViewCompanyTeam,
  companyMemberPermissionValidator,
  getCompanyCrmScope,
  isCustomCompanyPermissions,
  resolveCompanyPermissions,
  samePermissionList,
  storedCompanyPermissions,
} from "../providers/permissions";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertCompanyMutable,
  assertNotRemovingLastCompanyOwner,
  companyError,
  findActingCompanyMembership,
  findCompanyMembership,
  hasCompanyCrmAccess,
  listCompanyCustomRoles,
  listCurrentCompanyMembers,
  requireCompany,
  requireCompanyCustomRole,
  requireCompanyTeamManager,
} from "./helpers";
import { companyMemberRoleValidator, companyMemberStatusValidator } from "./validators";

const companyCrmScopeValidator = v.union(
  v.literal("all"),
  v.literal("assigned"),
  v.literal("none"),
  v.literal("inactive"),
);

export const getCompanyTeam = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      companyId: v.id("companies"),
      displayName: v.string(),
      canManage: v.boolean(),
      canManageOwners: v.boolean(),
      canGrantTeamManage: v.boolean(),
      canLeave: v.boolean(),
      viewerMembershipId: v.id("companyMembers"),
      viewerRole: companyMemberRoleValidator,
      viewerPermissions: v.array(companyMemberPermissionValidator),
      canManageCustomRoles: v.boolean(),
      /** Present only for viewers who can manage the team. */
      customRoles: v.array(
        v.object({
          customRoleId: v.id("companyCustomRoles"),
          name: v.string(),
          permissions: v.array(companyMemberPermissionValidator),
          memberCount: v.number(),
          /** False when the role grants team management and the viewer is not an Owner. */
          canAssign: v.boolean(),
          updatedAt: v.number(),
        }),
      ),
      members: v.array(
        v.object({
          membershipId: v.id("companyMembers"),
          displayName: v.string(),
          /** Present only for viewers who can manage the team. */
          email: v.optional(v.string()),
          role: companyMemberRoleValidator,
          customRoleId: v.optional(v.id("companyCustomRoles")),
          customRoleName: v.optional(v.string()),
          status: companyMemberStatusValidator,
          permissions: v.array(companyMemberPermissionValidator),
          hasCustomPermissions: v.boolean(),
          crmScope: companyCrmScopeValidator,
          isEditable: v.boolean(),
          isRemovable: v.boolean(),
          updatedAt: v.number(),
          hasCrmAccess: v.boolean(),
        }),
      ),
    }),
  ),
  handler: async (ctx, { slug }) => {
    const user = await requireActiveCountryUser(ctx);
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", slug.trim()))
      .unique();
    if (company === null) return null;

    const membership = await findActingCompanyMembership(ctx, company._id, user._id);
    if (membership?.status !== "active" || !canViewCompanyTeam(membership)) {
      return null;
    }

    const isOwner = membership.role === "owner";
    const mutable = company.profileStatus !== "archived";
    const canManage = canManageCompanyTeam(membership) && mutable;
    const canManageOwners = isOwner && mutable;
    const canGrantTeamManage = isOwner && mutable;
    const canSeeEmails = canManageCompanyTeam(membership);
    const viewerPermissions = resolveCompanyPermissions(
      membership.role,
      membership.permissions,
    );
    const viewerAccess = {
      membershipId: membership._id,
      role: membership.role,
      permissions: viewerPermissions,
    };

    // Removed (archived) memberships are kept for Lead history but leave the roster.
    const [rows, customRoles] = await Promise.all([
      listCurrentCompanyMembers(ctx, company._id),
      listCompanyCustomRoles(ctx, company._id),
    ]);
    const customRoleNames = new Map(customRoles.map((role) => [role._id, role.name]));
    let activeOwnerCount = 0;
    const members = await Promise.all(
      rows.map(async (row) => {
        const account = await ctx.db.get("countryUsers", row.countryUserId);
        if (account === null) {
          companyError(
            "COMPANY_MEMBER_ACCOUNT_NOT_FOUND",
            "Company member account was not found.",
          );
        }
        if (
          row.role === "owner" &&
          row.status === "active" &&
          account.status === "active"
        ) {
          activeOwnerCount += 1;
        }
        const permissions = resolveCompanyPermissions(row.role, row.permissions);
        const targetAccess = {
          membershipId: row._id,
          role: row.role,
          permissions,
        };
        const targetManageable =
          canManage && canManageTargetCompanyMember(viewerAccess, targetAccess);
        const activeAccountAndMember =
          account.status === "active" && row.status === "active";
        const crmScope = activeAccountAndMember
          ? getCompanyCrmScope({ role: row.role, permissions })
          : ("inactive" as const);
        const customRoleName =
          row.customRoleId === undefined ? undefined : customRoleNames.get(row.customRoleId);
        return {
          membershipId: row._id,
          displayName: account.displayName,
          ...(canSeeEmails && account.email ? { email: account.email } : {}),
          role: row.role,
          ...(customRoleName === undefined
            ? {}
            : { customRoleId: row.customRoleId, customRoleName }),
          status: row.status,
          permissions,
          hasCustomPermissions:
            row.customRoleId === undefined &&
            isCustomCompanyPermissions(row.role, permissions),
          crmScope,
          isEditable: targetManageable && row.status !== "archived",
          isRemovable: targetManageable && row._id !== membership._id,
          updatedAt: row.updatedAt,
          hasCrmAccess: activeAccountAndMember && hasCompanyCrmAccess(row),
        };
      }),
    );
    members.sort((left, right) => left.displayName.localeCompare(right.displayName));
    return {
      companyId: company._id,
      displayName: company.displayName,
      canManage,
      canManageOwners,
      canGrantTeamManage,
      canLeave: !(isOwner && activeOwnerCount <= 1),
      viewerMembershipId: membership._id,
      viewerRole: membership.role,
      viewerPermissions,
      canManageCustomRoles: isOwner && mutable,
      customRoles: canManage
        ? customRoles
            .map((role) => ({
              customRoleId: role._id,
              name: role.name,
              permissions: role.permissions,
              memberCount: rows.filter((row) => row.customRoleId === role._id).length,
              canAssign: isOwner || !role.permissions.includes("team.manage"),
              updatedAt: role.updatedAt,
            }))
            .sort((left, right) => left.name.localeCompare(right.name))
        : [],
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
    permissions: v.optional(v.array(companyMemberPermissionValidator)),
    /**
     * Assigns a Custom Company Role. The role then decides the permissions, so
     * `role` and `permissions` are ignored. Omit it to use a built-in role.
     */
    customRoleId: v.optional(v.id("companyCustomRoles")),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (
    ctx,
    {
      companyId,
      membershipId,
      role: requestedRole,
      status,
      permissions,
      customRoleId,
      expectedUpdatedAt,
    },
  ) => {
    const { membership: actor } = await requireCompanyTeamManager(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    const membership = await requireCurrentTeamMembership(
      ctx,
      companyId,
      membershipId,
      expectedUpdatedAt,
    );

    const actorAccess = {
      membershipId: actor._id,
      role: actor.role,
      permissions: resolveCompanyPermissions(actor.role, actor.permissions),
    };
    const targetAccess = {
      membershipId: membership._id,
      role: membership.role,
      permissions: resolveCompanyPermissions(membership.role, membership.permissions),
    };
    if (!canManageTargetCompanyMember(actorAccess, targetAccess)) {
      companyError(
        "COMPANY_OWNER_REQUIRED",
        "Only an active Company owner can update this membership.",
      );
    }

    const customRole =
      customRoleId === undefined
        ? null
        : await requireCompanyCustomRole(ctx, companyId, customRoleId);
    const role = customRole === null ? requestedRole : CUSTOM_COMPANY_ROLE_BASE;
    const nextStoredPermissions = storedCompanyPermissions(
      role,
      customRole === null ? permissions : customRole.permissions,
    );
    const nextEffective = resolveCompanyPermissions(role, nextStoredPermissions);
    if (actor.role !== "owner") {
      if (role === "owner" || nextEffective.includes("team.manage")) {
        companyError(
          "COMPANY_OWNER_REQUIRED",
          "Only an active Company owner can grant owner or team management access.",
        );
      }
    }

    if (
      membership.role === role &&
      membership.customRoleId === customRoleId &&
      membership.status === status &&
      samePermissionList(targetAccess.permissions, nextEffective)
    ) {
      return null;
    }

    if (status === "active") {
      const account = await ctx.db.get("countryUsers", membership.countryUserId);
      if (account?.status !== "active") {
        companyError(
          "COMPANY_MEMBER_ACCOUNT_NOT_FOUND",
          "An active member account is required.",
        );
      }
      if (membership.status !== "active") {
        await assertCanHoldProviderMembership(ctx, membership.countryUserId);
      }
    }
    await assertNotRemovingLastCompanyOwner(ctx, companyId, membership, role, status);
    await ctx.db.patch("companyMembers", membershipId, {
      role,
      status,
      permissions: nextStoredPermissions,
      customRoleId,
      updatedAt: Math.max(Date.now(), membership.updatedAt + 1),
    });
    return null;
  },
});

/**
 * Remove a member from the Company Team. The row is archived rather than
 * deleted so Lead assignments that reference it stay resolvable (shown as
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
    const { membership: actor } = await requireCompanyTeamManager(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    const membership = await requireCurrentTeamMembership(
      ctx,
      companyId,
      membershipId,
      expectedUpdatedAt,
    );

    const actorAccess = {
      membershipId: actor._id,
      role: actor.role,
      permissions: resolveCompanyPermissions(actor.role, actor.permissions),
    };
    const targetAccess = {
      membershipId: membership._id,
      role: membership.role,
      permissions: resolveCompanyPermissions(membership.role, membership.permissions),
    };
    if (!canManageTargetCompanyMember(actorAccess, targetAccess)) {
      companyError(
        "COMPANY_OWNER_REQUIRED",
        "Only an active Company owner can remove this membership.",
      );
    }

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
  if (
    membership === null ||
    membership.companyId !== companyId ||
    membership.status === "archived"
  ) {
    companyError("COMPANY_MEMBER_NOT_FOUND", "Company team member was not found.");
  }
  if (membership.updatedAt !== expectedUpdatedAt) {
    companyError(
      "COMPANY_TEAM_MEMBER_CHANGED",
      "This Company membership has already changed.",
    );
  }
  return membership;
}

async function archiveCompanyMembership(
  ctx: MutationCtx,
  membership: Doc<"companyMembers">,
) {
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
}
