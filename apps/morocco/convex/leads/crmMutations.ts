import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { mutation } from "../adminAnalytics/functions";
import {
  requireCompanyLeadAccess,
  requireProfessionalLead,
  requireProfessionalLeadAccess,
} from "./helpers";
import {
  assertCurrentVersion,
  assertNewFollowUpDueAt,
  assertScheduledFollowUp,
  insertActivity,
  normalizeFollowUpDescription,
  normalizeNoteContent,
  requireCompanyFollowUp,
  requireCompanyNote,
  requireProfessionalFollowUp,
  requireProfessionalNote,
} from "./crmHelpers";
import { crmMutationResultValidator } from "./crmValidators";

async function createNote(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  actorCountryUserId: Id<"countryUsers">,
  contentValue: string,
) {
  const content = normalizeNoteContent(contentValue);
  const now = Date.now();
  const shared = {
    leadId: lead._id,
    content,
    createdByCountryUserId: actorCountryUserId,
    createdAt: now,
    updatedAt: now,
  } as const;
  if (lead.targetType === "professional") {
    await ctx.db.insert("leadNotes", {
      targetType: "professional",
      professionalId: lead.professionalId,
      ...shared,
    });
  } else {
    await ctx.db.insert("leadNotes", {
      targetType: "company",
      companyId: lead.companyId,
      ...shared,
    });
  }
  await insertActivity(ctx, lead, actorCountryUserId, "note_created", now);
  return { outcome: "created" as const };
}

async function updateNote(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  note: Doc<"leadNotes">,
  actorCountryUserId: Id<"countryUsers">,
  contentValue: string,
  expectedUpdatedAt: number,
) {
  const content = normalizeNoteContent(contentValue);
  assertCurrentVersion(note.updatedAt, expectedUpdatedAt);
  if (note.content === content) return { outcome: "unchanged" as const };
  const now = Date.now();
  await ctx.db.patch("leadNotes", note._id, { content, updatedAt: now });
  await insertActivity(ctx, lead, actorCountryUserId, "note_updated", now);
  return { outcome: "updated" as const };
}

async function deleteNote(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  note: Doc<"leadNotes">,
  actorCountryUserId: Id<"countryUsers">,
  expectedUpdatedAt: number,
) {
  assertCurrentVersion(note.updatedAt, expectedUpdatedAt);
  const now = Date.now();
  await ctx.db.delete("leadNotes", note._id);
  await insertActivity(ctx, lead, actorCountryUserId, "note_deleted", now);
  return { outcome: "deleted" as const };
}

async function createFollowUp(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  actorCountryUserId: Id<"countryUsers">,
  dueAt: number,
  descriptionValue: string | undefined,
) {
  const now = Date.now();
  assertNewFollowUpDueAt(dueAt, now);
  const description = normalizeFollowUpDescription(descriptionValue);
  const shared = {
    leadId: lead._id,
    dueAt,
    ...(description === undefined ? {} : { description }),
    status: "scheduled" as const,
    createdByCountryUserId: actorCountryUserId,
    createdAt: now,
    updatedAt: now,
  };
  if (lead.targetType === "professional") {
    await ctx.db.insert("leadFollowUps", {
      targetType: "professional",
      professionalId: lead.professionalId,
      ...shared,
    });
  } else {
    await ctx.db.insert("leadFollowUps", {
      targetType: "company",
      companyId: lead.companyId,
      ...shared,
    });
  }
  await insertActivity(
    ctx,
    lead,
    actorCountryUserId,
    "follow_up_scheduled",
    now,
    dueAt,
  );
  return { outcome: "created" as const };
}

async function updateFollowUp(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  followUp: Doc<"leadFollowUps">,
  actorCountryUserId: Id<"countryUsers">,
  dueAt: number,
  descriptionValue: string | undefined,
  expectedUpdatedAt: number,
) {
  assertCurrentVersion(followUp.updatedAt, expectedUpdatedAt);
  assertScheduledFollowUp(followUp);
  const now = Date.now();
  assertNewFollowUpDueAt(dueAt, now);
  const description = normalizeFollowUpDescription(descriptionValue);
  if (followUp.dueAt === dueAt && followUp.description === description) {
    return { outcome: "unchanged" as const };
  }
  await ctx.db.patch("leadFollowUps", followUp._id, {
    dueAt,
    description,
    updatedAt: now,
  });
  await insertActivity(
    ctx,
    lead,
    actorCountryUserId,
    "follow_up_rescheduled",
    now,
    dueAt,
  );
  return { outcome: "updated" as const };
}

async function finishFollowUp(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  followUp: Doc<"leadFollowUps">,
  actorCountryUserId: Id<"countryUsers">,
  expectedUpdatedAt: number,
  outcome: "completed" | "cancelled",
) {
  assertCurrentVersion(followUp.updatedAt, expectedUpdatedAt);
  assertScheduledFollowUp(followUp);
  const now = Date.now();
  await ctx.db.patch("leadFollowUps", followUp._id, {
    status: outcome,
    updatedAt: now,
    ...(outcome === "completed"
      ? { completedAt: now }
      : { cancelledAt: now }),
  });
  await insertActivity(
    ctx,
    lead,
    actorCountryUserId,
    outcome === "completed"
      ? "follow_up_completed"
      : "follow_up_cancelled",
    now,
    followUp.dueAt,
  );
  return { outcome: "updated" as const };
}

