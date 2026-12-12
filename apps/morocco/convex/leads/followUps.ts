import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import { isLeadCalendarDate, leadCalendarDate, leadFollowUpDeadline } from "../../lib/lead-calendar";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { appendLeadActivity } from "./activity";
import { scheduleFollowUpDueReminder } from "./followUpAlerts";
import { assertLeadPageSize, leadError, requireCompanyLeadAccess, requireProfessionalLeadAccess, requireProviderLead } from "./helpers";
import {
  LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH,
  LEAD_FOLLOW_UP_TITLE_MAX_LENGTH,
  leadFollowUpDtoValidator,
  leadProviderValidator,
  nextLeadFollowUpValidator,
  type LeadFollowUpDto,
  type LeadProviderRef,
} from "./validators";

const leadScope = { provider: leadProviderValidator, leadId: v.id("leads") };
const followUpScope = {
  ...leadScope, followUpId: v.id("leadFollowUps"), expectedRevision: v.number(),
};
const dueFields = { dueDate: v.string(), dueAt: v.optional(v.number()) };

type StoredFollowUp = Extract<Doc<"leadFollowUps">, { dueDate: string }>;
type FollowUpScope = { provider: LeadProviderRef; leadId: Id<"leads">; followUpId: Id<"leadFollowUps">; expectedRevision: number };

function assertDueDate(dueDate: string, dueAt?: number) {
  if (!isLeadCalendarDate(dueDate) || (dueAt !== undefined && (
    !Number.isSafeInteger(dueAt) || Math.abs(dueAt) > 8.64e15 || leadCalendarDate(dueAt) !== dueDate
  ))) {
    leadError("INVALID_LEAD_FOLLOW_UP_DATE", "Choose a valid due date and time.");
  }
}

function normalizeDetails(title: string, description?: string) {
  const normalizedTitle = title.trim();
  const normalizedDescription = description?.trim();
  if (!normalizedTitle || normalizedTitle.length > LEAD_FOLLOW_UP_TITLE_MAX_LENGTH
      || (normalizedDescription?.length ?? 0) > LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH) {
    leadError("INVALID_LEAD_FOLLOW_UP_DETAILS", "Enter a title and a description within the character limits.");
  }
  return { title: normalizedTitle, description: normalizedDescription || undefined };
}

function effectiveDescription(followUp: StoredFollowUp) {
  return (followUp.description ?? followUp.legacy?.description) || undefined;
}

function presentNext(followUp: StoredFollowUp) {
  const { _id, title, dueDate, dueAt } = followUp;
  return {
    id: _id,
    dueDate,
    ...(dueAt === undefined ? {} : { dueAt }),
    ...(title === undefined ? {} : { title }),
  };
}

function presentFollowUp(followUp: StoredFollowUp): LeadFollowUpDto {
  const description = effectiveDescription(followUp);
  return {
    ...presentNext(followUp),
    completedAt: followUp.completedAt,
    revision: followUp.revision,
    ...(description === undefined ? {} : { description }),
  };
}

async function requireLeadFollowUp(ctx: MutationCtx, { provider, leadId, followUpId }: FollowUpScope) {
  const { countryUser } = await requireProviderLead(ctx, provider, leadId);
  const followUp = await ctx.db.get("leadFollowUps", followUpId);
  if (followUp === null || followUp.leadId !== leadId || !("dueDate" in followUp)) {
    leadError("LEAD_FOLLOW_UP_NOT_FOUND", "This follow-up is unavailable.");
  }
  return { countryUser, followUp };
}

function assertOpen(followUp: StoredFollowUp, expectedRevision: number) {
  if (followUp.completedAt !== null) {
    leadError("LEAD_FOLLOW_UP_COMPLETED", "This follow-up has already been completed.");
  }
  if (followUp.cancelledAt !== undefined) {
    leadError("LEAD_FOLLOW_UP_CANCELLED", "This follow-up has already been cancelled.");
  }
  if (followUp.revision !== expectedRevision) {
    leadError("LEAD_FOLLOW_UP_CHANGED", "This follow-up has already been updated.");
  }
}

function openLeadFollowUps(ctx: QueryCtx | MutationCtx, leadId: Id<"leads">) {
  return ctx.db.query("leadFollowUps")
    .withIndex("by_lead_cancelled_completed_due_date_schedule_at", (q) =>
      q.eq("leadId", leadId).eq("cancelledAt", undefined).eq("completedAt", null),
    );
}

