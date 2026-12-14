import { ConvexError, v } from "convex/values";

import { countryConfig } from "../../config/country";
import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { Budget, drain, purgeLeadChildren } from "../accounts/dataDeletion";
import { CLAIM_NETWORK_WINDOW_MS } from "../claims/helpers";
import { REQUEST_RATE_LIMIT_WINDOW_MS } from "../listingRequests/helpers";
import {
  LEAD_CONFIRMATION_WINDOW_MS,
  LEAD_RATE_LIMIT_WINDOW_MS,
  LEAD_SENDER_RATE_LIMIT_WINDOW_MS,
  LEAD_TARGET_RATE_LIMIT_WINDOW_MS,
} from "./submission";

/**
 * Lead retention and Lead data-rights deletion (S21).
 *
 * Retention: `sweepExpiredLeads` runs daily and deletes every Lead whose last
 * activity is older than `countryConfig.leadRetentionMonths`, together with its
 * notes, follow-ups, status / activity history and spam events. Each run
 * deletes at most `RETENTION_BUDGET` documents and schedules its own
 * continuation while expired Leads remain.
 *
 * Data rights: the `*LeadData*` functions are INTERNAL (deploy key or Convex
 * dashboard only, the same admin gate as account deletion). See
 * docs/data-deletion-runbook.md.
 */

const RETENTION_BUDGET = 400;
const REQUEST_BUDGET = 200;
const PREVIEW_LIMIT = 200;
const RATE_LIMIT_BATCH = 500;
/** The longest `leadRateLimits` window: older counters no longer limit anything. */
const RATE_LIMIT_RETENTION_MS = Math.max(
  LEAD_RATE_LIMIT_WINDOW_MS,
  LEAD_TARGET_RATE_LIMIT_WINDOW_MS,
  LEAD_SENDER_RATE_LIMIT_WINDOW_MS,
  LEAD_CONFIRMATION_WINDOW_MS,
);
/** The longest `publicRequestRateLimits` window. */
const REQUEST_LIMIT_RETENTION_MS = Math.max(REQUEST_RATE_LIMIT_WINDOW_MS, CLAIM_NETWORK_WINDOW_MS);

/** The instant before which a Lead's last activity is past retention. */
export function leadRetentionCutoff(now: number, months: number = countryConfig.leadRetentionMonths) {
  const date = new Date(now);
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.getTime();
}

function leadsPastRetention(ctx: MutationCtx, cutoff: number) {
  return ctx.db.query("leads")
    .withIndex("by_last_activity", (q) => q.gt("lastActivityAt", undefined).lt("lastActivityAt", cutoff));
}

async function purgeLeads(ctx: MutationCtx, budget: Budget, fetch: (limit: number) => Promise<Doc<"leads">[]>) {
  return await drain(ctx, budget, "leads", fetch, (lead) => purgeLeadChildren(ctx, budget, lead._id));
}

export const sweepExpiredLeads = internalMutation({
  args: { cutoff: v.optional(v.number()) },
  returns: v.object({ done: v.boolean(), deleted: v.record(v.string(), v.number()) }),
  handler: async (ctx, args) => {
    const cutoff = args.cutoff ?? leadRetentionCutoff(Date.now());
    const budget = new Budget(RETENTION_BUDGET);
    const done = await purgeLeads(ctx, budget, (n) => leadsPastRetention(ctx, cutoff).take(n));
    if (!done) await ctx.scheduler.runAfter(0, internal.leads.retention.sweepExpiredLeads, { cutoff });
    return { done, deleted: budget.deleted as Record<string, number> };
  },
});

/** Hourly: deletes expired rate-limit counters, so network digests are short-lived. */
export const pruneRateLimits = internalMutation({
  args: {},
  returns: v.object({ deleted: v.number() }),
  handler: async (ctx) => {
    const now = Date.now();
    const [leads, requests] = await Promise.all([
      ctx.db.query("leadRateLimits")
        .withIndex("by_window_start", (q) => q.lte("windowStart", now - RATE_LIMIT_RETENTION_MS))
        .take(RATE_LIMIT_BATCH),
      ctx.db.query("publicRequestRateLimits")
        .withIndex("by_window_start", (q) => q.lte("windowStart", now - REQUEST_LIMIT_RETENTION_MS))
        .take(RATE_LIMIT_BATCH),
    ]);
    for (const row of leads) await ctx.db.delete("leadRateLimits", row._id);
    for (const row of requests) await ctx.db.delete("publicRequestRateLimits", row._id);
    if (leads.length === RATE_LIMIT_BATCH || requests.length === RATE_LIMIT_BATCH) {
      await ctx.scheduler.runAfter(0, internal.leads.retention.pruneRateLimits, {});
    }
    return { deleted: leads.length + requests.length };
  },
});

/**
 * One-off: sets `lastActivityAt` on Leads written before retention existed,
 * from their latest activity entry or their last update. Re-run with the
 * returned cursor until `isDone`.
 */
export const backfillLeadLastActivity = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: v.object({ updated: v.number(), isDone: v.boolean(), continueCursor: v.string() }),
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("leads").paginate({ cursor, numItems: 100 });
    let updated = 0;
    for (const lead of page.page) {
      if (lead.lastActivityAt !== undefined) continue;
      const latest = await ctx.db.query("leadActivityEvents")
        .withIndex("by_lead_and_created_at", (q) => q.eq("leadId", lead._id))
        .order("desc")
        .first();
      await ctx.db.patch("leads", lead._id, {
        lastActivityAt: Math.max(lead.updatedAt, lead.createdAt, latest?.createdAt ?? 0),
      });
      updated += 1;
    }
    return { updated, isDone: page.isDone, continueCursor: page.continueCursor };
  },
});