const professionalLeadArgs = {
  professionalId: v.id("professionals"),
  leadId: v.id("leads"),
};
const companyLeadArgs = {
  companyId: v.id("companies"),
  leadId: v.id("leads"),
};

export const createProfessionalLeadNote = mutation({
  args: { ...professionalLeadArgs, content: v.string() },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    return await createNote(ctx, lead, countryUser._id, args.content);
  },
});

export const createCompanyLeadNote = mutation({
  args: { ...companyLeadArgs, content: v.string() },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    return await createNote(ctx, lead, countryUser._id, args.content);
  },
});

export const updateProfessionalLeadNote = mutation({
  args: {
    ...professionalLeadArgs,
    noteId: v.id("leadNotes"),
    content: v.string(),
    expectedUpdatedAt: v.number(),
  },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const note = await requireProfessionalNote(ctx, args.professionalId, args.leadId, args.noteId);
    return await updateNote(ctx, lead, note, countryUser._id, args.content, args.expectedUpdatedAt);
  },
});

export const updateCompanyLeadNote = mutation({
  args: {
    ...companyLeadArgs,
    noteId: v.id("leadNotes"),
    content: v.string(),
    expectedUpdatedAt: v.number(),
  },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const note = await requireCompanyNote(ctx, args.companyId, args.leadId, args.noteId);
    return await updateNote(ctx, lead, note, countryUser._id, args.content, args.expectedUpdatedAt);
  },
});

export const deleteProfessionalLeadNote = mutation({
  args: {
    ...professionalLeadArgs,
    noteId: v.id("leadNotes"),
    expectedUpdatedAt: v.number(),
  },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const note = await requireProfessionalNote(ctx, args.professionalId, args.leadId, args.noteId);
    return await deleteNote(ctx, lead, note, countryUser._id, args.expectedUpdatedAt);
  },
});

export const deleteCompanyLeadNote = mutation({
  args: {
    ...companyLeadArgs,
    noteId: v.id("leadNotes"),
    expectedUpdatedAt: v.number(),
  },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const note = await requireCompanyNote(ctx, args.companyId, args.leadId, args.noteId);
    return await deleteNote(ctx, lead, note, countryUser._id, args.expectedUpdatedAt);
  },
});

export const createProfessionalLeadFollowUp = mutation({
  args: { ...professionalLeadArgs, dueAt: v.number(), description: v.optional(v.string()) },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    return await createFollowUp(ctx, lead, countryUser._id, args.dueAt, args.description);
  },
});

export const createCompanyLeadFollowUp = mutation({
  args: { ...companyLeadArgs, dueAt: v.number(), description: v.optional(v.string()) },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    return await createFollowUp(ctx, lead, countryUser._id, args.dueAt, args.description);
  },
});

export const updateProfessionalLeadFollowUp = mutation({
  args: {
    ...professionalLeadArgs,
    followUpId: v.id("leadFollowUps"),
    dueAt: v.number(),
    description: v.optional(v.string()),
    expectedUpdatedAt: v.number(),
  },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const followUp = await requireProfessionalFollowUp(ctx, args.professionalId, args.leadId, args.followUpId);
    return await updateFollowUp(ctx, lead, followUp, countryUser._id, args.dueAt, args.description, args.expectedUpdatedAt);
  },
});

export const updateCompanyLeadFollowUp = mutation({
  args: {
    ...companyLeadArgs,
    followUpId: v.id("leadFollowUps"),
    dueAt: v.number(),
    description: v.optional(v.string()),
    expectedUpdatedAt: v.number(),
  },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const followUp = await requireCompanyFollowUp(ctx, args.companyId, args.leadId, args.followUpId);
    return await updateFollowUp(ctx, lead, followUp, countryUser._id, args.dueAt, args.description, args.expectedUpdatedAt);
  },
});

export const completeProfessionalLeadFollowUp = mutation({
  args: { ...professionalLeadArgs, followUpId: v.id("leadFollowUps"), expectedUpdatedAt: v.number() },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const followUp = await requireProfessionalFollowUp(ctx, args.professionalId, args.leadId, args.followUpId);
    return await finishFollowUp(ctx, lead, followUp, countryUser._id, args.expectedUpdatedAt, "completed");
  },
});

export const completeCompanyLeadFollowUp = mutation({
  args: { ...companyLeadArgs, followUpId: v.id("leadFollowUps"), expectedUpdatedAt: v.number() },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const followUp = await requireCompanyFollowUp(ctx, args.companyId, args.leadId, args.followUpId);
    return await finishFollowUp(ctx, lead, followUp, countryUser._id, args.expectedUpdatedAt, "completed");
  },
});

export const cancelProfessionalLeadFollowUp = mutation({
  args: { ...professionalLeadArgs, followUpId: v.id("leadFollowUps"), expectedUpdatedAt: v.number() },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const lead = await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const followUp = await requireProfessionalFollowUp(ctx, args.professionalId, args.leadId, args.followUpId);
    return await finishFollowUp(ctx, lead, followUp, countryUser._id, args.expectedUpdatedAt, "cancelled");
  },
});

export const cancelCompanyLeadFollowUp = mutation({
  args: { ...companyLeadArgs, followUpId: v.id("leadFollowUps"), expectedUpdatedAt: v.number() },
  returns: crmMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser, lead } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const followUp = await requireCompanyFollowUp(ctx, args.companyId, args.leadId, args.followUpId);
    return await finishFollowUp(ctx, lead, followUp, countryUser._id, args.expectedUpdatedAt, "cancelled");
  },
});
