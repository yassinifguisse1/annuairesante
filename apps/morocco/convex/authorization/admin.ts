import { ConvexError, v } from "convex/values";

import { api } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import {
  env,
  internalMutation,
  mutation,
  type MutationCtx,
} from "../_generated/server";
import { recordCountryUserStatusEvent } from "../accounts/helpers";
import { getVerifiedEmail } from "../users/email";
import { requireActiveCountryUser } from "../users/helpers";
import { assertCanHoldAdministrativeAccess } from "./accountSeparation";
import {
  DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
  DELEGABLE_ADMINISTRATIVE_ROLE_KEYS,
  type PermissionKey,
  type RoleKey,
} from "./catalog";
import { getAdminTeamAccess, hasPermission, hasRole, requirePermission, requirePlatformOwner } from "./helpers";
import {
  adminTeamAccessValidator,
  delegableAdministrativePermissionKeyValidator,
  delegableAdministrativeRoleKeyValidator,
} from "./validators";

const MAXIMUM_INVITATION_PERMISSIONS = 16;
const MAXIMUM_PLATFORM_OWNERS = 64;
const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1_000;
const DELEGABLE_PERMISSION_KEYS = new Set<PermissionKey>(
  DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
);

type AuditAction =
  | "worker.invited"
  | "worker.activated"
  | "worker.suspended"
  | "worker.reactivated"
  | "country_access.granted"
  | "country_access.revoked"
  | "invitation.revoked"
  | "role.granted"
  | "role.revoked"
  | "permission.granted"
  | "permission.revoked"
  | "ownership.granted"
  | "ownership.revoked";

type AuditSource =
  | "trusted_bootstrap"
  | "owner_api"
  | "invitation_acceptance";

function normalizeEmail(email: string): string {
  const normalized = email.trim().toLocaleLowerCase("en-US");

  if (!normalized || !normalized.includes("@") || normalized.length > 254) {
    throw new ConvexError({
      code: "INVALID_EMAIL",
      message: "A valid worker email address is required.",
    });
  }

  return normalized;
}

async function requireRole(ctx: MutationCtx, roleKey: RoleKey) {
  const role = await ctx.db
    .query("roles")
    .withIndex("by_key", (query) => query.eq("key", roleKey))
    .unique();

  if (role === null) {
    throw new ConvexError({
      code: "AUTHORIZATION_NOT_SEEDED",
      message: `The ${roleKey} role has not been seeded.`,
    });
  }

  return role;
}

async function requirePermissionRecord(
  ctx: MutationCtx,
  permissionKey: PermissionKey,
) {
  const permission = await ctx.db
    .query("permissions")
    .withIndex("by_key", (query) => query.eq("key", permissionKey))
    .unique();

  if (permission === null) {
    throw new ConvexError({
      code: "AUTHORIZATION_NOT_SEEDED",
      message: `The ${permissionKey} permission has not been seeded.`,
    });
  }

  return permission;
}

async function requireActiveTarget(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
) {
  const countryUser = await ctx.db.get("countryUsers", countryUserId);

  if (countryUser === null) {
    throw new ConvexError({
      code: "COUNTRY_USER_NOT_FOUND",
      message: "The target Morocco user does not exist.",
    });
  }

  if (countryUser.status !== "active") {
    throw new ConvexError({
      code: "COUNTRY_USER_INACTIVE",
      message: "The target Morocco user must be active.",
    });
  }

  return countryUser;
}

async function writeAuditEvent(
  ctx: MutationCtx,
  event: {
    action: AuditAction;
    source: AuditSource;
    actorCountryUserId?: Id<"countryUsers">;
    targetCountryUserId?: Id<"countryUsers">;
    roleId?: Id<"roles">;
    permissionId?: Id<"permissions">;
    invitationId?: Id<"administrativeInvitations">;
  },
) {
  await ctx.db.insert("authorizationAuditEvents", {
    ...event,
    occurredAt: Date.now(),
  });
}

async function findRoleAssignment(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
  roleId: Id<"roles">,
) {
  return await ctx.db
    .query("roleAssignments")
    .withIndex("by_user_and_role", (query) =>
      query.eq("countryUserId", countryUserId).eq("roleId", roleId),
    )
    .unique();
}

