import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";

import { query } from "../_generated/server";
import { requireActiveCountryUser } from "../users/helpers";
import {
  ADMIN_PORTAL_PERMISSION_KEYS,
  DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
  OWNER_ONLY_PERMISSION_KEYS,
} from "./catalog";
import {
  hasRole,
  listAssignedRoleKeys,
  listEffectivePermissionKeys,
  requireAnyPermission,
  requirePermission,
} from "./helpers";
import {
  authorizationAuditActionValidator,
  authorizationAuditSourceValidator,
} from "./validators";

const MAXIMUM_SECURITY_ROLES = 16;
const MAXIMUM_SECURITY_PERMISSIONS = 128;
const MAXIMUM_PERMISSIONS_PER_ROLE = 128;
const MAXIMUM_AUDIT_PAGE_SIZE = 50;

const securityRoleValidator = v.object({
  key: v.string(),
  name: v.string(),
  description: v.string(),
  permissionKeys: v.array(v.string()),
  isSystem: v.boolean(),
  isProtected: v.boolean(),
});

const securityPermissionValidator = v.object({
  key: v.string(),
  description: v.string(),
  roleKeys: v.array(v.string()),
  isOwnerOnly: v.boolean(),
  isDelegable: v.boolean(),
});

const safeAuditActorValidator = v.object({
  kind: v.union(v.literal("user"), v.literal("system"), v.literal("unknown")),
  label: v.optional(v.string()),
});

const safeAuditEventValidator = v.object({
  occurredAt: v.number(),
  action: authorizationAuditActionValidator,
  source: authorizationAuditSourceValidator,
  actor: safeAuditActorValidator,
  resourceType: v.union(
    v.literal("worker"),
    v.literal("invitation"),
    v.literal("role"),
    v.literal("permission"),
    v.literal("ownership"),
  ),
  targetLabel: v.optional(v.string()),
  role: v.optional(
    v.object({
      key: v.string(),
      name: v.string(),
    }),
  ),
  permissionKey: v.optional(v.string()),
});

function authorizationLimitExceeded(kind: string): never {
  throw new ConvexError({
    code: "AUTHORIZATION_LIMIT_EXCEEDED",
    message: `The configured ${kind} limit was exceeded.`,
  });
}

function auditResourceType(action: string) {
  if (action.startsWith("role.")) return "role" as const;
  if (action.startsWith("permission.")) return "permission" as const;
  if (action.startsWith("ownership.")) return "ownership" as const;
  if (action.startsWith("invitation.")) return "invitation" as const;
  return "worker" as const;
}