export async function getNextLeadFollowUp(ctx: QueryCtx | MutationCtx, leadId: Id<"leads">) {
  const first = await openLeadFollowUps(ctx, leadId).first();
  if (!first || !("dueDate" in first)) return undefined;
  if (first.scheduleAt !== undefined) return presentNext(first);
  // Unindexed date-only records are due at the end of the day. Check for a
  // timed item earlier that same day until the migration has populated the index.
  const timed = await ctx.db.query("leadFollowUps")
    .withIndex("by_lead_cancelled_completed_due_date_schedule_at", (q) =>
      q.eq("leadId", leadId).eq("cancelledAt", undefined).eq("completedAt", null)
        .eq("dueDate", first.dueDate).gt("scheduleAt", undefined).lt("scheduleAt", leadFollowUpDeadline(first.dueDate)),
    ).first();
  return presentNext(timed && "dueDate" in timed ? timed : first);
}

/** Cancels a Lead's open follow-ups (a Lead marked as spam keeps no reminders). */
export async function cancelOpenLeadFollowUps(ctx: MutationCtx, leadId: Id<"leads">, now: number) {
  const open = await openLeadFollowUps(ctx, leadId).take(100);
  for (const row of open) {
    if ("dueDate" in row) await ctx.db.patch("leadFollowUps", row._id, { cancelledAt: now, revision: row.revision + 1 });
  }
}

/** Keeps the Sales reminder scope in step with a Company Lead's assignee. */
export async function reassignOpenLeadFollowUps(
  ctx: MutationCtx,
  leadId: Id<"leads">,
  assigneeMemberId: Id<"companyMembers"> | null,
) {
  const open = await openLeadFollowUps(ctx, leadId).take(100);
  for (const row of open) {
    if ("dueDate" in row) await ctx.db.patch("leadFollowUps", row._id, { assigneeMemberId: assigneeMemberId ?? undefined });
  }
}

export const listLeadFollowUps = query({
  args: { ...leadScope, completed: v.boolean(), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(leadFollowUpDtoValidator),
  handler: async (ctx, { provider, leadId, completed, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    await requireProviderLead(ctx, provider, leadId);
    const rows = completed
      ? ctx.db.query("leadFollowUps")
          .withIndex("by_lead_cancelled_completed_due_date_schedule_at", (q) =>
            q.eq("leadId", leadId).eq("cancelledAt", undefined).gt("completedAt", null),
          ).order("desc")
      : openLeadFollowUps(ctx, leadId);
    const result = await rows.paginate(paginationOpts);
    return { ...result, page: result.page.flatMap((row) => "dueDate" in row ? [presentFollowUp(row)] : []) };
  },
});

const overviewItem = nextLeadFollowUpValidator.extend({ leadId: v.id("leads"), contactName: v.string() });
const overviewGroup = v.object({ items: v.array(overviewItem), hasMore: v.boolean() });
const overviewLimit = 6;
/** Rows read per group; leaves room for skipped spam-hidden or reassigned Leads. */
const overviewScan = 24;

export const getProviderFollowUps = query({
  args: { provider: leadProviderValidator, now: v.number() },
  returns: v.object({ overdue: overviewGroup, upcoming: overviewGroup }),
  handler: async (ctx, { provider, now }) => {
    // Owners and managers see every reminder; a Sales member sees reminders on
    // the Leads assigned to them (S11b).
    let salesMemberId: Id<"companyMembers"> | null = null;
    if (provider.kind === "company") {
      const access = await requireCompanyLeadAccess(ctx, provider.id);
      if (!access.canAssign) salesMemberId = access.membership._id;
    } else {
      await requireProfessionalLeadAccess(ctx, provider.id);
    }
    if (!Number.isSafeInteger(now)) leadError("INVALID_LEAD_FOLLOW_UP_DATE", "Choose a valid date.");
    async function group(overdue: boolean) {
      const rows = salesMemberId === null
        ? await ctx.db.query("leadFollowUps")
            .withIndex("by_provider_cancelled_completed_schedule_at", (q) => {
              const open = q.eq("provider.kind", provider.kind).eq("provider.id", provider.id)
                .eq("cancelledAt", undefined).eq("completedAt", null);
              return overdue ? open.lt("scheduleAt", now) : open.gte("scheduleAt", now);
            }).take(overviewScan)
        : await ctx.db.query("leadFollowUps")
            .withIndex("by_provider_assignee_cancelled_completed_schedule_at", (q) => {
              const open = q.eq("provider.kind", provider.kind).eq("provider.id", provider.id)
                .eq("assigneeMemberId", salesMemberId ?? undefined).eq("cancelledAt", undefined).eq("completedAt", null);
              return overdue ? open.lt("scheduleAt", now) : open.gte("scheduleAt", now);
            }).take(overviewScan);
      const items = (await Promise.all(rows.map(async (row) => {
        if (!("dueDate" in row)) return null;
        const lead = await ctx.db.get("leads", row.leadId);
        if (!lead || lead.targetType !== provider.kind ||
            (lead.targetType === "company" ? lead.companyId : lead.professionalId) !== provider.id) return null;
        // Spam-hidden Leads never count as due or overdue.
        if (lead.spamHidden === true) return null;
        if (salesMemberId !== null && (lead.targetType !== "company" || lead.assignment?.memberId !== salesMemberId)) return null;
        return { ...presentNext(row), leadId: lead._id, contactName: lead.contactName };
      }))).filter((item) => item !== null);
      return { items: items.slice(0, overviewLimit), hasMore: items.length > overviewLimit || rows.length === overviewScan };
    }
    const [overdue, upcoming] = await Promise.all([group(true), group(false)]);
    return { overdue, upcoming };
  },
});

/** Backfill the Provider and deadline indexes from earlier CRM and date-only rows. */
/**
 * One-off (S11b): copies the assignee of assigned Company Leads onto their
 * open follow-ups written before `assigneeMemberId` existed, so Sales members
 * see them in their reminders. Re-run with the returned cursor until `isDone`.
 */
export const backfillFollowUpAssignees = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: v.object({ count: v.number(), isDone: v.boolean(), continueCursor: v.string() }),
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.query("leadFollowUps")
      .withIndex("by_cancelled_completed_schedule_at", (q) => q.eq("cancelledAt", undefined).eq("completedAt", null))
      .paginate({ cursor, numItems: 100 });
    let count = 0;
    for (const row of page) {
      if (!("dueDate" in row) || row.assigneeMemberId !== undefined) continue;
      const lead = await ctx.db.get("leads", row.leadId);
      const memberId = lead?.targetType === "company" ? lead.assignment?.memberId : undefined;
      if (!memberId) continue;
      await ctx.db.patch("leadFollowUps", row._id, { assigneeMemberId: memberId });
      count += 1;
    }
    return { count, isDone, continueCursor };
  },
});

