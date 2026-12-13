import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  MAXIMUM_CUSTOM_SERVICES,
  MAX_CUSTOM_SERVICE_LENGTH,
  MIN_CUSTOM_LABEL_LENGTH,
  customLabelKey,
  normalizeCustomLabel,
} from "../professionals/customAttributes";
import { withPrimaryCompanyCategoryGuard } from "../verification/identityEdit";
import {
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_SERVICES,
  assertCompanyMutable,
  clearOtherPrimaryCompanyCategories,
  companyError,
  requireActiveCompanyCategory,
  requireActiveCompanyService,
  requireCompanyManageAccess,
} from "./helpers";

export const assignCompanyCategory = mutation({
  args: {
    companyId: v.id("companies"),
    companyCategoryId: v.id("companyCategories"),
    isPrimary: v.optional(v.boolean()),
  },
  returns: v.id("companyCategoryLinks"),
  handler: async (ctx, args) => {
    const { company, countryUser } = await requireCompanyManageAccess(ctx, args.companyId);
    return await withPrimaryCompanyCategoryGuard(ctx, args.companyId, countryUser._id, async () => {
      assertCompanyMutable(company);
      await requireActiveCompanyCategory(ctx, args.companyCategoryId);
      const existing = await ctx.db
        .query("companyCategoryLinks")
        .withIndex("by_company_and_category", (index) =>
          index
            .eq("companyId", args.companyId)
            .eq("companyCategoryId", args.companyCategoryId),
        )
        .unique();
      const now = Date.now();
      if (existing !== null) {
        if (existing.status === "active") {
          companyError(
            "DUPLICATE_COMPANY_CATEGORY",
            "This Company Category is already assigned.",
          );
        }
        const nextIsPrimary = args.isPrimary ?? existing.isPrimary;
        await ctx.db.patch("companyCategoryLinks", existing._id, {
          status: "active",
          isPrimary: nextIsPrimary,
          updatedAt: now,
        });
        if (nextIsPrimary) {
          await clearOtherPrimaryCompanyCategories(
            ctx,
            args.companyId,
            existing._id,
          );
        }
        return existing._id;
      }

      const current = await ctx.db
        .query("companyCategoryLinks")
        .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
        .take(MAXIMUM_COMPANY_CATEGORIES + 1);
      if (current.length >= MAXIMUM_COMPANY_CATEGORIES) {
        companyError(
          "COMPANY_CATEGORY_LIMIT",
          "This Company has too many Category assignments.",
        );
      }
      const relationshipId = await ctx.db.insert("companyCategoryLinks", {
        companyId: args.companyId,
        companyCategoryId: args.companyCategoryId,
        isPrimary: args.isPrimary ?? false,
        status: "active",
        updatedAt: now,
      });
      if (args.isPrimary) {
        await clearOtherPrimaryCompanyCategories(
          ctx,
          args.companyId,
          relationshipId,
        );
      }
      return relationshipId;
    });
  },
});

export const updateCompanyCategoryAssignment = mutation({
  args: {
    companyId: v.id("companies"),
    assignmentId: v.id("companyCategoryLinks"),
    expectedUpdatedAt: v.number(),
    companyCategoryId: v.id("companyCategories"),
    isPrimary: v.boolean(),
  },
  returns: v.id("companyCategoryLinks"),
  handler: async (ctx, args) => {
    const { company, countryUser } = await requireCompanyManageAccess(ctx, args.companyId);
    return await withPrimaryCompanyCategoryGuard(ctx, args.companyId, countryUser._id, async () => {
      assertCompanyMutable(company);
      const assignment = await ctx.db.get(
        "companyCategoryLinks",
        args.assignmentId,
      );
      if (
        assignment?.companyId !== args.companyId ||
        assignment.status !== "active" ||
        assignment.updatedAt !== args.expectedUpdatedAt
      ) {
        companyError(
          "SETTINGS_ENTRY_CHANGED",
          "This Category assignment has changed.",
        );
      }

      await requireActiveCompanyCategory(ctx, args.companyCategoryId);
      if (
        assignment.companyCategoryId === args.companyCategoryId &&
        assignment.isPrimary === args.isPrimary
      )
        return assignment._id;
      const target = await ctx.db
        .query("companyCategoryLinks")
        .withIndex("by_company_and_category", (q) =>
          q
            .eq("companyId", args.companyId)
            .eq("companyCategoryId", args.companyCategoryId),
        )
        .unique();
      if (target?.status === "active" && target._id !== assignment._id) {
        companyError(
          "DUPLICATE_COMPANY_CATEGORY",
          "This Company Category is already assigned.",
        );
      }

      const updatedAt = Math.max(
        Date.now(),
        assignment.updatedAt + 1,
        (target?.updatedAt ?? 0) + 1,
      );
      const nextId = target?._id ?? assignment._id;
      if (nextId !== assignment._id) {
        await ctx.db.patch("companyCategoryLinks", assignment._id, {
          status: "archived",
          isPrimary: false,
          updatedAt,
        });
      }
      await ctx.db.patch("companyCategoryLinks", nextId, {
        companyCategoryId: args.companyCategoryId,
        status: "active",
        isPrimary: args.isPrimary,
        updatedAt,
      });
      if (args.isPrimary) {
        await clearOtherPrimaryCompanyCategories(ctx, args.companyId, nextId);
      }
      return nextId;
    });
  },
});

