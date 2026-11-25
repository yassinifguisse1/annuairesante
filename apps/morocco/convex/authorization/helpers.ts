import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requireActiveCountryUser } from "../users/helpers";
import {
  DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
  DELEGABLE_ADMINISTRATIVE_ROLE_KEYS,
  type PermissionKey,
  type RoleKey,
} from "./catalog";

type DatabaseCtx = QueryCtx | MutationCtx;

const MAXIMUM_COUNTRY_ROLES_PER_USER = 32;
const MAXIMUM_DIRECT_PERMISSIONS_PER_USER = 64;
const MAXIMUM_PERMISSIONS_PER_ROLE = 128;

function authorizationLimitExceeded(kind: string): never {
  throw new ConvexError({
    code: "AUTHORIZATION_LIMIT_EXCEEDED",
    message: `The configured ${kind} limit was exceeded.`,
  });
}

export async function listRoleAssignments(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
) {
  const assignments = await ctx.db
    .query("roleAssignments")
    .withIndex("by_user", (query) => query.eq("countryUserId", countryUserId))
    .take(MAXIMUM_COUNTRY_ROLES_PER_USER + 1);

  if (assignments.length > MAXIMUM_COUNTRY_ROLES_PER_USER) {
    authorizationLimitExceeded("role assignment");
  }

  return assignments;
}

export async function listAssignedRoleKeys(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
): Promise<string[]> {
  const assignments = await listRoleAssignments(ctx, countryUserId);
  const roles = await Promise.all(
    assignments.map((assignment) => ctx.db.get("roles", assignment.roleId)),
  );

  return roles.flatMap((role) => (role === null ? [] : [role.key]));
}

export async function hasRole(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
  roleKey: RoleKey,
): Promise<boolean> {
  const role = await ctx.db
    .query("roles")
    .withIndex("by_key", (query) => query.eq("key", roleKey))
    .unique();

  if (role === null) {
    return false;
  }

  return (
    (await ctx.db
      .query("roleAssignments")
      .withIndex("by_user_and_role", (query) =>
        query.eq("countryUserId", countryUserId).eq("roleId", role._id),
      )
      .unique()) !== null
  );
}

async function hasDirectPermission(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
  permissionId: Id<"permissions">,
): Promise<boolean> {
  return (
    (await ctx.db
      .query("permissionAssignments")
      .withIndex("by_user_and_permission", (query) =>
        query
          .eq("countryUserId", countryUserId)
          .eq("permissionId", permissionId),
      )
      .unique()) !== null
  );
}

export async function hasPermission(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
  permissionKey: PermissionKey,
): Promise<boolean> {
  const permission = await ctx.db
    .query("permissions")
    .withIndex("by_key", (query) => query.eq("key", permissionKey))
    .unique();

  if (permission === null) {
    return false;
  }

  if (await hasDirectPermission(ctx, countryUserId, permission._id)) {
    return true;
  }

  const assignments = await listRoleAssignments(ctx, countryUserId);
  const grants = await Promise.all(
    assignments.map(({ roleId }) =>
      ctx.db
        .query("rolePermissions")
        .withIndex("by_role_and_permission", (query) =>
          query.eq("roleId", roleId).eq("permissionId", permission._id),
        )
        .unique(),
    ),
  );

  return grants.some((grant) => grant !== null);
}

async function listDirectPermissionAssignments(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
) {
  const directAssignments = await ctx.db
    .query("permissionAssignments")
    .withIndex("by_user", (query) => query.eq("countryUserId", countryUserId))
    .take(MAXIMUM_DIRECT_PERMISSIONS_PER_USER + 1);

  if (directAssignments.length > MAXIMUM_DIRECT_PERMISSIONS_PER_USER) {
    authorizationLimitExceeded("direct permission assignment");
  }
  return directAssignments;
}

export async function getAdminTeamAccess(ctx: DatabaseCtx, countryUserId: Id<"countryUsers">) {
  const [roleKeys, directAssignments] = await Promise.all([
    listAssignedRoleKeys(ctx, countryUserId),
    listDirectPermissionAssignments(ctx, countryUserId),
  ]);
  const permissions = await Promise.all(
    directAssignments.map(({ permissionId }) => ctx.db.get("permissions", permissionId)),
  );
  return {
    roleKeys: DELEGABLE_ADMINISTRATIVE_ROLE_KEYS.filter((key) => roleKeys.includes(key)),
    permissionKeys: DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS.filter((key) => permissions.some((permission) => permission?.key === key)),
  };
}

export async function listEffectivePermissionKeys(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
): Promise<string[]> {
  const directAssignments = await listDirectPermissionAssignments(ctx, countryUserId);
  const roleAssignments = await listRoleAssignments(ctx, countryUserId);
  const roleGrantGroups = await Promise.all(
    roleAssignments.map(({ roleId }) =>
      ctx.db
        .query("rolePermissions")
        .withIndex("by_role", (query) => query.eq("roleId", roleId))
        .take(MAXIMUM_PERMISSIONS_PER_ROLE + 1),
    ),
  );

  if (
    roleGrantGroups.some(
      (grants) => grants.length > MAXIMUM_PERMISSIONS_PER_ROLE,
    )
  ) {
    authorizationLimitExceeded("role permission");
  }

  const permissionIds = new Set<Id<"permissions">>([
    ...directAssignments.map(({ permissionId }) => permissionId),
    ...roleGrantGroups.flatMap((grants) =>
      grants.map(({ permissionId }) => permissionId),
    ),
  ]);
  const permissions = await Promise.all(
    [...permissionIds].map((permissionId) =>
      ctx.db.get("permissions", permissionId),
    ),
  );

  return permissions.flatMap((permission) =>
    permission === null ? [] : [permission.key],
  );
}

export async function hasAnyPermission(
  ctx: DatabaseCtx,
  countryUserId: Id<"countryUsers">,
  permissionKeys: readonly PermissionKey[],
): Promise<boolean> {
  const effectivePermissionKeys = new Set(
    await listEffectivePermissionKeys(ctx, countryUserId),
  );

  return permissionKeys.some((permissionKey) =>
    effectivePermissionKeys.has(permissionKey),
  );
}

export async function requirePermission(
  ctx: DatabaseCtx,
  permissionKey: PermissionKey,
): Promise<Doc<"countryUsers">> {
  const countryUser = await requireActiveCountryUser(ctx);

  if (!(await hasPermission(ctx, countryUser._id, permissionKey))) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
    });
  }

  return countryUser;
}

export async function requireAnyPermission(
  ctx: DatabaseCtx,
  permissionKeys: readonly PermissionKey[],
) {
  const countryUser = await requireActiveCountryUser(ctx);
  const effectivePermissionKeys = new Set(
    await listEffectivePermissionKeys(ctx, countryUser._id),
  );

  if (permissionKeys.some((key) => effectivePermissionKeys.has(key))) {
    return { countryUser, permissionKeys: effectivePermissionKeys };
  }

  throw new ConvexError({
    code: "FORBIDDEN",
    message: "You do not have any required permission for this action.",
  });
}

export async function requirePlatformOwner(
  ctx: DatabaseCtx,
): Promise<Doc<"countryUsers">> {
  const countryUser = await requireActiveCountryUser(ctx);

  if (!(await hasRole(ctx, countryUser._id, "platform_owner"))) {
    throw new ConvexError({
      code: "PLATFORM_OWNER_REQUIRED",
      message: "Active platform owner authority is required.",
    });
  }

  return countryUser;
}
