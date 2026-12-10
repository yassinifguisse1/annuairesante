import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { appendLeadActivity } from "./activity";
import { assertLeadPageSize, leadError, requireProviderLead, requireProviderLeadWithRole } from "./helpers";
import { LEAD_NOTE_MAX_LENGTH, leadNoteDtoValidator, leadProviderValidator } from "./validators";

const leadScope = {
  provider: leadProviderValidator,
  leadId: v.id("leads"),
};

const noteRevisionScope = {
  ...leadScope,
  noteId: v.id("leadNotes"),
  expectedRevision: v.number(),
};

function noteForbidden(): never {
  leadError("LEAD_NOTE_FORBIDDEN", "You can only change your own notes.");
}

function normalizeNoteBody(body: string) {
  const text = body.replaceAll("\r\n", "\n").replaceAll("\r", "\n").trim();
  if (text.length === 0 || text.length > LEAD_NOTE_MAX_LENGTH) {
    leadError("INVALID_LEAD_NOTE", "Enter a note within the character limit.");
  }
  return text;
}

async function requireCurrentNote(
  ctx: MutationCtx,
  leadId: Id<"leads">,
  noteId: Id<"leadNotes">,
  expectedRevision: number,
) {
  const note = await ctx.db.get("leadNotes", noteId);
  if (note === null || note.leadId !== leadId) {
    leadError("LEAD_NOTE_NOT_FOUND", "This note is unavailable.");
  }
  if (("revision" in note ? note.revision : 1) !== expectedRevision) {
    leadError("LEAD_NOTE_CHANGED", "This note has already been updated.");
  }
  return note;
}

async function normalizeStoredNote(ctx: QueryCtx, note: Doc<"leadNotes">) {
  if ("revision" in note) return {
    leadId: note.leadId,
    body: note.body,
    authorCountryUserId: note.authorCountryUserId,
    authorDisplayName: note.authorDisplayName,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    revision: note.revision,
  };
  return {
    leadId: note.leadId,
    body: note.content,
    authorCountryUserId: note.createdByCountryUserId,
    authorDisplayName: (await ctx.db.get("countryUsers", note.createdByCountryUserId))?.displayName ?? null,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    revision: 1,
  };
}

export const listLeadNotes = query({
  args: { ...leadScope, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(leadNoteDtoValidator),
  handler: async (ctx, { provider, leadId, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    const { countryUser, isManager } = await requireProviderLeadWithRole(ctx, provider, leadId);
    const result = await ctx.db
      .query("leadNotes")
      .withIndex("by_lead_and_created_at", (index) => index.eq("leadId", leadId))
      .order("desc")
      .paginate(paginationOpts);
    const page = await Promise.all(result.page.map(async (note) => {
      const { body, authorCountryUserId, authorDisplayName, createdAt, updatedAt, revision } = await normalizeStoredNote(ctx, note);
      const own = authorCountryUserId === countryUser._id;
      return {
        id: note._id, body, authorDisplayName, createdAt, updatedAt, revision,
        canEdit: own,
        canDelete: own || isManager,
      };
    }));
    return { ...result, page };
  },
});

export const addLeadNote = mutation({
  args: { ...leadScope, body: v.string() },
  returns: v.id("leadNotes"),
  handler: async (ctx, { provider, leadId, body }) => {
    const { countryUser } = await requireProviderLead(ctx, provider, leadId);
    const text = normalizeNoteBody(body);
    const now = Date.now();
    const noteId = await ctx.db.insert("leadNotes", {
      leadId,
      body: text,
      authorCountryUserId: countryUser._id,
      authorDisplayName: countryUser.displayName,
      createdAt: now,
      updatedAt: now,
      revision: 1,
    });
    await appendLeadActivity(ctx, leadId, countryUser, "note_created", now);
    return noteId;
  },
});

export const updateLeadNote = mutation({
  args: { ...noteRevisionScope, body: v.string() },
  returns: v.null(),
  handler: async (ctx, { provider, leadId, noteId, expectedRevision, body }) => {
    const { countryUser } = await requireProviderLead(ctx, provider, leadId);
    const stored = await requireCurrentNote(ctx, leadId, noteId, expectedRevision);
    const note = await normalizeStoredNote(ctx, stored);
    // Only the author edits a note, so its author name stays true (S11).
    if (note.authorCountryUserId !== countryUser._id) noteForbidden();
    const text = normalizeNoteBody(body);
    if (text !== note.body) {
      const now = Date.now();
      await ctx.db.replace("leadNotes", noteId, {
        ...note,
        body: text,
        updatedAt: now,
        revision: note.revision + 1,
      });
      await appendLeadActivity(ctx, leadId, countryUser, "note_updated", now);
    }
    return null;
  },
});

export const removeLeadNote = mutation({
  args: noteRevisionScope,
  returns: v.null(),
  handler: async (ctx, { provider, leadId, noteId, expectedRevision }) => {
    const { countryUser, isManager } = await requireProviderLeadWithRole(ctx, provider, leadId);
    const stored = await requireCurrentNote(ctx, leadId, noteId, expectedRevision);
    // Authors delete their own notes; owners and managers may delete any note.
    const authorCountryUserId = "revision" in stored ? stored.authorCountryUserId : stored.createdByCountryUserId;
    if (authorCountryUserId !== countryUser._id && !isManager) noteForbidden();
    await ctx.db.delete("leadNotes", noteId);
    await appendLeadActivity(ctx, leadId, countryUser, "note_deleted", Date.now());
    return null;
  },
});
