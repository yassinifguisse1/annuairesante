import { v } from "convex/values";

import { MAXIMUM_SPAM_REASON_LENGTH } from "../../lib/lead-spam";
import { mutation, query } from "../_generated/server";
import { cancelOpenLeadFollowUps } from "./followUps";
import { leadError, requireProviderLead } from "./helpers";
import { leadProviderValidator, leadSpamSignalValidator, leadSpamStateValidator } from "./validators";

const MAXIMUM_SPAM_HISTORY = 20;

/**
 * The Provider decides whether one of its Leads is spam. Spam Leads leave the
 * Provider's default lists and counts (they stay reachable through the spam
 * filter); "not spam" clears a suspicion raised by automatic signals. Uses the
 * same membership and assignment checks as Lead status changes.
 */
export const setLeadSpamState = mutation({
  args: {
    provider: leadProviderValidator,
    leadId: v.id("leads"),
    spam: v.boolean(),
    reason: v.optional(v.string()),
  },
  returns: v.object({ state: leadSpamStateValidator, hidden: v.boolean() }),
  handler: async (ctx, { provider, leadId, spam, reason }) => {
    const { countryUser, lead } = await requireProviderLead(ctx, provider, leadId);
    const note = reason?.trim();
    if (note !== undefined && note.length > MAXIMUM_SPAM_REASON_LENGTH) {
      leadError("INVALID_SPAM_REASON", `Keep the reason under ${MAXIMUM_SPAM_REASON_LENGTH} characters.`);
    }
    const state = spam ? "spam" as const : "not_spam" as const;
    if (lead.spamState === state) return { state, hidden: lead.spamHidden === true };

    const now = Date.now();
    await ctx.db.patch("leads", leadId, {
      spamState: state, spamHidden: spam ? true : undefined, updatedAt: now, lastActivityAt: now,
    });
    // A spam Lead keeps no live reminders (S11b): open follow-ups are cancelled.
    if (spam) await cancelOpenLeadFollowUps(ctx, leadId, now);
    await ctx.db.insert("leadSpamEvents", {
      leadId,
      action: spam ? "marked_spam" : "marked_not_spam",
      ...(note ? { reason: note } : {}),
      actorCountryUserId: countryUser._id,
      createdAt: now,
    });
    return { state, hidden: spam };
  },
});

export const getLeadSpamHistory = query({
  args: { provider: leadProviderValidator, leadId: v.id("leads") },
  returns: v.array(v.object({
    action: v.union(v.literal("flagged_suspected"), v.literal("marked_spam"), v.literal("marked_not_spam")),
    signals: v.array(leadSpamSignalValidator),
    reason: v.union(v.string(), v.null()),
    actorDisplayName: v.union(v.string(), v.null()),
    createdAt: v.number(),
  })),
  handler: async (ctx, { provider, leadId }) => {
    await requireProviderLead(ctx, provider, leadId);
    const events = await ctx.db.query("leadSpamEvents")
      .withIndex("by_lead_and_created", (q) => q.eq("leadId", leadId))
      .order("desc")
      .take(MAXIMUM_SPAM_HISTORY);
    const actors = new Map(await Promise.all(
      [...new Set(events.flatMap(({ actorCountryUserId }) => actorCountryUserId ? [actorCountryUserId] : []))]
        .map(async (id) => [id, (await ctx.db.get("countryUsers", id))?.displayName ?? null] as const),
    ));
    return events.map((event) => ({
      action: event.action,
      signals: event.signals ?? [],
      reason: event.reason ?? null,
      actorDisplayName: event.actorCountryUserId ? actors.get(event.actorCountryUserId) ?? null : null,
      createdAt: event.createdAt,
    }));
  },
});
