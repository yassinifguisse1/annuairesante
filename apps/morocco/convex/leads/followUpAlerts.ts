import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { MAXIMUM_COMPANY_MEMBERS, hasCompanyCrmAccess } from "../companies/helpers";
import { scheduleAccountNotification } from "../notifications/delivery";
import { MAXIMUM_PROFESSIONAL_MEMBERS } from "../professionals/helpers";
import { canManageAllCompanyLeads, canManageProfessionalLeads } from "../providers/permissions";
import { requireActiveCountryUser } from "../users/helpers";
import { leadError } from "./helpers";
import { activeLeadAssignee, leadProvider, listListingManagers, type LeadWorker } from "./recipients";
import { leadProviderValidator, type LeadProviderRef } from "./validators";

/**
 * Follow-up alerts, alongside the 08:00 daily digest (`reminders.ts`):
 *
 * - Due-time email: a follow-up with a time schedules one job at that time.
 *   The job carries the follow-up revision; every edit, reschedule, completion
 *   or cancellation bumps it, so an outdated job finds a newer revision and
 *   does nothing, and the edit schedules a fresh job when it keeps a time.
 *   Date-only and past-due follow-ups rely on the daily digest instead.
 * - Workspace bell: the overdue follow-ups the signed-in member would be
 *   reminded about, across the listings they work Leads for.
 *
 * Both reach the same people: a Lead's active assignee, otherwise the
 * listing's owners and Lead managers. Emails carry no follow-up title and no
 * Lead contact data, only the listing name and a link.
 */

type StoredFollowUp = Extract<Doc<"leadFollowUps">, { dueDate: string }>;

/** Schedule the due-time email for one follow-up revision, when it has a future time. */
export async function scheduleFollowUpDueReminder(
  ctx: MutationCtx,
  followUpId: Id<"leadFollowUps">,
  revision: number,
  dueAt: number | undefined,
) {
  if (dueAt === undefined || dueAt <= Date.now()) return;
  await ctx.scheduler.runAt(dueAt, internal.leads.followUpAlerts.sendFollowUpDueReminder, { followUpId, revision });
}

/** Who is reminded about a Lead's follow-ups: its active assignee, otherwise its managers. */
async function followUpRecipients(ctx: MutationCtx, lead: Doc<"leads">): Promise<LeadWorker[]> {
  const assignee = await activeLeadAssignee(ctx, lead);
  return assignee !== null ? [assignee] : await listListingManagers(ctx, leadProvider(lead));
}

export const sendFollowUpDueReminder = internalMutation({
  args: { followUpId: v.id("leadFollowUps"), revision: v.number() },
  returns: v.null(),
  handler: async (ctx, { followUpId, revision }) => {
    const followUp = await ctx.db.get("leadFollowUps", followUpId);
    if (followUp === null || !("dueDate" in followUp) || followUp.revision !== revision ||
        followUp.completedAt !== null || followUp.cancelledAt !== undefined || followUp.dueAt === undefined) {
      return null;
    }
    const lead = await ctx.db.get("leads", followUp.leadId);
    if (lead === null || lead.spamHidden === true) return null;
    const provider = leadProvider(lead);
    const listing = provider.kind === "professional"
      ? await ctx.db.get("professionals", provider.id)
      : await ctx.db.get("companies", provider.id);
    if (listing === null || listing.profileStatus === "archived") return null;

    const message = {
      type: "follow_up_due" as const,
      listing: { kind: provider.kind, name: listing.displayName, slug: listing.slug },
      leadId: lead._id,
    };
    for (const recipient of await followUpRecipients(ctx, lead)) {
      await scheduleAccountNotification(
        ctx, recipient.countryUserId, message, `follow-up-due/${followUpId}/${revision}/${recipient.countryUserId}`,
      );
    }
    return null;
  },
});

// ---------------------------------------------------------------------------
// Workspace bell
// ---------------------------------------------------------------------------

/** Listings scanned per bell read; members of more listings see a capped list. */
const BELL_LISTING_LIMIT = 12;
/** Overdue rows read per listing; leaves room for skipped Leads. */
const BELL_SCAN_PER_LISTING = 20;
/** Items returned to the bell. */
const BELL_ITEM_LIMIT = 10;

type WorkedListing = {
  provider: LeadProviderRef;
  membershipId: Id<"professionalMembers"> | Id<"companyMembers">;
  /** Owners and Lead managers also get Leads without an active assignee. */
  managesAll: boolean;
};