export const migrateLegacyLeadFollowUps = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: v.object({ count: v.number(), isDone: v.boolean(), continueCursor: v.string() }),
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.query("leadFollowUps").paginate({ cursor, numItems: 50 });
    let count = 0;
    for (const row of page) {
      const current = "dueDate" in row;
      if (current ? row.provider !== undefined && row.scheduleAt !== undefined : row.status === "cancelled") continue;
      const lead = await ctx.db.get("leads", row.leadId);
      if (!lead) continue;
      const provider = lead.targetType === "professional"
        ? { kind: "professional" as const, id: lead.professionalId }
        : { kind: "company" as const, id: lead.companyId };
      const dueDate = current ? row.dueDate : leadCalendarDate(row.dueAt);
      // A later date-only edit may have intentionally removed the old time.
      const legacyDueAt = current && row.revision === 1 ? row.legacy?.dueAt : undefined;
      const dueAt = row.dueAt ?? (legacyDueAt !== undefined && leadCalendarDate(legacyDueAt) === dueDate
        ? legacyDueAt : undefined);
      const schedule = { provider, scheduleAt: leadFollowUpDeadline(dueDate, dueAt), ...(dueAt === undefined ? {} : { dueAt }) };
      if (current) {
        await ctx.db.patch("leadFollowUps", row._id, schedule);
      } else {
        const { description, createdByCountryUserId, createdAt, updatedAt } = row;
        await ctx.db.replace("leadFollowUps", row._id, {
          ...schedule,
          leadId: row.leadId,
          dueDate,
          completedAt: row.status === "completed" ? row.completedAt ?? updatedAt : null,
          revision: 1,
          legacy: {
            dueAt: row.dueAt, createdByCountryUserId, createdAt, updatedAt,
            ...(description === undefined ? {} : { description }),
          },
        });
      }
      count += 1;
    }
    return { count, isDone, continueCursor };
  },
});