async function grantRoleAssignment(
  ctx: MutationCtx,
  args: {
    actorCountryUserId?: Id<"countryUsers">;
    countryUserId: Id<"countryUsers">;
    role: Doc<"roles">;
    source: AuditSource;
  },
) {
  const existing = await findRoleAssignment(
    ctx,
    args.countryUserId,
    args.role._id,
  );

  if (existing !== null) {
    return { created: false, roleAssignmentId: existing._id };
  }

  await assertCanHoldAdministrativeAccess(ctx, args.countryUserId);

  const roleAssignmentId = await ctx.db.insert("roleAssignments", {
    countryUserId: args.countryUserId,
    roleId: args.role._id,
    ...(args.actorCountryUserId
      ? { grantedBy: args.actorCountryUserId }
      : {}),
    createdAt: Date.now(),
  });
  await writeAuditEvent(ctx, {
    action:
      args.role.key === "platform_owner"
        ? "ownership.granted"
        : "role.granted",
    source: args.source,
    ...(args.actorCountryUserId
      ? { actorCountryUserId: args.actorCountryUserId }
      : {}),
    targetCountryUserId: args.countryUserId,
    roleId: args.role._id,
  });

  return { created: true, roleAssignmentId };
}

async function listActivePlatformOwners(ctx: MutationCtx) {
  const ownerRole = await requireRole(ctx, "platform_owner");
  const assignments = await ctx.db
    .query("roleAssignments")
    .withIndex("by_role", (query) => query.eq("roleId", ownerRole._id))
    .take(MAXIMUM_PLATFORM_OWNERS + 1);

  if (assignments.length > MAXIMUM_PLATFORM_OWNERS) {
    throw new ConvexError({
      code: "OWNER_LIMIT_EXCEEDED",
      message: "The configured platform owner limit was exceeded.",
    });
  }

  const users = await Promise.all(
    assignments.map(({ countryUserId }) =>
      ctx.db.get("countryUsers", countryUserId),
    ),
  );

  return {
    ownerRole,
    activeOwners: users.filter(
      (user): user is Doc<"countryUsers"> => user?.status === "active",
    ),
  };
}

async function protectFinalActiveOwner(
  ctx: MutationCtx,
  target: Doc<"countryUsers">,
) {
  const { activeOwners, ownerRole } = await listActivePlatformOwners(ctx);
  const targetAssignment = await findRoleAssignment(
    ctx,
    target._id,
    ownerRole._id,
  );

  if (
    targetAssignment !== null &&
    target.status === "active" &&
    activeOwners.length <= 1
  ) {
    throw new ConvexError({
      code: "LAST_ACTIVE_OWNER",
      message: "The final active platform owner cannot be removed or suspended.",
    });
  }

  return { ownerRole, targetAssignment };
}

