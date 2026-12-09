import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import schema from "../schema";
import { requireActiveCountryUser } from "../users/helpers";
import { countryUserStatusValidator } from "../users/validators";
import { ADMINISTRATIVE_ROLE_KEYS, ADMIN_PORTAL_PERMISSION_KEYS } from "./catalog";
import {
  getAdminTeamAccess,
  hasRole,
  listAssignedRoleKeys,
  listEffectivePermissionKeys,
  requireAnyPermission,
  requirePermission,
  requirePlatformOwner,
} from "./helpers";
import { adminTeamAccessValidator } from "./validators";

const MAXIMUM_VISIBLE_TEAM_SIZE = 64;
const teamMemberValidator = v.object({
  countryUserId: v.id("countryUsers"),
  displayName: v.string(),
  email: v.string(),
  status: countryUserStatusValidator,
});

export const getMyAdminAccess = query({
  args: {},
  returns: v.object({
    displayName: v.string(),
    permissionKeys: v.array(v.string()),
    accessLevel: v.union(
      v.literal("platform_owner"),
      v.literal("admin_worker"),
    ),
  }),
  handler: async (ctx) => {
    const { countryUser, permissionKeys } = await requireAnyPermission(
      ctx,
      ADMIN_PORTAL_PERMISSION_KEYS,
    );
    const isPlatformOwner = await hasRole(
      ctx,
      countryUser._id,
      "platform_owner",
    );

    return {
      displayName: countryUser.displayName,
      permissionKeys: [...permissionKeys].sort((a, b) => a.localeCompare(b, "en")),
      accessLevel: isPlatformOwner
        ? ("platform_owner" as const)
        : ("admin_worker" as const),
    };
  },
});

export const getMyAuthorization = query({
  args: {},
  returns: v.object({
    roleKeys: v.array(v.string()),
    permissionKeys: v.array(v.string()),
  }),
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const [roleKeys, permissionKeys] = await Promise.all([
      listAssignedRoleKeys(ctx, countryUser._id),
      listEffectivePermissionKeys(ctx, countryUser._id),
    ]);

    return {
      roleKeys: [...roleKeys].sort(),
      permissionKeys: [...permissionKeys].sort(),
    };
  },
});

export const listAuditEvents = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(schema.doc("authorizationAuditEvents")),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "platform.audit.read");

    return await ctx.db
      .query("authorizationAuditEvents")
      .withIndex("by_occurred_at")
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const listTeam = query({
  args: {},
  returns: v.object({ members: v.array(teamMemberValidator), truncated: v.boolean() }),
  handler: async (ctx) => {
    await requirePlatformOwner(ctx);
    const roleGrants = ADMINISTRATIVE_ROLE_KEYS.map(async (key) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", key)).unique();
      return role === null ? [] : await ctx.db.query("roleAssignments")
        .withIndex("by_role", (q) => q.eq("roleId", role._id)).order("desc").take(MAXIMUM_VISIBLE_TEAM_SIZE + 1);
    });
    const directGrants = ADMIN_PORTAL_PERMISSION_KEYS.map(async (key) => {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", key)).unique();
      return permission === null ? [] : await ctx.db.query("permissionAssignments")
        .withIndex("by_permission", (q) => q.eq("permissionId", permission._id)).order("desc").take(MAXIMUM_VISIBLE_TEAM_SIZE + 1);
    });
    const grants = await Promise.all([...roleGrants, ...directGrants]);
    const ids = [...new Set(grants.flatMap((rows) => rows.map(({ countryUserId }) => countryUserId)))];
    const accounts = await Promise.all(ids.slice(0, MAXIMUM_VISIBLE_TEAM_SIZE).map((id) => ctx.db.get("countryUsers", id)));
    return {
      members: accounts.flatMap((account) => account ? [{
        countryUserId: account._id,
        displayName: account.displayName,
        email: account.email,
        status: account.status,
      }] : []),
      truncated: ids.length > MAXIMUM_VISIBLE_TEAM_SIZE,
    };
  },
});

export const getTeamMember = query({
  args: { accountReference: v.string() },
  returns: v.union(v.null(), teamMemberValidator.extend({
    access: adminTeamAccessValidator,
    effectivePermissionKeys: v.array(v.string()),
    protectedAccess: v.boolean(),
  })),
  handler: async (ctx, { accountReference }) => {
    await requirePlatformOwner(ctx);
    if (accountReference.length > 128) return null;
    const id = ctx.db.normalizeId("countryUsers", accountReference.trim());
    const account = id === null ? null : await ctx.db.get("countryUsers", id);
    if (!account) return null;
    const [access, effective, isOwner] = await Promise.all([
      getAdminTeamAccess(ctx, account._id),
      listEffectivePermissionKeys(ctx, account._id),
      hasRole(ctx, account._id, "platform_owner"),
    ]);
    const effectivePermissionKeys = ADMIN_PORTAL_PERMISSION_KEYS.filter((key) => effective.includes(key));
    return {
      countryUserId: account._id,
      displayName: account.displayName,
      email: account.email,
      status: account.status,
      access,
      effectivePermissionKeys,
      protectedAccess: isOwner,
    };
  },
});