// ---------------------------------------------------------------------------
// Data-rights requests
// ---------------------------------------------------------------------------

const requesterArgs = {
  /** The address the visitor typed in the Lead form (any case). */
  email: v.optional(v.string()),
  /** A signed-in requester's account (`leads.requesterCountryUserId`). */
  countryUserId: v.optional(v.id("countryUsers")),
};

function normalizeRequesterEmail(email: string | undefined) {
  const normalized = email?.trim().toLowerCase();
  return normalized ? normalized : undefined;
}

function assertRequester(email: string | undefined, countryUserId: unknown) {
  if (email === undefined && countryUserId === undefined) {
    throw new ConvexError({ code: "REQUESTER_REQUIRED", message: "Give an email, a countryUserId, or both." });
  }
}

const providerArgs = {
  kind: v.union(v.literal("professional"), v.literal("company")),
  listingSlug: v.string(),
};

async function findListing(ctx: QueryCtx, kind: "professional" | "company", slug: string) {
  const listing = kind === "professional"
    ? await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", slug)).unique()
    : await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
  if (listing === null) throw new ConvexError({ code: "LISTING_NOT_FOUND", message: "No listing has this slug." });
  return listing;
}

/** Read-only count of the Leads a requester sent, capped at PREVIEW_LIMIT. */
export const previewRequesterLeadData = internalQuery({
  args: requesterArgs,
  returns: v.object({ byEmail: v.number(), byAccount: v.number(), truncated: v.boolean() }),
  handler: async (ctx, args) => {
    const email = normalizeRequesterEmail(args.email);
    assertRequester(email, args.countryUserId);
    const byEmail = email === undefined ? [] : await ctx.db.query("leads")
      .withIndex("by_contact_email_and_created", (q) => q.eq("contactEmailNormalized", email))
      .take(PREVIEW_LIMIT + 1);
    const byAccount = args.countryUserId === undefined ? [] : await ctx.db.query("leads")
      .withIndex("by_requester_and_created", (q) => q.eq("requesterCountryUserId", args.countryUserId))
      .take(PREVIEW_LIMIT + 1);
    return {
      byEmail: Math.min(byEmail.length, PREVIEW_LIMIT),
      byAccount: Math.min(byAccount.length, PREVIEW_LIMIT),
      truncated: byEmail.length > PREVIEW_LIMIT || byAccount.length > PREVIEW_LIMIT,
    };
  },
});

/**
 * Deletes every Lead a visitor sent (matched by the typed email and/or the
 * signed-in account) with its children. Re-run until `done: true`.
 */
export const deleteRequesterLeadData = internalMutation({
  args: requesterArgs,
  returns: v.object({ done: v.boolean(), deleted: v.record(v.string(), v.number()) }),
  handler: async (ctx, args) => {
    const email = normalizeRequesterEmail(args.email);
    assertRequester(email, args.countryUserId);
    const budget = new Budget(REQUEST_BUDGET);
    const done =
      (email === undefined || await purgeLeads(ctx, budget, (n) => ctx.db.query("leads")
        .withIndex("by_contact_email_and_created", (q) => q.eq("contactEmailNormalized", email)).take(n))) &&
      (args.countryUserId === undefined || await purgeLeads(ctx, budget, (n) => ctx.db.query("leads")
        .withIndex("by_requester_and_created", (q) => q.eq("requesterCountryUserId", args.countryUserId)).take(n)));
    return { done, deleted: budget.deleted as Record<string, number> };
  },
});

/** Read-only count of the Leads addressed to a listing, capped at PREVIEW_LIMIT. */
export const previewProviderLeadData = internalQuery({
  args: providerArgs,
  returns: v.object({ listingId: v.string(), leads: v.number(), truncated: v.boolean() }),
  handler: async (ctx, args) => {
    const listing = await findListing(ctx, args.kind, args.listingSlug);
    const rows = args.kind === "professional"
      ? await ctx.db.query("leads")
          .withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", listing._id as Doc<"professionals">["_id"]))
          .take(PREVIEW_LIMIT + 1)
      : await ctx.db.query("leads")
          .withIndex("by_company_visibility_and_created", (q) => q.eq("companyId", listing._id as Doc<"companies">["_id"]))
          .take(PREVIEW_LIMIT + 1);
    return { listingId: listing._id, leads: Math.min(rows.length, PREVIEW_LIMIT), truncated: rows.length > PREVIEW_LIMIT };
  },
});

/**
 * Deletes every Lead addressed to one listing (a provider's request to erase
 * its Lead data), with notes, follow-ups and history. The listing itself is
 * untouched. `confirmSlug` must repeat the slug. Re-run until `done: true`.
 */
export const deleteProviderLeadData = internalMutation({
  args: { ...providerArgs, confirmSlug: v.string() },
  returns: v.object({ done: v.boolean(), deleted: v.record(v.string(), v.number()) }),
  handler: async (ctx, args) => {
    if (args.confirmSlug !== args.listingSlug) {
      throw new ConvexError({ code: "CONFIRM_SLUG_MISMATCH", message: "confirmSlug must repeat listingSlug." });
    }
    const listing = await findListing(ctx, args.kind, args.listingSlug);
    const budget = new Budget(REQUEST_BUDGET);
    const done = args.kind === "professional"
      ? await purgeLeads(ctx, budget, (n) => ctx.db.query("leads")
          .withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", listing._id as Doc<"professionals">["_id"]))
          .take(n))
      : await purgeLeads(ctx, budget, (n) => ctx.db.query("leads")
          .withIndex("by_company_visibility_and_created", (q) => q.eq("companyId", listing._id as Doc<"companies">["_id"]))
          .take(n));
    return { done, deleted: budget.deleted as Record<string, number> };
  },
});
