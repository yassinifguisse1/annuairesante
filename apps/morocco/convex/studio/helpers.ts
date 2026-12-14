import { ConvexError } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requireActiveCountryUser } from "../users/helpers";
import type { StudioPermissionKey } from "./catalog";

export type StudioAccess = {
  countryUser: Doc<"countryUsers">;
  member: Doc<"internalTeamMembers">;
  permissionKeys: StudioPermissionKey[];
};

type ReadCtx = QueryCtx | MutationCtx;

async function listMemberPermissionKeys(
  ctx: ReadCtx,
  memberId: Doc<"internalTeamMembers">["_id"],
): Promise<StudioPermissionKey[]> {
  const rows = await ctx.db
    .query("internalTeamPermissions")
    .withIndex("by_member", (index) => index.eq("memberId", memberId))
    .collect();
  return rows
    .map((row) => row.permissionKey)
    .sort() as StudioPermissionKey[];
}

/**
 * Resolves the caller's Internal Editorial Studio access, or `null` when the
 * caller is not an active internal team member. This is the FIRST of the two
 * authorization layers and is completely independent of the Country
 * Administration permission model: no `platform_owner`, `hasAdminAccess`, or
 * admin permission is ever consulted here.
 */
export async function resolveStudioAccess(
  ctx: ReadCtx,
): Promise<StudioAccess | null> {
  const countryUser = await requireActiveCountryUser(ctx);

  const member = await ctx.db
    .query("internalTeamMembers")
    .withIndex("by_country_user", (index) =>
      index.eq("countryUserId", countryUser._id),
    )
    .unique();

  if (member === null || member.status !== "active") {
    return null;
  }

  const permissionKeys = await listMemberPermissionKeys(ctx, member._id);
  return { countryUser, member, permissionKeys };
}

/** Requires an active internal team membership (layer one). */
export async function requireStudioMember(ctx: ReadCtx): Promise<StudioAccess> {
  const access = await resolveStudioAccess(ctx);
  if (access === null) {
    throw new ConvexError({
      code: "STUDIO_ACCESS_DENIED",
      message: "Internal Editorial Studio access requires an active team membership.",
    });
  }
  return access;
}

/**
 * Requires an active internal team membership AND the given editorial
 * capability (both layers). Membership without the capability, or the
 * capability without membership, is denied.
 */
export async function requireStudioPermission(
  ctx: ReadCtx,
  permissionKey: StudioPermissionKey,
): Promise<StudioAccess> {
  const access = await requireStudioMember(ctx);
  if (!access.permissionKeys.includes(permissionKey)) {
    throw new ConvexError({
      code: "STUDIO_PERMISSION_REQUIRED",
      message: `The ${permissionKey} editorial capability is required.`,
    });
  }
  return access;
}