export const getMyAdminAccess = query({
  args: {},
  returns: v.object({
    displayName: v.string(),
    accessLevel: v.union(
      v.literal("platform_owner"),
      v.literal("admin_worker"),
    ),
  }),
  handler: async (ctx) => {
    const countryUser = await requireAnyPermission(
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

export const getSecurityCatalog = query({
  args: {},
  returns: v.object({
    roles: v.array(securityRoleValidator),
    permissions: v.array(securityPermissionValidator),
  }),
  handler: async (ctx) => {
    // The page presents role and permission relationships together, so both
    // exact capabilities are required. They are currently owner-only and
    // non-delegable, but the query remains safe if policy evolves later.
    await requirePermission(ctx, "platform.roles.manage");
    await requirePermission(ctx, "platform.permissions.manage");

    const [roles, permissions] = await Promise.all([
      ctx.db
        .query("roles")
        .withIndex("by_key")
        .take(MAXIMUM_SECURITY_ROLES + 1),
      ctx.db
        .query("permissions")
        .withIndex("by_key")
        .take(MAXIMUM_SECURITY_PERMISSIONS + 1),
    ]);

    if (roles.length > MAXIMUM_SECURITY_ROLES) {
      authorizationLimitExceeded("security role catalog");
    }
    if (permissions.length > MAXIMUM_SECURITY_PERMISSIONS) {
      authorizationLimitExceeded("security permission catalog");
    }

    const grantsByRole = await Promise.all(
      roles.map(async (role) => {
        const grants = await ctx.db
          .query("rolePermissions")
          .withIndex("by_role", (index) => index.eq("roleId", role._id))
          .take(MAXIMUM_PERMISSIONS_PER_ROLE + 1);
        if (grants.length > MAXIMUM_PERMISSIONS_PER_ROLE) {
          authorizationLimitExceeded("role permission");
        }
        return grants;
      }),
    );

    const permissionById = new Map(
      permissions.map((permission) => [permission._id, permission]),
    );
    const roleKeysByPermissionId = new Map<string, string[]>();
    const safeRoles = roles.map((role, roleIndex) => {
      const permissionKeys = (grantsByRole[roleIndex] ?? [])
        .flatMap((grant) => {
          const permission = permissionById.get(grant.permissionId);
          if (permission === undefined) return [];
          const roleKeys = roleKeysByPermissionId.get(permission._id) ?? [];
          roleKeys.push(role.key);
          roleKeysByPermissionId.set(permission._id, roleKeys);
          return [permission.key];
        })
        .sort();

      return {
        key: role.key,
        name: role.name,
        description: role.description,
        permissionKeys,
        isSystem: true,
        isProtected: role.key === "platform_owner",
      };
    });

    const ownerOnlyKeys = new Set<string>(OWNER_ONLY_PERMISSION_KEYS);
    const delegableKeys = new Set<string>(
      DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
    );

    return {
      roles: safeRoles,
      permissions: permissions.map((permission) => ({
        key: permission.key,
        description: permission.description,
        roleKeys: (roleKeysByPermissionId.get(permission._id) ?? []).sort(),
        isOwnerOnly: ownerOnlyKeys.has(permission.key),
        isDelegable: delegableKeys.has(permission.key),
      })),
    };
  },
});

export const listAuditEvents = query({
  args: {
    paginationOpts: paginationOptsValidator,
    fromOccurredAt: v.optional(v.number()),
    toOccurredAt: v.optional(v.number()),
  },
  returns: paginationResultValidator(safeAuditEventValidator),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "platform.audit.read");

    if (
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > MAXIMUM_AUDIT_PAGE_SIZE
    ) {
      throw new ConvexError({
        code: "INVALID_PAGE_SIZE",
        message: `Audit pages must contain between 1 and ${MAXIMUM_AUDIT_PAGE_SIZE} events.`,
      });
    }
    if (
      args.fromOccurredAt !== undefined &&
      args.toOccurredAt !== undefined &&
      args.fromOccurredAt > args.toOccurredAt
    ) {
      throw new ConvexError({
        code: "INVALID_DATE_RANGE",
        message: "The audit start date must be before the end date.",
      });
    }

    const page =
      args.fromOccurredAt !== undefined && args.toOccurredAt !== undefined
        ? await ctx.db
            .query("authorizationAuditEvents")
            .withIndex("by_occurred_at", (index) =>
              index
                .gte("occurredAt", args.fromOccurredAt!)
                .lte("occurredAt", args.toOccurredAt!),
            )
            .order("desc")
            .paginate(args.paginationOpts)
        : args.fromOccurredAt !== undefined
          ? await ctx.db
              .query("authorizationAuditEvents")
              .withIndex("by_occurred_at", (index) =>
                index.gte("occurredAt", args.fromOccurredAt!),
              )
              .order("desc")
              .paginate(args.paginationOpts)
          : args.toOccurredAt !== undefined
            ? await ctx.db
                .query("authorizationAuditEvents")
                .withIndex("by_occurred_at", (index) =>
                  index.lte("occurredAt", args.toOccurredAt!),
                )
                .order("desc")
                .paginate(args.paginationOpts)
            : await ctx.db
                .query("authorizationAuditEvents")
                .withIndex("by_occurred_at")
                .order("desc")
                .paginate(args.paginationOpts);

    const safeEvents = await Promise.all(
      page.page.map(async (event) => {
        const [actor, target, role, permission] = await Promise.all([
          event.actorCountryUserId
            ? ctx.db.get("countryUsers", event.actorCountryUserId)
            : null,
          event.targetCountryUserId
            ? ctx.db.get("countryUsers", event.targetCountryUserId)
            : null,
          event.roleId ? ctx.db.get("roles", event.roleId) : null,
          event.permissionId
            ? ctx.db.get("permissions", event.permissionId)
            : null,
        ]);

        return {
          occurredAt: event.occurredAt,
          action: event.action,
          source: event.source,
          actor:
            actor !== null
              ? ({ kind: "user", label: actor.displayName } as const)
              : event.source === "trusted_bootstrap"
                ? ({ kind: "system" } as const)
                : ({ kind: "unknown" } as const),
          resourceType: auditResourceType(event.action),
          ...(target !== null ? { targetLabel: target.displayName } : {}),
          ...(role !== null
            ? { role: { key: role.key, name: role.name } }
            : {}),
          ...(permission !== null
            ? { permissionKey: permission.key }
            : {}),
        };
      }),
    );

    return { ...page, page: safeEvents };
  },
});
