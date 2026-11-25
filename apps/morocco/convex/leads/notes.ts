import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { mutation, query, type MutationCtx } from "../_generated/server";
import { assertLeadPageSize, leadError, requireProviderLead } from "./helpers";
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
  if (note.revision !== expectedRevision) {
    leadError("LEAD_NOTE_CHANGED", "This note has already been updated.");
  }
  return note;
}

function presentNote(note: Doc<"leadNotes">) {
  return {
    id: note._id,
    body: note.body,
    authorDisplayName: note.authorDisplayName,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    revision: note.revision,
  };
}

export const listLeadNotes = query({
  args: { ...leadScope, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(leadNoteDtoValidator),
  handler: async (ctx, { provider, leadId, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    await requireProviderLead(ctx, provider, leadId);
    const result = await ctx.db
      .query("leadNotes")
      .withIndex("by_lead_and_created_at", (index) => index.eq("leadId", leadId))
      .order("desc")
      .paginate(paginationOpts);
    return { ...result, page: result.page.map(presentNote) };
  },
});

export const addLeadNote = mutation({
  args: { ...leadScope, body: v.string() },
  returns: v.id("leadNotes"),
  handler: async (ctx, { provider, leadId, body }) => {
    const { countryUser } = await requireProviderLead(ctx, provider, leadId);
    const text = normalizeNoteBody(body);
    const now = Date.now();
    return await ctx.db.insert("leadNotes", {
      leadId,
      body: text,
      authorCountryUserId: countryUser._id,
      authorDisplayName: countryUser.displayName,
      createdAt: now,
      updatedAt: now,
      revision: 1,
    });
  },
});

export const updateLeadNote = mutation({
  args: { ...noteRevisionScope, body: v.string() },
  returns: v.null(),
  handler: async (ctx, { provider, leadId, noteId, expectedRevision, body }) => {
    await requireProviderLead(ctx, provider, leadId);
    const note = await requireCurrentNote(ctx, leadId, noteId, expectedRevision);
    const text = normalizeNoteBody(body);
    if (text !== note.body) {
      await ctx.db.patch("leadNotes", noteId, {
        body: text,
        updatedAt: Date.now(),
        revision: note.revision + 1,
      });
    }
    return null;
  },
});

export const removeLeadNote = mutation({
  args: noteRevisionScope,
  returns: v.null(),
  handler: async (ctx, { provider, leadId, noteId, expectedRevision }) => {
    await requireProviderLead(ctx, provider, leadId);
    await requireCurrentNote(ctx, leadId, noteId, expectedRevision);
    await ctx.db.delete("leadNotes", noteId);
    return null;
  },
});
