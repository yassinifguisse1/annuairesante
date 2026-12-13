import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { mutation, type MutationCtx } from "../_generated/server";
import {
  MAXIMUM_COMPANY_CUSTOM_ROLES,
  MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH,
  companyMemberPermissionValidator,
  companyRoleNameKey,
  isBuiltInCompanyRoleName,
  normalizeCompanyPermissions,
  normalizeCompanyRoleName,
  samePermissionList,
  type CompanyMemberPermission,
} from "../providers/permissions";
import {
  MAXIMUM_COMPANY_MEMBERS,
  assertCompanyMutable,
  companyError,
  listCompanyCustomRoles,
  requireCompany,
  requireCompanyCustomRole,
  requireCompanyOwner,
} from "./helpers";

/**
 * Custom Company Roles: only an active Owner creates, edits, or deletes them.
 * Members and invitations copy the role's permissions into their own
 * `permissions`, so every access check reads one place; edits here rewrite
 * those copies in the same transaction.
 */

const DEAD_REFERENCE_BATCH = 100;

async function sanitizeRoleName(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  value: string,
  excludingId?: Id<"companyCustomRoles">,
) {
  const name = normalizeCompanyRoleName(value);
  if (name.length === 0 || name.length > MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH) {
    companyError(
      "INVALID_COMPANY_CUSTOM_ROLE_NAME",
      `A custom role name must contain between 1 and ${MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH} characters.`,
    );
  }
  if (isBuiltInCompanyRoleName(name)) {
    companyError(
      "RESERVED_COMPANY_CUSTOM_ROLE_NAME",
      "A custom role cannot use the name of a built-in role.",
    );
  }
  const roles = await listCompanyCustomRoles(ctx, companyId);
  const key = companyRoleNameKey(name);
  if (roles.some((role) => role._id !== excludingId && companyRoleNameKey(role.name) === key)) {
    companyError(
      "DUPLICATE_COMPANY_CUSTOM_ROLE",
      "This Company already has a custom role with this name.",
    );
  }
  return { name, roleCount: roles.length };
}

function sanitizeRolePermissions(permissions: readonly CompanyMemberPermission[]) {
  const normalized = normalizeCompanyPermissions(permissions);
  if (normalized.length === 0) {
    companyError(
      "COMPANY_CUSTOM_ROLE_PERMISSIONS_REQUIRED",
      "Choose at least one permission for this custom role.",
    );
  }
  return normalized;
}

async function requireCurrentCustomRole(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  customRoleId: Id<"companyCustomRoles">,
  expectedUpdatedAt: number,
) {
  const role = await requireCompanyCustomRole(ctx, companyId, customRoleId);
  if (role.updatedAt !== expectedUpdatedAt) {
    companyError("COMPANY_CUSTOM_ROLE_CHANGED", "This custom role has already changed.");
  }
  return role;
}