async function listWorkedListings(ctx: QueryCtx, countryUserId: Id<"countryUsers">): Promise<WorkedListing[]> {
  const [professionalMemberships, companyMemberships] = await Promise.all([
    ctx.db.query("professionalMembers")
      .withIndex("by_user_and_status", (q) => q.eq("countryUserId", countryUserId).eq("status", "active"))
      .take(MAXIMUM_PROFESSIONAL_MEMBERS),
    ctx.db.query("companyMembers")
      .withIndex("by_user_and_status", (q) => q.eq("countryUserId", countryUserId).eq("status", "active"))
      .take(MAXIMUM_COMPANY_MEMBERS),
  ]);
  const listings: WorkedListing[] = [];
  for (const membership of professionalMemberships) {
    if (!canManageProfessionalLeads(membership)) continue;
    listings.push({ provider: { kind: "professional", id: membership.professionalId }, membershipId: membership._id, managesAll: true });
  }
  for (const membership of companyMemberships) {
    if (!hasCompanyCrmAccess(membership)) continue;
    listings.push({
      provider: { kind: "company", id: membership.companyId },
      membershipId: membership._id,
      managesAll: canManageAllCompanyLeads(membership),
    });
  }
  return listings.slice(0, BELL_LISTING_LIMIT);
}

/** True when the member would get this Lead's reminders. */
async function remindsMember(ctx: QueryCtx, lead: Doc<"leads">, listing: WorkedListing) {
  const assignedMemberId = lead.assignment?.memberId ?? null;
  if (assignedMemberId === listing.membershipId) return true;
  if (!listing.managesAll) return false;
  return assignedMemberId === null || (await activeLeadAssignee(ctx, lead)) === null;
}

const bellItemValidator = v.object({
  followUpId: v.id("leadFollowUps"),
  leadId: v.id("leads"),
  contactName: v.string(),
  title: v.optional(v.string()),
  dueDate: v.string(),
  dueAt: v.optional(v.number()),
  scheduleAt: v.number(),
  provider: leadProviderValidator,
  listing: v.object({ slug: v.string(), displayName: v.string() }),
});

/**
 * Overdue open follow-ups for the signed-in member, oldest first, across the
 * listings whose Leads they work. Spam-hidden Leads and archived listings are
 * left out. Administrative accounts never act through memberships.
 */
export const getMyOverdueFollowUps = query({
  args: { now: v.number() },
  returns: v.object({
    /** False when the member works no Leads (or is an administrator): the bell stays hidden. */
    available: v.boolean(),
    items: v.array(bellItemValidator),
    hasMore: v.boolean(),
  }),
  handler: async (ctx, { now }) => {
    if (!Number.isSafeInteger(now)) leadError("INVALID_LEAD_FOLLOW_UP_DATE", "Choose a valid date.");
    const countryUser = await requireActiveCountryUser(ctx);
    if (await hasAdministrativeAccess(ctx, countryUser._id)) return { available: false, items: [], hasMore: false };
    const listings = await listWorkedListings(ctx, countryUser._id);
    if (listings.length === 0) return { available: false, items: [], hasMore: false };

    let hasMore = false;
    const groups = await Promise.all(listings.map(async (listing) => {
      const { provider } = listing;
      const record = provider.kind === "professional"
        ? await ctx.db.get("professionals", provider.id)
        : await ctx.db.get("companies", provider.id);
      if (record === null || record.profileStatus === "archived") return [];
      const rows = await ctx.db.query("leadFollowUps")
        .withIndex("by_provider_cancelled_completed_schedule_at", (q) =>
          q.eq("provider.kind", provider.kind).eq("provider.id", provider.id)
            .eq("cancelledAt", undefined).eq("completedAt", null).lt("scheduleAt", now))
        .take(BELL_SCAN_PER_LISTING);
      if (rows.length === BELL_SCAN_PER_LISTING) hasMore = true;
      const items = await Promise.all(rows.map(async (row) => {
        if (!("dueDate" in row) || row.scheduleAt === undefined) return null;
        const followUp: StoredFollowUp = row;
        const lead = await ctx.db.get("leads", followUp.leadId);
        if (lead === null || lead.spamHidden === true) return null;
        const owned = lead.targetType === "professional" ? lead.professionalId : lead.companyId;
        if (owned !== provider.id || !(await remindsMember(ctx, lead, listing))) return null;
        return {
          followUpId: followUp._id,
          leadId: lead._id,
          contactName: lead.contactName,
          ...(followUp.title === undefined ? {} : { title: followUp.title }),
          dueDate: followUp.dueDate,
          ...(followUp.dueAt === undefined ? {} : { dueAt: followUp.dueAt }),
          scheduleAt: row.scheduleAt,
          provider,
          listing: { slug: record.slug, displayName: record.displayName },
        };
      }));
      return items.filter((item) => item !== null);
    }));
    const items = groups.flat().sort((a, b) => a.scheduleAt - b.scheduleAt);
    return { available: true, items: items.slice(0, BELL_ITEM_LIMIT), hasMore: hasMore || items.length > BELL_ITEM_LIMIT };
  },
});