export const bootstrapPlatformOwner = internalMutation({
  args: { authSubject: v.string() },
  returns: v.object({
    countryUserId: v.id("countryUsers"),
    roleAssignmentId: v.id("roleAssignments"),
    created: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const authSubject = args.authSubject.trim();

    if (!authSubject || authSubject.length > 512) {
      throw new ConvexError({
        code: "INVALID_AUTH_SUBJECT",
        message: "A valid authenticated subject is required.",
      });
    }

    const { activeOwners, ownerRole } = await listActivePlatformOwners(ctx);

    if (activeOwners.length > 0) {
      throw new ConvexError({
        code: "OWNER_ALREADY_BOOTSTRAPPED",
        message: "An active platform owner already exists.",
      });
    }

    const expectedAuthSubject =
      env.EXPECTED_INITIAL_OWNER_AUTH_SUBJECT?.trim();

    if (!expectedAuthSubject) {
      throw new ConvexError({
        code: "OWNER_BOOTSTRAP_NOT_CONFIGURED",
        message: "Initial owner bootstrap is not configured.",
      });
    }

    if (authSubject !== expectedAuthSubject) {
      throw new ConvexError({
        code: "OWNER_BOOTSTRAP_SUBJECT_MISMATCH",
        message: "The requested identity is not the configured initial owner.",
      });
    }

    const target = await ctx.db
      .query("countryUsers")
      .withIndex("by_auth_subject", (query) =>
        query.eq("authSubject", authSubject),
      )
      .unique();

    if (target === null || target.status !== "active") {
      throw new ConvexError({
        code: "ACTIVE_COUNTRY_USER_REQUIRED",
        message: "Bootstrap requires an active, provisioned Morocco user.",
      });
    }

    const grant = await grantRoleAssignment(ctx, {
      countryUserId: target._id,
      role: ownerRole,
      source: "trusted_bootstrap",
    });

    return { countryUserId: target._id, ...grant };
  },
});

export const inviteWorker = mutation({
  args: {
    email: v.string(),
    roleKey: delegableAdministrativeRoleKeyValidator,
    permissionKeys: v.array(delegableAdministrativePermissionKeyValidator),
  },
  returns: v.object({ invitationId: v.id("administrativeInvitations") }),
  handler: async (ctx, args) => {
    const owner = await requirePermission(ctx, "platform.admins.invite");
    const email = normalizeEmail(args.email);
    const permissionKeys = [...new Set<PermissionKey>(args.permissionKeys)];

    if (permissionKeys.length > MAXIMUM_INVITATION_PERMISSIONS) {
      throw new ConvexError({
        code: "TOO_MANY_PERMISSIONS",
        message: "An invitation contains too many permission grants.",
      });
    }

    const pending = await ctx.db
      .query("administrativeInvitations")
      .withIndex("by_email_and_status", (query) =>
        query.eq("email", email).eq("status", "pending"),
      )
      .unique();

    if (pending !== null) {
      throw new ConvexError({
        code: "PENDING_INVITATION_EXISTS",
        message: "This worker already has a pending invitation.",
      });
    }

    const role = await requireRole(ctx, args.roleKey);
    const permissions = await Promise.all(
      permissionKeys.map((key) => requirePermissionRecord(ctx, key)),
    );
    const now = Date.now();
    const invitationId = await ctx.db.insert("administrativeInvitations", {
      email,
      roleId: role._id,
      status: "pending",
      invitedBy: owner._id,
      createdAt: now,
      expiresAt: now + INVITATION_LIFETIME_MS,
    });

    for (const permission of permissions) {
      await ctx.db.insert("invitationPermissions", {
        invitationId,
        permissionId: permission._id,
        createdAt: now,
      });
    }

    await writeAuditEvent(ctx, {
      action: "worker.invited",
      source: "owner_api",
      actorCountryUserId: owner._id,
      roleId: role._id,
      invitationId,
    });

    return { invitationId };
  },
});

export const acceptMyInvitation = mutation({
  args: { invitationId: v.id("administrativeInvitations") },
  returns: v.object({ accepted: v.boolean() }),
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const verifiedEmail = await getVerifiedEmail(ctx);
    if (verifiedEmail === null) {
      throw new ConvexError({
        code: "INVITATION_EMAIL_REQUIRED",
        message: "A verified email sign-in is required to accept an administrative invitation.",
      });
    }
    const invitation = await ctx.db.get(
      "administrativeInvitations",
      args.invitationId,
    );

    if (invitation === null || invitation.status !== "pending") {
      throw new ConvexError({
        code: "INVITATION_NOT_PENDING",
        message: "The administrative invitation is not pending.",
      });
    }

    if (invitation.expiresAt <= Date.now()) {
      throw new ConvexError({
        code: "INVITATION_EXPIRED",
        message: "The administrative invitation has expired.",
      });
    }

    if (verifiedEmail !== invitation.email) {
      throw new ConvexError({
        code: "INVITATION_RECIPIENT_MISMATCH",
        message: "This invitation belongs to another authenticated user.",
      });
    }

    const inviter = await ctx.db.get("countryUsers", invitation.invitedBy);
    if (inviter?.status !== "active" || !(await hasPermission(ctx, inviter._id, "platform.admins.invite"))) {
      throw new ConvexError({
        code: "INVITATION_UNAVAILABLE",
        message: "The administrative inviter no longer has authority to invite workers.",
      });
    }

    const role = await ctx.db.get("roles", invitation.roleId);

    if (
      role === null ||
      !DELEGABLE_ADMINISTRATIVE_ROLE_KEYS.some((key) => key === role.key)
    ) {
      throw new ConvexError({
        code: "INVALID_INVITATION_ROLE",
        message: "The invitation role is invalid or no longer available.",
      });
    }

    await grantRoleAssignment(ctx, {
      actorCountryUserId: invitation.invitedBy,
      countryUserId: countryUser._id,
      role,
      source: "invitation_acceptance",
    });

    const permissionGrants = await ctx.db
      .query("invitationPermissions")
      .withIndex("by_invitation", (query) =>
        query.eq("invitationId", invitation._id),
      )
      .take(MAXIMUM_INVITATION_PERMISSIONS + 1);

    if (permissionGrants.length > MAXIMUM_INVITATION_PERMISSIONS) {
      throw new ConvexError({
        code: "TOO_MANY_PERMISSIONS",
        message: "The invitation exceeds the supported permission limit.",
      });
    }

    for (const grant of permissionGrants) {
      const permission = await ctx.db.get("permissions", grant.permissionId);

      if (
        permission === null ||
        !DELEGABLE_PERMISSION_KEYS.has(permission.key as PermissionKey)
      ) {
        throw new ConvexError({
          code: "NON_DELEGABLE_PERMISSION",
          message: "The invitation contains a non-delegable permission.",
        });
      }

      const existing = await ctx.db
        .query("permissionAssignments")
        .withIndex("by_user_and_permission", (query) =>
          query
            .eq("countryUserId", countryUser._id)
            .eq("permissionId", grant.permissionId),
        )
        .unique();

      if (existing === null) {
        await assertCanHoldAdministrativeAccess(ctx, countryUser._id);
        await ctx.db.insert("permissionAssignments", {
          countryUserId: countryUser._id,
          permissionId: grant.permissionId,
          grantedBy: invitation.invitedBy,
          createdAt: Date.now(),
        });
        await writeAuditEvent(ctx, {
          action: "permission.granted",
          source: "invitation_acceptance",
          actorCountryUserId: invitation.invitedBy,
          targetCountryUserId: countryUser._id,
          permissionId: grant.permissionId,
          invitationId: invitation._id,
        });
      }
    }

    const acceptedAt = Date.now();
    await ctx.db.patch("administrativeInvitations", invitation._id, {
      status: "accepted",
      acceptedBy: countryUser._id,
      acceptedAt,
    });
    await writeAuditEvent(ctx, {
      action: "worker.activated",
      source: "invitation_acceptance",
      actorCountryUserId: invitation.invitedBy,
      targetCountryUserId: countryUser._id,
      invitationId: invitation._id,
    });
    await writeAuditEvent(ctx, {
      action: "country_access.granted",
      source: "invitation_acceptance",
      actorCountryUserId: invitation.invitedBy,
      targetCountryUserId: countryUser._id,
      invitationId: invitation._id,
    });

    return { accepted: true };
  },
});