export const create = mutation({
  args: {
    companyId: v.id("companies"),
    name: v.string(),
    permissions: v.array(companyMemberPermissionValidator),
  },
  returns: v.id("companyCustomRoles"),
  handler: async (ctx, { companyId, name: requestedName, permissions }) => {
    const { countryUser } = await requireCompanyOwner(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    const { name, roleCount } = await sanitizeRoleName(ctx, companyId, requestedName);
    const normalized = sanitizeRolePermissions(permissions);
    if (roleCount >= MAXIMUM_COMPANY_CUSTOM_ROLES) {
      companyError("COMPANY_CUSTOM_ROLE_LIMIT", "This Company has too many custom roles.");
    }
    return await ctx.db.insert("companyCustomRoles", {
      companyId,
      name,
      permissions: normalized,
      createdBy: countryUser._id,
      updatedAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    companyId: v.id("companies"),
    customRoleId: v.id("companyCustomRoles"),
    name: v.string(),
    permissions: v.array(companyMemberPermissionValidator),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (
    ctx,
    { companyId, customRoleId, name: requestedName, permissions, expectedUpdatedAt },
  ) => {
    const { countryUser } = await requireCompanyOwner(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    const role = await requireCurrentCustomRole(ctx, companyId, customRoleId, expectedUpdatedAt);
    const { name } = await sanitizeRoleName(ctx, companyId, requestedName, customRoleId);
    const nextPermissions = sanitizeRolePermissions(permissions);
    const permissionsChanged = !samePermissionList(role.permissions, nextPermissions);
    if (role.name === name && !permissionsChanged) return null;

    const now = Date.now();
    await ctx.db.patch("companyCustomRoles", customRoleId, {
      name,
      permissions: nextPermissions,
      updatedAt: Math.max(now, role.updatedAt + 1),
    });
    if (!permissionsChanged) return null;

    // Both reads are bounded by the team limit, which also caps pending invitations.
    for (const status of ["active", "suspended"] as const) {
      const members = await ctx.db
        .query("companyMembers")
        .withIndex("by_custom_role_and_status", (q) =>
          q.eq("customRoleId", customRoleId).eq("status", status),
        )
        .take(MAXIMUM_COMPANY_MEMBERS);
      for (const member of members) {
        await ctx.db.patch("companyMembers", member._id, {
          permissions: nextPermissions,
          updatedAt: Math.max(now, member.updatedAt + 1),
        });
      }
    }
    const pending = await ctx.db
      .query("companyInvitations")
      .withIndex("by_custom_role_status_and_expiry", (q) =>
        q.eq("customRoleId", customRoleId).eq("status", "pending").gt("expiresAt", now),
      )
      .take(MAXIMUM_COMPANY_MEMBERS);
    for (const invitation of pending) {
      await ctx.db.patch("companyInvitations", invitation._id, {
        permissions: nextPermissions,
        // Only an Owner's invitation may grant team management. This Owner just
        // granted it, so they now stand behind invitations a delegate sent.
        ...(nextPermissions.includes("team.manage") ? { invitedBy: countryUser._id } : {}),
      });
    }
    return null;
  },
});

export const remove = mutation({
  args: {
    companyId: v.id("companies"),
    customRoleId: v.id("companyCustomRoles"),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { companyId, customRoleId, expectedUpdatedAt }) => {
    await requireCompanyOwner(ctx, companyId);
    assertCompanyMutable(await requireCompany(ctx, companyId));
    await requireCurrentCustomRole(ctx, companyId, customRoleId, expectedUpdatedAt);

    const [activeMember, suspendedMember, pendingInvitation] = await Promise.all([
      ctx.db
        .query("companyMembers")
        .withIndex("by_custom_role_and_status", (q) =>
          q.eq("customRoleId", customRoleId).eq("status", "active"),
        )
        .first(),
      ctx.db
        .query("companyMembers")
        .withIndex("by_custom_role_and_status", (q) =>
          q.eq("customRoleId", customRoleId).eq("status", "suspended"),
        )
        .first(),
      ctx.db
        .query("companyInvitations")
        .withIndex("by_custom_role_status_and_expiry", (q) =>
          q.eq("customRoleId", customRoleId).eq("status", "pending").gt("expiresAt", Date.now()),
        )
        .first(),
    ]);
    if (activeMember !== null || suspendedMember !== null || pendingInvitation !== null) {
      companyError(
        "COMPANY_CUSTOM_ROLE_IN_USE",
        "Members or pending invitations still use this custom role.",
      );
    }

    // Only removed members and dead invitations are left: drop their reference.
    // Each batch leaves the index range, so the loops end.
    for (;;) {
      const members = await ctx.db
        .query("companyMembers")
        .withIndex("by_custom_role_and_status", (q) => q.eq("customRoleId", customRoleId))
        .take(DEAD_REFERENCE_BATCH);
      for (const member of members) {
        await ctx.db.patch("companyMembers", member._id, { customRoleId: undefined });
      }
      if (members.length < DEAD_REFERENCE_BATCH) break;
    }
    for (;;) {
      const invitations = await ctx.db
        .query("companyInvitations")
        .withIndex("by_custom_role_status_and_expiry", (q) => q.eq("customRoleId", customRoleId))
        .take(DEAD_REFERENCE_BATCH);
      for (const invitation of invitations) {
        await ctx.db.patch("companyInvitations", invitation._id, { customRoleId: undefined });
      }
      if (invitations.length < DEAD_REFERENCE_BATCH) break;
    }
    await ctx.db.delete("companyCustomRoles", customRoleId);
    return null;
  },
});
