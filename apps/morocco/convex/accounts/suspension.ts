import { ConvexError, v } from "convex/values";

import { mutation } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { countryUserStatusValidator } from "../users/validators";
import {
  assertCanChangeAccountStatus,
  protectLastActiveAdministrators,
  recordCountryUserStatusEvent,
  sanitizeAccountStatusReason,
} from "./helpers";

const resultValidator = v.object({ status: countryUserStatusValidator });

/**
 * Suspends a Country User account. A suspended account cannot use any
 * authenticated query or mutation; its memberships stay recorded but grant no
 * access until it is reinstated. Public listings are not touched.
 */
export const suspendAccount = mutation({
  args: { countryUserId: v.id("countryUsers"), reason: v.string() },
  returns: resultValidator,
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "accounts.suspend");
    const reason = sanitizeAccountStatusReason(args.reason, true);
    const target = await ctx.db.get("countryUsers", args.countryUserId);
    if (target === null) {
      throw new ConvexError({ code: "COUNTRY_USER_NOT_FOUND", message: "The account does not exist." });
    }
    await assertCanChangeAccountStatus(ctx, actor, target);
    if (target.status !== "active") {
      throw new ConvexError({ code: "ACCOUNT_NOT_ACTIVE", message: "Only an active account can be suspended." });
    }
    await protectLastActiveAdministrators(ctx, target);

    const now = Date.now();
    await ctx.db.patch("countryUsers", target._id, { status: "suspended", updatedAt: now });
    await recordCountryUserStatusEvent(ctx, {
      countryUserId: target._id,
      action: "suspended",
      previousStatus: target.status,
      newStatus: "suspended",
      reason,
      actorCountryUserId: actor._id,
      createdAt: now,
    });
    return { status: "suspended" as const };
  },
});

export const reinstateAccount = mutation({
  args: { countryUserId: v.id("countryUsers"), reason: v.optional(v.string()) },
  returns: resultValidator,
  handler: async (ctx, args) => {
    const actor = await requirePermission(ctx, "accounts.suspend");
    const reason = sanitizeAccountStatusReason(args.reason, false);
    const target = await ctx.db.get("countryUsers", args.countryUserId);
    if (target === null) {
      throw new ConvexError({ code: "COUNTRY_USER_NOT_FOUND", message: "The account does not exist." });
    }
    await assertCanChangeAccountStatus(ctx, actor, target);
    if (target.status !== "suspended") {
      throw new ConvexError({ code: "ACCOUNT_NOT_SUSPENDED", message: "Only a suspended account can be reinstated." });
    }

    const now = Date.now();
    await ctx.db.patch("countryUsers", target._id, { status: "active", updatedAt: now });
    await recordCountryUserStatusEvent(ctx, {
      countryUserId: target._id,
      action: "reinstated",
      previousStatus: target.status,
      newStatus: "active",
      reason,
      actorCountryUserId: actor._id,
      createdAt: now,
    });
    return { status: "active" as const };
  },
});