export const revokeInvitation = mutation({
  args: { invitationId: v.id("administrativeInvitations") },
  returns: v.object({ revoked: v.boolean() }),
  handler: async (ctx, args) => {
    const owner = await requirePermission(ctx, "platform.admins.remove");
    const invitation = await ctx.db.get(
      "administrativeInvitations",
      args.invitationId,
    );

    if (invitation === null || invitation.status !== "pending") {
      return { revoked: false };
    }

    await ctx.db.patch("administrativeInvitations", invitation._id, {
      status: "revoked",
      revokedAt: Date.now(),
    });
    await writeAuditEvent(ctx, {
      action: "invitation.revoked",
      source: "owner_api",
      actorCountryUserId: owner._id,
      invitationId: invitation._id,
    });

    return { revoked: true };
  },
});

export const grantAdministrativeRole = mutation({
  args: {
    countryUserId: v.id("countryUsers"),
    roleKey: delegableAdministrativeRoleKeyValidator,
  },
  returns: v.object({ created: v.boolean() }),
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "platform.roles.manage");
    await requireActiveTarget(ctx, args.countryUserId);
    const role = await requireRole(ctx, args.roleKey);
    const grant = await grantRoleAssignment(ctx, {
      actorCountryUserId: actor._id,
      countryUserId: args.countryUserId,
      role,
      source: "owner_api",
    });

    return { created: grant.created };
  },
});

export const revokeAdministrativeRole = mutation({
  args: {
    countryUserId: v.id("countryUsers"),
    roleKey: delegableAdministrativeRoleKeyValidator,
  },
  returns: v.object({ revoked: v.boolean() }),
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "platform.roles.manage");
    const role = await requireRole(ctx, args.roleKey);
    const assignment = await findRoleAssignment(
      ctx,
      args.countryUserId,
      role._id,
    );

    if (assignment === null) {
      return { revoked: false };
    }

    await ctx.db.delete("roleAssignments", assignment._id);
    await writeAuditEvent(ctx, {
      action: "role.revoked",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: args.countryUserId,
      roleId: role._id,
    });

    return { revoked: true };
  },
});

