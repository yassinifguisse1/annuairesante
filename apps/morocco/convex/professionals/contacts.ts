import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  MAXIMUM_PROFESSIONAL_CONTACTS,
  assertProfessionalMutable,
  clearOtherPrimaryContacts,
  professionalError,
  requireProfessionalManageAccess,
  sanitizeContactValue,
} from "./helpers";
import { professionalContactTypeValidator } from "./validators";

export const addContactMethod = mutation({
  args: {
    professionalId: v.id("professionals"),
    type: professionalContactTypeValidator,
    value: v.string(),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.boolean(),
    sortOrder: v.optional(v.number()),
  },
  returns: v.id("professionalContactMethods"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const value = sanitizeContactValue(args.type, args.value);
    const current = await ctx.db
      .query("professionalContactMethods")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_CONTACTS + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_CONTACTS) {
      professionalError(
        "PROFESSIONAL_CONTACT_LIMIT",
        "This Professional has too many contact methods.",
      );
    }

    const contactId = await ctx.db.insert("professionalContactMethods", {
      professionalId: args.professionalId,
      type: args.type,
      value,
      isPrimary: args.isPrimary ?? false,
      isPublic: args.isPublic,
      status: "active",
      ...(args.sortOrder === undefined ? {} : { sortOrder: args.sortOrder }),
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryContacts(
        ctx,
        args.professionalId,
        args.type,
        contactId,
      );
    }
    return contactId;
  },
});

export const updateContactMethod = mutation({
  args: {
    contactMethodId: v.id("professionalContactMethods"),
    value: v.optional(v.string()),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const contact = await ctx.db.get(
      "professionalContactMethods",
      args.contactMethodId,
    );
    if (contact === null) {
      professionalError(
        "CONTACT_METHOD_NOT_FOUND",
        "Contact method was not found.",
      );
    }
    const { professional } = await requireProfessionalManageAccess(ctx, contact.professionalId);
    assertProfessionalMutable(professional);
    if (contact.status === "archived") {
      professionalError(
        "ARCHIVED_CONTACT_IMMUTABLE",
        "Archived contact methods cannot be updated.",
      );
    }

    const patch: {
      value?: string;
      isPrimary?: boolean;
      isPublic?: boolean;
      sortOrder?: number;
      updatedAt: number;
    } = { updatedAt: Date.now() };
    if (args.value !== undefined) {
      patch.value = sanitizeContactValue(contact.type, args.value);
    }
    if (args.isPrimary !== undefined) patch.isPrimary = args.isPrimary;
    if (args.isPublic !== undefined) patch.isPublic = args.isPublic;
    if (args.sortOrder !== undefined) patch.sortOrder = args.sortOrder;

    await ctx.db.patch("professionalContactMethods", contact._id, patch);
    if (args.isPrimary) {
      await clearOtherPrimaryContacts(
        ctx,
        contact.professionalId,
        contact.type,
        contact._id,
      );
    }
    return null;
  },
});

export const archiveContactMethod = mutation({
  args: { contactMethodId: v.id("professionalContactMethods") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const contact = await ctx.db.get(
      "professionalContactMethods",
      args.contactMethodId,
    );
    if (contact === null) {
      professionalError(
        "CONTACT_METHOD_NOT_FOUND",
        "Contact method was not found.",
      );
    }
    const { professional } = await requireProfessionalManageAccess(ctx, contact.professionalId);
    assertProfessionalMutable(professional);
    if (contact.status === "archived") return null;
    await ctx.db.patch("professionalContactMethods", contact._id, {
      status: "archived",
      isPrimary: false,
      isPublic: false,
      updatedAt: Date.now(),
    });
    return null;
  },
});