export const removeCompanyCategory = mutation({
  args: {
    companyId: v.id("companies"),
    companyCategoryId: v.id("companyCategories"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company, countryUser } = await requireCompanyManageAccess(ctx, args.companyId);
    return await withPrimaryCompanyCategoryGuard(ctx, args.companyId, countryUser._id, async () => {
      assertCompanyMutable(company);
      const existing = await ctx.db
        .query("companyCategoryLinks")
        .withIndex("by_company_and_category", (index) =>
          index
            .eq("companyId", args.companyId)
            .eq("companyCategoryId", args.companyCategoryId),
        )
        .unique();
      if (existing === null || existing.status === "archived") return null;
      await ctx.db.patch("companyCategoryLinks", existing._id, {
        status: "archived",
        isPrimary: false,
        updatedAt: Date.now(),
      });
      return null;
    });
  },
});

export const assignCompanyService = mutation({
  args: {
    companyId: v.id("companies"),
    serviceId: v.id("services"),
  },
  returns: v.id("companyServices"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    await requireActiveCompanyService(ctx, args.serviceId);
    const existing = await ctx.db
      .query("companyServices")
      .withIndex("by_company_and_service", (index) =>
        index.eq("companyId", args.companyId).eq("serviceId", args.serviceId),
      )
      .unique();
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active") {
        companyError(
          "DUPLICATE_COMPANY_SERVICE",
          "This Service is already assigned to the Company.",
        );
      }
      await ctx.db.patch("companyServices", existing._id, {
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    const current = await ctx.db
      .query("companyServices")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_SERVICES + 1);
    if (current.length >= MAXIMUM_COMPANY_SERVICES) {
      companyError(
        "COMPANY_SERVICE_LIMIT",
        "This Company has too many Service assignments.",
      );
    }
    return await ctx.db.insert("companyServices", {
      companyId: args.companyId,
      serviceId: args.serviceId,
      status: "active",
      updatedAt: now,
    });
  },
});

export const updateCompanyServiceAssignment = mutation({
  args: {
    companyId: v.id("companies"),
    assignmentId: v.id("companyServices"),
    expectedServiceId: v.id("services"),
    serviceId: v.id("services"),
  },
  returns: v.id("companyServices"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const assignment = await ctx.db.get("companyServices", args.assignmentId);
    if (
      assignment?.companyId !== args.companyId ||
      assignment.status !== "active" ||
      assignment.serviceId !== args.expectedServiceId
    ) {
      companyError(
        "SETTINGS_ENTRY_CHANGED",
        "This Service assignment has changed.",
      );
    }
    if (assignment.serviceId === args.serviceId) return assignment._id;

    await requireActiveCompanyService(ctx, args.serviceId);
    const target = await ctx.db
      .query("companyServices")
      .withIndex("by_company_and_service", (q) =>
        q.eq("companyId", args.companyId).eq("serviceId", args.serviceId),
      )
      .unique();
    if (target?.status === "active") {
      companyError(
        "DUPLICATE_COMPANY_SERVICE",
        "This Service is already assigned to the Company.",
      );
    }

    const updatedAt = Date.now();
    if (target) {
      await ctx.db.patch("companyServices", target._id, {
        status: "active",
        updatedAt,
      });
      await ctx.db.patch("companyServices", assignment._id, {
        status: "archived",
        updatedAt,
      });
    } else {
      await ctx.db.patch("companyServices", assignment._id, {
        serviceId: args.serviceId,
        updatedAt,
      });
    }
    return target?._id ?? assignment._id;
  },
});

export const removeCompanyService = mutation({
  args: {
    companyId: v.id("companies"),
    serviceId: v.id("services"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const existing = await ctx.db
      .query("companyServices")
      .withIndex("by_company_and_service", (index) =>
        index.eq("companyId", args.companyId).eq("serviceId", args.serviceId),
      )
      .unique();
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("companyServices", existing._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

/** Adds a service the catalogue lacks, under the same rules as on a Professional profile. */
export const addCustomCompanyService = mutation({
  args: { companyId: v.id("companies"), label: v.string() },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const label = normalizeCustomLabel(args.label);
    if (label.length < MIN_CUSTOM_LABEL_LENGTH || label.length > MAX_CUSTOM_SERVICE_LENGTH) {
      companyError(
        "INVALID_CUSTOM_SERVICE",
        `Custom service must contain between ${MIN_CUSTOM_LABEL_LENGTH} and ${MAX_CUSTOM_SERVICE_LENGTH} characters.`,
      );
    }
    const existing = company.customServices ?? [];
    const key = customLabelKey(label);
    if (existing.some((item) => customLabelKey(item) === key)) {
      companyError("DUPLICATE_CUSTOM_SERVICE", "This custom service is already on the Company profile.");
    }
    if (existing.length >= MAXIMUM_CUSTOM_SERVICES) {
      companyError("CUSTOM_SERVICE_LIMIT", "This Company has reached the maximum number of custom services.");
    }
    const customServices = [...existing, label];
    await ctx.db.patch("companies", company._id, { customServices, updatedAt: Date.now() });
    return customServices;
  },
});

export const removeCustomCompanyService = mutation({
  args: { companyId: v.id("companies"), label: v.string() },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const existing = company.customServices ?? [];
    const key = customLabelKey(args.label);
    const next = existing.filter((item) => customLabelKey(item) !== key);
    if (next.length !== existing.length) {
      await ctx.db.patch("companies", company._id, {
        customServices: next.length > 0 ? next : undefined,
        updatedAt: Date.now(),
      });
    }
    return next;
  },
});