export const grantAdministrativePermission = mutation({
  args: {
    countryUserId: v.id("countryUsers"),
    permissionKey: delegableAdministrativePermissionKeyValidator,
  },
  returns: v.object({ created: v.boolean() }),
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "platform.permissions.manage");
    await requireActiveTarget(ctx, args.countryUserId);
    const permission = await requirePermissionRecord(ctx, args.permissionKey);
    const existing = await ctx.db
      .query("permissionAssignments")
      .withIndex("by_user_and_permission", (query) =>
        query
          .eq("countryUserId", args.countryUserId)
          .eq("permissionId", permission._id),
      )
      .unique();

    if (existing !== null) {
      return { created: false };
    }

    await assertCanHoldAdministrativeAccess(ctx, args.countryUserId);

    await ctx.db.insert("permissionAssignments", {
      countryUserId: args.countryUserId,
      permissionId: permission._id,
      grantedBy: actor._id,
      createdAt: Date.now(),
    });
    await writeAuditEvent(ctx, {
      action: "permission.granted",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: args.countryUserId,
      permissionId: permission._id,
    });

    return { created: true };
  },
});

export const revokeAdministrativePermission = mutation({
  args: {
    countryUserId: v.id("countryUsers"),
    permissionKey: delegableAdministrativePermissionKeyValidator,
  },
  returns: v.object({ revoked: v.boolean() }),
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "platform.permissions.manage");
    const permission = await requirePermissionRecord(ctx, args.permissionKey);
    const assignment = await ctx.db
      .query("permissionAssignments")
      .withIndex("by_user_and_permission", (query) =>
        query
          .eq("countryUserId", args.countryUserId)
          .eq("permissionId", permission._id),
      )
      .unique();

    if (assignment === null) {
      return { revoked: false };
    }

    await ctx.db.delete("permissionAssignments", assignment._id);
    await writeAuditEvent(ctx, {
      action: "permission.revoked",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: args.countryUserId,
      permissionId: permission._id,
    });

    return { revoked: true };
  },
});

function matchesAccessKeys(current: readonly string[], expected: readonly string[]): boolean {
  return current.length === expected.length && current.every((key) => expected.includes(key));
}

export const updateTeamMemberAccess = mutation({
  args: {
    countryUserId: v.id("countryUsers"),
    expected: adminTeamAccessValidator,
    access: adminTeamAccessValidator,
  },
  returns: v.null(),
  handler: async (ctx, { countryUserId, expected, access }): Promise<null> => {
    await requirePlatformOwner(ctx);
    if (!(await ctx.db.get("countryUsers", countryUserId))) {
      throw new ConvexError({ code: "COUNTRY_USER_NOT_FOUND", message: "Account not found." });
    }
    if (await hasRole(ctx, countryUserId, "platform_owner")) {
      throw new ConvexError({ code: "PROTECTED_PLATFORM_OWNER", message: "Platform ownership is managed separately." });
    }
    const current = await getAdminTeamAccess(ctx, countryUserId);
    if (!matchesAccessKeys(current.roleKeys, expected.roleKeys) ||
        !matchesAccessKeys(current.permissionKeys, expected.permissionKeys)) {
      throw new ConvexError({ code: "ADMIN_ACCESS_CHANGED", message: "The member’s access has changed." });
    }

    // Each audited change runs in this transaction. An invalid grant rolls
    // back the whole edit, including earlier revocations and audit events.
    for (const roleKey of current.roleKeys.filter((key) => !access.roleKeys.includes(key))) {
      await ctx.runMutation(api.authorization.admin.revokeAdministrativeRole, { countryUserId, roleKey });
    }
    for (const permissionKey of current.permissionKeys.filter((key) => !access.permissionKeys.includes(key))) {
      await ctx.runMutation(api.authorization.admin.revokeAdministrativePermission, { countryUserId, permissionKey });
    }
    for (const roleKey of new Set(access.roleKeys.filter((key) => !current.roleKeys.includes(key)))) {
      await ctx.runMutation(api.authorization.admin.grantAdministrativeRole, { countryUserId, roleKey });
    }
    for (const permissionKey of new Set(access.permissionKeys.filter((key) => !current.permissionKeys.includes(key)))) {
      await ctx.runMutation(api.authorization.admin.grantAdministrativePermission, { countryUserId, permissionKey });
    }
    return null;
  },
});

