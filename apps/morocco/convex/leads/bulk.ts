import { v } from "convex/values";

import { MAXIMUM_SPAM_REASON_LENGTH } from "../../lib/lead-spam";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, type MutationCtx } from "../_generated/server";
import { cancelOpenLeadFollowUps } from "./followUps";
import {
  leadError,
  requireCompanyLead,
  requireCompanyLeadAccess,
  requireProfessionalLead,
  requireProfessionalLeadAccess,
} from "./helpers";
import {
  leadProviderValidator,
  leadStatusValidator,
  type LeadProviderRef,
} from "./validators";

/** Bounded batch limit for Provider CRM bulk actions. */
export const MAXIMUM_BULK_LEADS = 24;

function normalizeBulkLeadIds(leadIds: readonly Id<"leads">[]): Id<"leads">[] {
  const unique = [...new Set(leadIds)];
  if (unique.length === 0 || unique.length > MAXIMUM_BULK_LEADS) {
    leadError(
      "INVALID_BULK_LEAD_SELECTION",
      `Select between 1 and ${MAXIMUM_BULK_LEADS} leads.`,
    );
  }
  return unique;
}

async function requireAuthorizedBulkLeads(
  ctx: MutationCtx,
  provider: LeadProviderRef,
  leadIds: readonly Id<"leads">[],
): Promise<{ countryUser: Doc<"countryUsers">; leads: Doc<"leads">[] }> {
  if (provider.kind === "professional") {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, provider.id);
    const uniqueIds = normalizeBulkLeadIds(leadIds);
    const leads = await Promise.all(
      uniqueIds.map((leadId) => requireProfessionalLead(ctx, provider.id, leadId)),
    );
    return { countryUser, leads };
  }

  const access = await requireCompanyLeadAccess(ctx, provider.id);
  const uniqueIds = normalizeBulkLeadIds(leadIds);
  const leads = await Promise.all(
    uniqueIds.map((leadId) => requireCompanyLead(ctx, access, leadId)),
  );
  return { countryUser: access.countryUser, leads };
}

/**
 * Update the CRM status of up to 24 Leads belonging to one Provider in a
 * single transaction. Skips Leads already matching the target status and
 * records a status history event for every Lead that changes.
 */
export const bulkUpdateLeadStatus = mutation({
  args: {
    provider: leadProviderValidator,
    leadIds: v.array(v.id("leads")),
    status: leadStatusValidator,
  },
  returns: v.object({ updated: v.number() }),
  handler: async (ctx, { provider, leadIds, status }) => {
    const { countryUser, leads } = await requireAuthorizedBulkLeads(
      ctx,
      provider,
      leadIds,
    );

    const now = Date.now();
    let updated = 0;

    for (const lead of leads) {
      if (lead.status === status) continue;
      await ctx.db.patch("leads", lead._id, {
        status,
        updatedAt: now,
        lastActivityAt: now,
      });
      await ctx.db.insert("leadStatusEvents", {
        leadId: lead._id,
        previousStatus: lead.status,
        status,
        actorDisplayName: countryUser.displayName,
        actorCountryUserId: countryUser._id,
        createdAt: now,
      });
      updated += 1;
    }

    return { updated };
  },
});

/**
 * Mark or clear spam on up to 24 Leads belonging to one Provider in a single
 * transaction. Mirrors `setLeadSpamState`, including cancelling open follow-ups
 * when marking Leads as spam and writing `leadSpamEvents`.
 */
export const bulkSetLeadSpamState = mutation({
  args: {
    provider: leadProviderValidator,
    leadIds: v.array(v.id("leads")),
    spam: v.boolean(),
    reason: v.optional(v.string()),
  },
  returns: v.object({ updated: v.number() }),
  handler: async (ctx, { provider, leadIds, spam, reason }) => {
    const { countryUser, leads } = await requireAuthorizedBulkLeads(
      ctx,
      provider,
      leadIds,
    );

    const note = reason?.trim();
    if (note !== undefined && note.length > MAXIMUM_SPAM_REASON_LENGTH) {
      leadError(
        "INVALID_SPAM_REASON",
        `Keep the reason under ${MAXIMUM_SPAM_REASON_LENGTH} characters.`,
      );
    }

    const state = spam ? ("spam" as const) : ("not_spam" as const);
    const now = Date.now();
    let updated = 0;

    for (const lead of leads) {
      if (lead.spamState === state) continue;
      await ctx.db.patch("leads", lead._id, {
        spamState: state,
        spamHidden: spam ? true : undefined,
        updatedAt: now,
        lastActivityAt: now,
      });
      if (spam) await cancelOpenLeadFollowUps(ctx, lead._id, now);
      await ctx.db.insert("leadSpamEvents", {
        leadId: lead._id,
        action: spam ? "marked_spam" : "marked_not_spam",
        ...(note ? { reason: note } : {}),
        actorCountryUserId: countryUser._id,
        createdAt: now,
      });
      updated += 1;
    }

    return { updated };
  },
});
