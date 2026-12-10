import { v } from "convex/values";

import { internalMutation } from "../_generated/server";
import { usesDevEmailOutbox } from "./email";

/**
 * Development-only mail sink (see `usesDevEmailOutbox`). Browser tests read
 * it with `convex data devEmailOutbox` on their anonymous local deployment.
 */
export const record = internalMutation({
  args: { to: v.string(), subject: v.string(), text: v.string(), idempotencyKey: v.string() },
  returns: v.null(),
  handler: async (ctx, mail) => {
    if (!usesDevEmailOutbox()) throw new Error("The development email outbox is disabled.");
    const existing = await ctx.db.query("devEmailOutbox")
      .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", mail.idempotencyKey)).first();
    if (existing === null) await ctx.db.insert("devEmailOutbox", { ...mail, createdAt: Date.now() });
    return null;
  },
});