export const suspendWorker = mutation({
  args: { countryUserId: v.id("countryUsers") },
  returns: v.object({ changed: v.boolean() }),
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "platform.admins.remove");
    const target = await ctx.db.get("countryUsers", args.countryUserId);

    if (target === null) {
      throw new ConvexError({
        code: "COUNTRY_USER_NOT_FOUND",
        message: "The target Morocco user does not exist.",
      });
    }

    if (target.status === "suspended") {
      return { changed: false };
    }

    await protectFinalActiveOwner(ctx, target);
    const now = Date.now();
    await ctx.db.patch("countryUsers", target._id, {
      status: "suspended",
      updatedAt: now,
    });
    await recordCountryUserStatusEvent(ctx, {
      countryUserId: target._id,
      action: "suspended",
      previousStatus: target.status,
      newStatus: "suspended",
      reason: undefined,
      actorCountryUserId: actor._id,
      createdAt: now,
    });
    await writeAuditEvent(ctx, {
      action: "worker.suspended",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: target._id,
    });
    await writeAuditEvent(ctx, {
      action: "country_access.revoked",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: target._id,
    });

    return { changed: true };
  },
});

export const reactivateWorker = mutation({
  args: { countryUserId: v.id("countryUsers") },
  returns: v.object({ changed: v.boolean() }),
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "platform.admins.remove");
    const target = await ctx.db.get("countryUsers", args.countryUserId);

    if (target === null) {
      throw new ConvexError({
        code: "COUNTRY_USER_NOT_FOUND",
        message: "The target Morocco user does not exist.",
      });
    }

    if (target.status === "active") {
      return { changed: false };
    }

    const now = Date.now();
    await ctx.db.patch("countryUsers", target._id, {
      status: "active",
      updatedAt: now,
    });
    await recordCountryUserStatusEvent(ctx, {
      countryUserId: target._id,
      action: "reinstated",
      previousStatus: target.status,
      newStatus: "active",
      reason: undefined,
      actorCountryUserId: actor._id,
      createdAt: now,
    });
    await writeAuditEvent(ctx, {
      action: "worker.reactivated",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: target._id,
    });
    await writeAuditEvent(ctx, {
      action: "country_access.granted",
      source: "owner_api",
      actorCountryUserId: actor._id,
      targetCountryUserId: target._id,
    });

    return { changed: true };
  },
});

export const grantPlatformOwnership = mutation({
  args: { countryUserId: v.id("countryUsers") },
  returns: v.object({ created: v.boolean() }),
  handler: async (ctx, args) => {
    const owner = await requirePlatformOwner(ctx);
    await requireActiveTarget(ctx, args.countryUserId);
    const { activeOwners, ownerRole } = await listActivePlatformOwners(ctx);

    if (activeOwners.length >= MAXIMUM_PLATFORM_OWNERS) {
      throw new ConvexError({
        code: "OWNER_LIMIT_EXCEEDED",
        message: "The configured platform owner limit was reached.",
      });
    }
    const grant = await grantRoleAssignment(ctx, {
      actorCountryUserId: owner._id,
      countryUserId: args.countryUserId,
      role: ownerRole,
      source: "owner_api",
    });

    return { created: grant.created };
  },
});

export const revokePlatformOwnership = mutation({
  args: { countryUserId: v.id("countryUsers") },
  returns: v.object({ revoked: v.boolean() }),
  handler: async (ctx, args) => {
    const owner = await requirePlatformOwner(ctx);
    const target = await ctx.db.get("countryUsers", args.countryUserId);

    if (target === null) {
      throw new ConvexError({
        code: "COUNTRY_USER_NOT_FOUND",
        message: "The target Morocco user does not exist.",
      });
    }

    const { ownerRole, targetAssignment } = await protectFinalActiveOwner(
      ctx,
      target,
    );

    if (targetAssignment === null) {
      return { revoked: false };
    }

    await ctx.db.delete("roleAssignments", targetAssignment._id);
    await writeAuditEvent(ctx, {
      action: "ownership.revoked",
      source: "owner_api",
      actorCountryUserId: owner._id,
      targetCountryUserId: target._id,
      roleId: ownerRole._id,
    });

    return { revoked: true };
  },
});
