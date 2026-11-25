import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import { isLeadCalendarDate, leadCalendarDate } from "../../lib/lead-calendar";
import type { Id } from "../_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "../_generated/server";
import { assertLeadPageSize, leadError, requireProviderLead } from "./helpers";
import { leadFollowUpDtoValidator, leadProviderValidator } from "./validators";

const leadScope = {
  provider: leadProviderValidator,
  leadId: v.id("leads"),
};

const followUpScope = {
  ...leadScope,
  followUpId: v.id("leadFollowUps"),
  expectedRevision: v.number(),
};

function assertDueDate(dueDate: string) {
  if (!isLeadCalendarDate(dueDate)) {
    leadError("INVALID_LEAD_FOLLOW_UP_DATE", "Choose a valid due date.");
  }
}

async function requireLeadFollowUp(
  ctx: MutationCtx,
  leadId: Id<"leads">,
  followUpId: Id<"leadFollowUps">,
) {
  const followUp = await ctx.db.get("leadFollowUps", followUpId);
  if (followUp === null || followUp.leadId !== leadId || !("dueDate" in followUp)) {
    leadError("LEAD_FOLLOW_UP_NOT_FOUND", "This follow-up is unavailable.");
  }
  return followUp;
}

function assertCurrentRevision(revision: number, expectedRevision: number) {
  if (revision !== expectedRevision) {
    leadError("LEAD_FOLLOW_UP_CHANGED", "This follow-up has already been updated.");
  }
}

export const listLeadFollowUps = query({
  args: {
    ...leadScope,
    completed: v.boolean(),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(leadFollowUpDtoValidator),
  handler: async (ctx, { provider, leadId, completed, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    await requireProviderLead(ctx, provider, leadId);
    const result = await ctx.db
      .query("leadFollowUps")
      .withIndex("by_lead_and_completed_at_and_due_date", (index) => {
        const scoped = index.eq("leadId", leadId);
        return completed ? scoped.gt("completedAt", null) : scoped.eq("completedAt", null);
      })
      .order(completed ? "desc" : "asc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: result.page.flatMap((followUp) => {
        if (!("dueDate" in followUp)) return [];
        const { _id, dueDate, completedAt, revision, legacy } = followUp;
        return [{
          id: _id, dueDate, completedAt, revision,
          ...(legacy?.description === undefined ? {} : { description: legacy.description }),
        }];
      }),
    };
  },
});

/** Normalize earlier follow-ups for the calendar-date index. Cancelled records remain archived. */
export const migrateLegacyLeadFollowUps = internalMutation({
  args: { cursor: v.union(v.string(), v.null()) },
  returns: v.object({ count: v.number(), isDone: v.boolean(), continueCursor: v.string() }),
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.query("leadFollowUps")
      .paginate({ cursor, numItems: 50 });
    let count = 0;
    for (const followUp of page) {
      if ("dueDate" in followUp || followUp.status === "cancelled") continue;
      const { dueAt, description, createdByCountryUserId, createdAt, updatedAt } = followUp;
      await ctx.db.replace("leadFollowUps", followUp._id, {
        leadId: followUp.leadId,
        dueDate: leadCalendarDate(dueAt),
        completedAt: followUp.status === "completed" ? followUp.completedAt ?? updatedAt : null,
        revision: 1,
        legacy: {
          dueAt, createdByCountryUserId, createdAt, updatedAt,
          ...(description === undefined ? {} : { description }),
        },
      });
      count += 1;
    }
    return { count, isDone, continueCursor };
  },
});

export const scheduleLeadFollowUp = mutation({
  args: { ...leadScope, dueDate: v.string() },
  returns: v.id("leadFollowUps"),
  handler: async (ctx, { provider, leadId, dueDate }) => {
    await requireProviderLead(ctx, provider, leadId);
    assertDueDate(dueDate);
    return await ctx.db.insert("leadFollowUps", {
      leadId,
      dueDate,
      completedAt: null,
      revision: 1,
    });
  },
});

export const rescheduleLeadFollowUp = mutation({
  args: { ...followUpScope, dueDate: v.string() },
  returns: v.null(),
  handler: async (ctx, { provider, leadId, followUpId, expectedRevision, dueDate }) => {
    await requireProviderLead(ctx, provider, leadId);
    const followUp = await requireLeadFollowUp(ctx, leadId, followUpId);
    if (followUp.completedAt !== null) {
      leadError("LEAD_FOLLOW_UP_COMPLETED", "This follow-up has already been completed.");
    }
    assertCurrentRevision(followUp.revision, expectedRevision);
    assertDueDate(dueDate);
    if (followUp.dueDate !== dueDate) {
      await ctx.db.patch("leadFollowUps", followUpId, { dueDate, revision: followUp.revision + 1 });
    }
    return null;
  },
});

export const completeLeadFollowUp = mutation({
  args: followUpScope,
  returns: v.null(),
  handler: async (ctx, { provider, leadId, followUpId, expectedRevision }) => {
    await requireProviderLead(ctx, provider, leadId);
    const followUp = await requireLeadFollowUp(ctx, leadId, followUpId);
    if (followUp.completedAt === null) {
      assertCurrentRevision(followUp.revision, expectedRevision);
      await ctx.db.patch("leadFollowUps", followUpId, {
        completedAt: Date.now(),
        revision: followUp.revision + 1,
      });
    }
    return null;
  },
});
