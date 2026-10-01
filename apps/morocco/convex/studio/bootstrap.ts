import { ConvexError, v } from "convex/values";

import { env, internalMutation } from "../_generated/server";
import { STUDIO_OWNER_PERMISSION_KEYS } from "./catalog";

/**
 * Provisions the FIRST Internal Editorial Studio member through controlled
 * deployment access only. This mirrors the platform-owner bootstrap: it is an
 * `internalMutation` (never in the public API, no admin UI button), gated by
 * the deployment env var `STUDIO_BOOTSTRAP_AUTH_SUBJECT`, and refuses once any
 * active internal member exists.
 *
 * Runbook (Morocco development):
 *   1. `npx convex env set STUDIO_BOOTSTRAP_AUTH_SUBJECT "<authSubject>"`
 *   2. `npx convex run studio/bootstrap:bootstrapInternalStudioOwner '{"authSubject":"<authSubject>"}'`
 *   3. `npx convex env remove STUDIO_BOOTSTRAP_AUTH_SUBJECT`
 *
 * The provisioned owner receives all three editorial capabilities. There is no
 * public or admin path to grant internal membership, so a Country Admin or
 * Platform Owner cannot self-provision Studio access.
 */
export const bootstrapInternalStudioOwner = internalMutation({
  args: { authSubject: v.string() },
  returns: v.object({
    memberId: v.id("internalTeamMembers"),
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

    const activeMember = await ctx.db
      .query("internalTeamMembers")
      .withIndex("by_status", (index) => index.eq("status", "active"))
      .first();
    if (activeMember !== null) {
      throw new ConvexError({
        code: "STUDIO_ALREADY_BOOTSTRAPPED",
        message: "An active internal team member already exists.",
      });
    }

    const expectedAuthSubject = env.STUDIO_BOOTSTRAP_AUTH_SUBJECT?.trim();
    if (!expectedAuthSubject) {
      throw new ConvexError({
        code: "STUDIO_BOOTSTRAP_NOT_CONFIGURED",
        message: "Internal Studio bootstrap is not configured.",
      });
    }
    if (authSubject !== expectedAuthSubject) {
      throw new ConvexError({
        code: "STUDIO_BOOTSTRAP_SUBJECT_MISMATCH",
        message: "The requested identity is not the configured initial internal member.",
      });
    }

    const target = await ctx.db
      .query("countryUsers")
      .withIndex("by_auth_subject", (index) =>
        index.eq("authSubject", authSubject),
      )
      .unique();
    if (target === null || target.status !== "active") {
      throw new ConvexError({
        code: "ACTIVE_COUNTRY_USER_REQUIRED",
        message: "Bootstrap requires an active, provisioned Morocco user.",
      });
    }

    const now = Date.now();
    const memberId = await ctx.db.insert("internalTeamMembers", {
      countryUserId: target._id,
      status: "active",
      provisionedVia: "trusted_bootstrap",
      createdAt: now,
      updatedAt: now,
    });

    for (const permissionKey of STUDIO_OWNER_PERMISSION_KEYS) {
      await ctx.db.insert("internalTeamPermissions", {
        memberId,
        permissionKey,
        createdAt: now,
      });
    }

    return { memberId, created: true };
  },
});