export const scheduleLeadFollowUp = mutation({
  args: { ...leadScope, ...dueFields, title: v.optional(v.string()), description: v.optional(v.string()) },
  returns: v.id("leadFollowUps"),
  handler: async (ctx, { provider, leadId, dueDate, dueAt, title, description }) => {
    const { countryUser, lead } = await requireProviderLead(ctx, provider, leadId);
    assertDueDate(dueDate, dueAt);
    const assigneeMemberId = lead.targetType === "company" ? lead.assignment?.memberId ?? undefined : undefined;
    const details = title === undefined && dueAt === undefined && description === undefined
      ? undefined : normalizeDetails(title ?? "", description);
    const now = Date.now();
    const id = await ctx.db.insert("leadFollowUps", {
      provider,
      leadId,
      dueDate,
      scheduleAt: leadFollowUpDeadline(dueDate, dueAt),
      ...(dueAt === undefined ? {} : { dueAt }),
      ...(assigneeMemberId === undefined ? {} : { assigneeMemberId }),
      ...(details ? { title: details.title } : {}),
      ...(details?.description === undefined ? {} : { description: details.description }),
      completedAt: null,
      revision: 1,
    });
    await appendLeadActivity(ctx, leadId, countryUser, "follow_up_scheduled", now, { dueAt });
    await scheduleFollowUpDueReminder(ctx, id, 1, dueAt);
    return id;
  },
});

export const rescheduleLeadFollowUp = mutation({
  args: { ...followUpScope, ...dueFields },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser, followUp } = await requireLeadFollowUp(ctx, args);
    assertOpen(followUp, args.expectedRevision);
    assertDueDate(args.dueDate, args.dueAt);
    const dueAt = args.dueAt ?? (args.dueDate === followUp.dueDate ? followUp.dueAt : undefined);
    if (followUp.dueDate === args.dueDate && followUp.dueAt === dueAt) return null;
    await ctx.db.patch("leadFollowUps", followUp._id, {
      provider: args.provider,
      dueDate: args.dueDate,
      dueAt,
      scheduleAt: leadFollowUpDeadline(args.dueDate, dueAt),
      revision: followUp.revision + 1,
    });
    await appendLeadActivity(ctx, args.leadId, countryUser, "follow_up_rescheduled", Date.now(), { dueAt });
    await scheduleFollowUpDueReminder(ctx, followUp._id, followUp.revision + 1, dueAt);
    return null;
  },
});

export const updateLeadFollowUp = mutation({
  args: { ...followUpScope, ...dueFields, title: v.string(), description: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser, followUp } = await requireLeadFollowUp(ctx, args);
    assertOpen(followUp, args.expectedRevision);
    assertDueDate(args.dueDate, args.dueAt);
    const { title, description } = normalizeDetails(args.title, args.description);
    const moved = followUp.dueDate !== args.dueDate || followUp.dueAt !== args.dueAt;
    const edited = followUp.title !== title || effectiveDescription(followUp) !== description;
    if (!moved && !edited) return null;
    await ctx.db.patch("leadFollowUps", followUp._id, {
      provider: args.provider,
      dueDate: args.dueDate,
      dueAt: args.dueAt,
      scheduleAt: leadFollowUpDeadline(args.dueDate, args.dueAt),
      revision: followUp.revision + 1,
      title,
      // An explicit empty value records that the old description was cleared.
      description: description ?? "",
    });
    const now = Date.now();
    if (edited) await appendLeadActivity(ctx, args.leadId, countryUser, "follow_up_edited", now);
    if (moved) await appendLeadActivity(ctx, args.leadId, countryUser, "follow_up_rescheduled", now, { dueAt: args.dueAt });
    // The revision changed, so the previous due-time job will do nothing.
    await scheduleFollowUpDueReminder(ctx, followUp._id, followUp.revision + 1, args.dueAt);
    return null;
  },
});

export const completeLeadFollowUp = mutation({
  args: followUpScope,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser, followUp } = await requireLeadFollowUp(ctx, args);
    if (followUp.completedAt !== null) return null;
    assertOpen(followUp, args.expectedRevision);
    const now = Date.now();
    await ctx.db.patch("leadFollowUps", followUp._id, { completedAt: now, revision: followUp.revision + 1 });
    await appendLeadActivity(ctx, args.leadId, countryUser, "follow_up_completed", now, { dueAt: followUp.dueAt });
    return null;
  },
});

export const cancelLeadFollowUp = mutation({
  args: followUpScope,
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser, followUp } = await requireLeadFollowUp(ctx, args);
    if (followUp.cancelledAt !== undefined) return null;
    assertOpen(followUp, args.expectedRevision);
    const now = Date.now();
    await ctx.db.patch("leadFollowUps", followUp._id, { cancelledAt: now, revision: followUp.revision + 1 });
    await appendLeadActivity(ctx, args.leadId, countryUser, "follow_up_cancelled", now, { dueAt: followUp.dueAt });
    return null;
  },
});
