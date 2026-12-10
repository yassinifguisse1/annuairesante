import { v } from "convex/values";

import { leadCalendarDate, leadFollowUpDeadline } from "../../lib/lead-calendar";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, type MutationCtx } from "../_generated/server";
import { scheduleAccountNotification } from "../notifications/delivery";
import { activeCompanyAssignee, leadProvider, listListingManagers, type LeadWorker } from "./recipients";

/**
 * Daily follow-up reminder digest (S11b).
 *
 * 1. `startFollowUpDigest` (cron) fixes the local day and its end.
 * 2. `collectFollowUpDigestPage` reads open follow-ups due by the end of that
 *    day, a page at a time through an index, and adds each one to its
 *    recipients' rows in `leadFollowUpDigests`. A Company Lead with an active
 *    assignee goes to that assignee; every other Lead goes to the listing's
 *    active owners and managers. Spam-hidden Leads are skipped.
 * 3. `sendFollowUpDigests` schedules one email per row (a count and links,
 *    no Lead personal data) and deletes the row, a batch at a time.
 *
 * Every step is a bounded transaction that schedules its own continuation.
 */

const FOLLOW_UP_PAGE = 100;
const DIGEST_SEND_BATCH = 50;
/** Links listed in one digest email; the count still covers everything. */
export const DIGEST_MAX_LINKS = 10;

export const startFollowUpDigest = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const digestDate = leadCalendarDate(now);
    await ctx.scheduler.runAfter(0, internal.leads.reminders.collectFollowUpDigestPage, {
      digestDate, cutoff: leadFollowUpDeadline(digestDate), now, cursor: null,
    });
    return null;
  },
});

async function addToDigest(
  ctx: MutationCtx,
  digestDate: string,
  countryUserId: Id<"countryUsers">,
  overdue: boolean,
  link: { kind: "professional" | "company"; slug: string; leadId: Id<"leads"> },
) {
  const row = await ctx.db.query("leadFollowUpDigests")
    .withIndex("by_date_and_user", (q) => q.eq("digestDate", digestDate).eq("countryUserId", countryUserId))
    .unique();
  if (row === null) {
    await ctx.db.insert("leadFollowUpDigests", {
      digestDate, countryUserId, dueCount: overdue ? 0 : 1, overdueCount: overdue ? 1 : 0, leads: [link],
    });
    return;
  }
  const listed = row.leads.some((lead) => lead.leadId === link.leadId);
  await ctx.db.patch("leadFollowUpDigests", row._id, {
    dueCount: row.dueCount + (overdue ? 0 : 1),
    overdueCount: row.overdueCount + (overdue ? 1 : 0),
    ...(listed || row.leads.length >= DIGEST_MAX_LINKS ? {} : { leads: [...row.leads, link] }),
  });
}

export const collectFollowUpDigestPage = internalMutation({
  args: { digestDate: v.string(), cutoff: v.number(), now: v.number(), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { digestDate, cutoff, now, cursor }) => {
    const page = await ctx.db.query("leadFollowUps")
      .withIndex("by_cancelled_completed_schedule_at", (q) =>
        q.eq("cancelledAt", undefined).eq("completedAt", null).gt("scheduleAt", undefined).lte("scheduleAt", cutoff))
      .paginate({ cursor, numItems: FOLLOW_UP_PAGE });

    const listings = new Map<string, Doc<"professionals"> | Doc<"companies"> | null>();
    const managers = new Map<string, LeadWorker[]>();
    for (const followUp of page.page) {
      if (!("dueDate" in followUp) || followUp.scheduleAt === undefined) continue;
      const lead = await ctx.db.get("leads", followUp.leadId);
      if (lead === null || lead.spamHidden === true) continue;
      const provider = leadProvider(lead);
      const key = `${provider.kind}:${provider.id}`;
      if (!listings.has(key)) {
        listings.set(key, provider.kind === "professional"
          ? await ctx.db.get("professionals", provider.id)
          : await ctx.db.get("companies", provider.id));
      }
      const listing = listings.get(key);
      if (!listing || listing.profileStatus === "archived") continue;
      const assignee = await activeCompanyAssignee(ctx, lead);
      let recipients: LeadWorker[];
      if (assignee !== null) {
        recipients = [assignee];
      } else {
        if (!managers.has(key)) managers.set(key, await listListingManagers(ctx, provider));
        recipients = managers.get(key) ?? [];
      }
      const overdue = followUp.scheduleAt < now;
      for (const recipient of recipients) {
        await addToDigest(ctx, digestDate, recipient.countryUserId, overdue, {
          kind: provider.kind, slug: listing.slug, leadId: lead._id,
        });
      }
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.leads.reminders.collectFollowUpDigestPage, {
        digestDate, cutoff, now, cursor: page.continueCursor,
      });
    } else {
      await ctx.scheduler.runAfter(0, internal.leads.reminders.sendFollowUpDigests, { digestDate });
    }
    return null;
  },
});

export const sendFollowUpDigests = internalMutation({
  args: { digestDate: v.string() },
  returns: v.null(),
  handler: async (ctx, { digestDate }) => {
    const rows = await ctx.db.query("leadFollowUpDigests")
      .withIndex("by_date_and_user", (q) => q.eq("digestDate", digestDate))
      .take(DIGEST_SEND_BATCH);
    for (const row of rows) {
      await scheduleAccountNotification(ctx, row.countryUserId, {
        type: "follow_up_digest",
        dueCount: row.dueCount,
        overdueCount: row.overdueCount,
        leads: row.leads,
      }, `follow-up-digest/${digestDate}/${row.countryUserId}`);
      await ctx.db.delete("leadFollowUpDigests", row._id);
    }
    if (rows.length === DIGEST_SEND_BATCH) {
      await ctx.scheduler.runAfter(0, internal.leads.reminders.sendFollowUpDigests, { digestDate });
    }
    return null;
  },
});
