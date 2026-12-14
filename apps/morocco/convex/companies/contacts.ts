import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  MAXIMUM_BRANCH_CONTACTS,
  MAXIMUM_COMPANY_CONTACTS,
  assertCompanyMutable,
  clearOtherPrimaryBranchContacts,
  clearOtherPrimaryCompanyContacts,
  companyError,
  requireCompanyBranchForCompany,
  requireCompanyManageAccess,
  sanitizeCompanyContactValue,
  sanitizeCompanySortOrder,
} from "./helpers";
import { companyContactTypeValidator } from "./validators";

export const addCompanyContactMethod = mutation({
  args: {
    companyId: v.id("companies"),
    type: companyContactTypeValidator,
    value: v.string(),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.boolean(),
    sortOrder: v.optional(v.number()),
  },
  returns: v.id("companyContactMethods"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const contacts = await ctx.db
      .query("companyContactMethods")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_CONTACTS + 1);
    if (contacts.length >= MAXIMUM_COMPANY_CONTACTS) {
      companyError(
        "COMPANY_CONTACT_LIMIT",
        "This Company has too many Contact Methods.",
      );
    }
    const contactId = await ctx.db.insert("companyContactMethods", {
      companyId: args.companyId,
      type: args.type,
      value: sanitizeCompanyContactValue(args.type, args.value),
      isPrimary: args.isPrimary ?? false,
      isPublic: args.isPublic,
      status: "active",
      ...(args.sortOrder === undefined
        ? {}
        : { sortOrder: sanitizeCompanySortOrder(args.sortOrder) }),
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryCompanyContacts(
        ctx,
        args.companyId,
        args.type,
        contactId,
      );
    }
    return contactId;
  },
});

export const updateCompanyContactMethod = mutation({
  args: {
    companyId: v.id("companies"),
    contactMethodId: v.id("companyContactMethods"),
    value: v.optional(v.string()),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const contact = await ctx.db.get(
      "companyContactMethods",
      args.contactMethodId,
    );
    if (contact === null || contact.companyId !== args.companyId) {
      companyError(
        "COMPANY_CONTACT_SCOPE_MISMATCH",
        "Contact Method does not belong to the authorized Company.",
      );
    }
    if (contact.status === "archived") {
      companyError(
        "ARCHIVED_COMPANY_CONTACT_IMMUTABLE",
        "Archived Contact Methods cannot be updated.",
      );
    }
    await ctx.db.patch("companyContactMethods", contact._id, {
      ...(args.value === undefined
        ? {}
        : { value: sanitizeCompanyContactValue(contact.type, args.value) }),
      ...(args.isPrimary === undefined ? {} : { isPrimary: args.isPrimary }),
      ...(args.isPublic === undefined ? {} : { isPublic: args.isPublic }),
      ...(args.sortOrder === undefined
        ? {}
        : { sortOrder: sanitizeCompanySortOrder(args.sortOrder) }),
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryCompanyContacts(
        ctx,
        args.companyId,
        contact.type,
        contact._id,
      );
    }
    return null;
  },
});

export const archiveCompanyContactMethod = mutation({
  args: {
    companyId: v.id("companies"),
    contactMethodId: v.id("companyContactMethods"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const contact = await ctx.db.get(
      "companyContactMethods",
      args.contactMethodId,
    );
    if (contact === null || contact.companyId !== args.companyId) {
      companyError(
        "COMPANY_CONTACT_SCOPE_MISMATCH",
        "Contact Method does not belong to the authorized Company.",
      );
    }
    if (contact.status === "archived") return null;
    await ctx.db.patch("companyContactMethods", contact._id, {
      status: "archived",
      isPrimary: false,
      isPublic: false,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const addBranchContactMethod = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
    type: companyContactTypeValidator,
    value: v.string(),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.boolean(),
    sortOrder: v.optional(v.number()),
  },
  returns: v.id("branchContactMethods"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const branch = await requireCompanyBranchForCompany(
      ctx,
      args.companyId,
      args.branchId,
    );
    if (branch.status === "archived") {
      companyError(
        "ARCHIVED_COMPANY_BRANCH_IMMUTABLE",
        "Archived Branches cannot receive Contact Methods.",
      );
    }
    const contacts = await ctx.db
      .query("branchContactMethods")
      .withIndex("by_branch", (index) => index.eq("branchId", args.branchId))
      .take(MAXIMUM_BRANCH_CONTACTS + 1);
    if (contacts.length >= MAXIMUM_BRANCH_CONTACTS) {
      companyError(
        "BRANCH_CONTACT_LIMIT",
        "This Branch has too many Contact Methods.",
      );
    }
    const contactId = await ctx.db.insert("branchContactMethods", {
      branchId: args.branchId,
      type: args.type,
      value: sanitizeCompanyContactValue(args.type, args.value),
      isPrimary: args.isPrimary ?? false,
      isPublic: args.isPublic,
      status: "active",
      ...(args.sortOrder === undefined
        ? {}
        : { sortOrder: sanitizeCompanySortOrder(args.sortOrder) }),
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryBranchContacts(
        ctx,
        args.branchId,
        args.type,
        contactId,
      );
    }
    return contactId;
  },
});

export const updateBranchContactMethod = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
    contactMethodId: v.id("branchContactMethods"),
    value: v.optional(v.string()),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.optional(v.boolean()),
    sortOrder: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const branch = await requireCompanyBranchForCompany(
      ctx,
      args.companyId,
      args.branchId,
    );
    if (branch.status === "archived") {
      companyError(
        "ARCHIVED_COMPANY_BRANCH_IMMUTABLE",
        "Archived Branch Contact Methods cannot be updated.",
      );
    }
    const contact = await ctx.db.get(
      "branchContactMethods",
      args.contactMethodId,
    );
    if (contact === null || contact.branchId !== args.branchId) {
      companyError(
        "BRANCH_CONTACT_SCOPE_MISMATCH",
        "Contact Method does not belong to the authorized Branch.",
      );
    }
    if (contact.status === "archived") {
      companyError(
        "ARCHIVED_BRANCH_CONTACT_IMMUTABLE",
        "Archived Branch Contact Methods cannot be updated.",
      );
    }
    await ctx.db.patch("branchContactMethods", contact._id, {
      ...(args.value === undefined
        ? {}
        : { value: sanitizeCompanyContactValue(contact.type, args.value) }),
      ...(args.isPrimary === undefined ? {} : { isPrimary: args.isPrimary }),
      ...(args.isPublic === undefined ? {} : { isPublic: args.isPublic }),
      ...(args.sortOrder === undefined
        ? {}
        : { sortOrder: sanitizeCompanySortOrder(args.sortOrder) }),
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryBranchContacts(
        ctx,
        args.branchId,
        contact.type,
        contact._id,
      );
    }
    return null;
  },
});

export const archiveBranchContactMethod = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
    contactMethodId: v.id("branchContactMethods"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    await requireCompanyBranchForCompany(ctx, args.companyId, args.branchId);
    const contact = await ctx.db.get(
      "branchContactMethods",
      args.contactMethodId,
    );
    if (contact === null || contact.branchId !== args.branchId) {
      companyError(
        "BRANCH_CONTACT_SCOPE_MISMATCH",
        "Contact Method does not belong to the authorized Branch.",
      );
    }
    if (contact.status === "archived") return null;
    await ctx.db.patch("branchContactMethods", contact._id, {
      status: "archived",
      isPrimary: false,
      isPublic: false,
      updatedAt: Date.now(),
    });
    return null;
  },
});
