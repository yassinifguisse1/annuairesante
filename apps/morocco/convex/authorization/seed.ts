import { internalMutation } from "../_generated/server";
import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { PERMISSIONS, ROLES } from "./catalog";

const seedResultValidator = v.object({
  permissionsCreated: v.number(),
  permissionsUpdated: v.number(),
  rolePermissionsCreated: v.number(),
  rolesCreated: v.number(),
  rolesUpdated: v.number(),
});

export const seedAuthorization = internalMutation({
  args: {},
  returns: seedResultValidator,
  handler: async (ctx) => {
    const now = Date.now();
    const permissionIds = new Map<string, Id<"permissions">>();
    let permissionsCreated = 0;
    let permissionsUpdated = 0;
    let rolesCreated = 0;
    let rolesUpdated = 0;
    let rolePermissionsCreated = 0;

    for (const permissionDefinition of PERMISSIONS) {
      const existing = await ctx.db
        .query("permissions")
        .withIndex("by_key", (query) =>
          query.eq("key", permissionDefinition.key),
        )
        .unique();

      if (existing === null) {
        const permissionId = await ctx.db.insert("permissions", {
          ...permissionDefinition,
          createdAt: now,
          updatedAt: now,
        });
        permissionIds.set(permissionDefinition.key, permissionId);
        permissionsCreated += 1;
      } else {
        permissionIds.set(permissionDefinition.key, existing._id);
        if (existing.description !== permissionDefinition.description) {
          await ctx.db.patch("permissions", existing._id, {
            description: permissionDefinition.description,
            updatedAt: now,
          });
          permissionsUpdated += 1;
        }
      }
    }

    for (const roleDefinition of ROLES) {
      const existing = await ctx.db
        .query("roles")
        .withIndex("by_key", (query) => query.eq("key", roleDefinition.key))
        .unique();
      let roleId: Id<"roles">;

      if (existing === null) {
        roleId = await ctx.db.insert("roles", {
          key: roleDefinition.key,
          name: roleDefinition.name,
          description: roleDefinition.description,
          createdAt: now,
          updatedAt: now,
        });
        rolesCreated += 1;
      } else {
        roleId = existing._id;
        if (
          existing.name !== roleDefinition.name ||
          existing.description !== roleDefinition.description
        ) {
          await ctx.db.patch("roles", roleId, {
            name: roleDefinition.name,
            description: roleDefinition.description,
            updatedAt: now,
          });
          rolesUpdated += 1;
        }
      }

      for (const permissionKey of roleDefinition.permissions) {
        const permissionId = permissionIds.get(permissionKey);

        if (permissionId === undefined) {
          throw new Error(`Unknown seeded permission: ${permissionKey}`);
        }

        const mapping = await ctx.db
          .query("rolePermissions")
          .withIndex("by_role_and_permission", (query) =>
            query.eq("roleId", roleId).eq("permissionId", permissionId),
          )
          .unique();

        if (mapping === null) {
          await ctx.db.insert("rolePermissions", {
            roleId,
            permissionId,
            createdAt: now,
          });
          rolePermissionsCreated += 1;
        }
      }
    }

    return {
      permissionsCreated,
      permissionsUpdated,
      rolePermissionsCreated,
      rolesCreated,
      rolesUpdated,
    };
  },
});
