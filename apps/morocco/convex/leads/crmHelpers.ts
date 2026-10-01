import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { leadError } from "./helpers";
import {
  LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH,
  LEAD_FOLLOW_UP_MAX_FUTURE_MS,
  LEAD_NOTE_MAX_LENGTH,
  MAXIMUM_LEAD_CRM_PAGE_SIZE,
  type CrmActor,
  type LeadCrmItemActivityKind,
} from "./crmValidators";

type DatabaseCtx = QueryCtx | MutationCtx;

export function assertCrmPageSize(paginationOpts: { numItems: number }) {
  if (
    !Number.isSafeInteger(paginationOpts.numItems) ||
    paginationOpts.numItems < 1 ||
    paginationOpts.numItems > MAXIMUM_LEAD_CRM_PAGE_SIZE
  ) {
    leadError(
      "INVALID_CRM_PAGE_SIZE",
      `CRM pages must request between 1 and ${MAXIMUM_LEAD_CRM_PAGE_SIZE} items.`,
    );
  }
}

export function normalizeNoteContent(content: string): string {
  const normalized = content.trim();
  if (normalized.length < 1 || normalized.length > LEAD_NOTE_MAX_LENGTH) {
    leadError(
      "INVALID_NOTE",
      `A note must contain between 1 and ${LEAD_NOTE_MAX_LENGTH} characters.`,
    );
  }
  return normalized;
}

export function normalizeFollowUpDescription(
  description: string | undefined,
): string | undefined {
  if (description === undefined) return undefined;
  const normalized = description.trim();
  if (normalized.length === 0) return undefined;
  if (normalized.length > LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH) {
    leadError(
      "INVALID_FOLLOW_UP",
      `A follow-up description must not exceed ${LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH} characters.`,
    );
  }
  return normalized;
}

export function assertNewFollowUpDueAt(dueAt: number, now: number) {
  if (
    !Number.isSafeInteger(dueAt) ||
    dueAt <= now ||
    dueAt > now + LEAD_FOLLOW_UP_MAX_FUTURE_MS
  ) {
    leadError(
      "INVALID_FOLLOW_UP",
      "A follow-up must use a valid future date within five years.",
    );
  }
}

export function crmActor(
  actorCountryUserId: Id<"countryUsers">,
  currentCountryUserId: Id<"countryUsers">,
): CrmActor {
  return actorCountryUserId === currentCountryUserId
    ? "you"
    : "workspace_member";
}

export async function requireProfessionalNote(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  leadId: Id<"leads">,
  noteId: Id<"leadNotes">,
): Promise<Doc<"leadNotes">> {
  const note = await ctx.db.get("leadNotes", noteId);
  if (
    note === null ||
    note.targetType !== "professional" ||
    note.professionalId !== professionalId ||
    note.leadId !== leadId
  ) {
    leadError("NOTE_NOT_FOUND", "Note was not found.");
  }
  return note;
}

export async function requireCompanyNote(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  leadId: Id<"leads">,
  noteId: Id<"leadNotes">,
): Promise<Doc<"leadNotes">> {
  const note = await ctx.db.get("leadNotes", noteId);
  if (
    note === null ||
    note.targetType !== "company" ||
    note.companyId !== companyId ||
    note.leadId !== leadId
  ) {
    leadError("NOTE_NOT_FOUND", "Note was not found.");
  }
  return note;
}

export async function requireProfessionalFollowUp(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  leadId: Id<"leads">,
  followUpId: Id<"leadFollowUps">,
): Promise<Doc<"leadFollowUps">> {
  const followUp = await ctx.db.get("leadFollowUps", followUpId);
  if (
    followUp === null ||
    followUp.targetType !== "professional" ||
    followUp.professionalId !== professionalId ||
    followUp.leadId !== leadId
  ) {
    leadError("FOLLOW_UP_NOT_FOUND", "Follow-up was not found.");
  }
  return followUp;
}

export async function requireCompanyFollowUp(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  leadId: Id<"leads">,
  followUpId: Id<"leadFollowUps">,
): Promise<Doc<"leadFollowUps">> {
  const followUp = await ctx.db.get("leadFollowUps", followUpId);
  if (
    followUp === null ||
    followUp.targetType !== "company" ||
    followUp.companyId !== companyId ||
    followUp.leadId !== leadId
  ) {
    leadError("FOLLOW_UP_NOT_FOUND", "Follow-up was not found.");
  }
  return followUp;
}

export function assertCurrentVersion(
  actualUpdatedAt: number,
  expectedUpdatedAt: number,
) {
  if (actualUpdatedAt !== expectedUpdatedAt) {
    leadError(
      "CRM_STALE",
      "This CRM item was updated by someone else. Refreshing the latest version.",
    );
  }
}

export function assertScheduledFollowUp(followUp: Doc<"leadFollowUps">) {
  if (followUp.status !== "scheduled") {
    leadError(
      "FOLLOW_UP_IMMUTABLE",
      "Completed and cancelled follow-ups cannot be changed.",
    );
  }
}

export async function insertActivity(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  actorCountryUserId: Id<"countryUsers">,
  kind: LeadCrmItemActivityKind,
  createdAt: number,
  dueAt?: number,
) {
  const shared = {
    leadId: lead._id,
    kind,
    actorCountryUserId,
    ...(dueAt === undefined ? {} : { dueAt }),
    createdAt,
  } as const;
  if (lead.targetType === "professional") {
    await ctx.db.insert("leadActivityEvents", {
      targetType: "professional",
      professionalId: lead.professionalId,
      ...shared,
    });
  } else {
    await ctx.db.insert("leadActivityEvents", {
      targetType: "company",
      companyId: lead.companyId,
      ...shared,
    });
  }
}
