import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import schema from "../schema";
import { requireActiveCountryUser } from "../users/helpers";
import { ADMIN_PORTAL_PERMISSION_KEYS } from "./catalog";
import {
  hasRole,
  listAssignedRoleKeys,
  listEffectivePermissionKeys,
  requireAnyPermission,
  requirePermission,
} from "./helpers";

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
