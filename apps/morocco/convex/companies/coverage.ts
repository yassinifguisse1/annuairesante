import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  MAXIMUM_COMPANY_SERVICE_AREAS,
  assertCompanyMutable,
  companyError,
  findCompanyServiceArea,
  requireCompanyManageAccess,
  validateCompanyServiceAreaHierarchy,
} from "./helpers";
import { companyServiceAreaScopeLevelValidator } from "./validators";

const serviceAreaArgs = {
  scopeLevel: companyServiceAreaScopeLevelValidator,
  regionId: v.id("regions"),
  provincePrefectureId: v.optional(v.id("provincesPrefectures")),
  cityId: v.optional(v.id("cities")),
  neighborhoodId: v.optional(v.id("neighborhoods")),
};

export const addCompanyServiceArea = mutation({
  args: {
    companyId: v.id("companies"),
    ...serviceAreaArgs,
  },
  returns: v.id("companyServiceAreas"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    await validateCompanyServiceAreaHierarchy(ctx, args);
    const duplicate = await findCompanyServiceArea(ctx, args.companyId, args);
    const now = Date.now();
    if (duplicate !== null) {
      if (duplicate.status === "active") {
        companyError(
          "DUPLICATE_COMPANY_SERVICE_AREA",
          "This Service Area is already assigned to the Company.",
        );
      }
      await ctx.db.patch("companyServiceAreas", duplicate._id, {
        status: "active",
        updatedAt: now,
      });
      return duplicate._id;
    }

    const current = await ctx.db
      .query("companyServiceAreas")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_SERVICE_AREAS + 1);
    if (current.length >= MAXIMUM_COMPANY_SERVICE_AREAS) {
      companyError(
        "COMPANY_SERVICE_AREA_LIMIT",
        "This Company has too many Service Areas.",
      );
    }
    return await ctx.db.insert("companyServiceAreas", {
      companyId: args.companyId,
      scopeLevel: args.scopeLevel,
      regionId: args.regionId,
      ...(args.provincePrefectureId === undefined
        ? {}
        : { provincePrefectureId: args.provincePrefectureId }),
      ...(args.cityId === undefined ? {} : { cityId: args.cityId }),
      ...(args.neighborhoodId === undefined
        ? {}
        : { neighborhoodId: args.neighborhoodId }),
      status: "active",
      updatedAt: now,
    });
  },
});

export const updateCompanyServiceArea = mutation({
  args: {
    companyId: v.id("companies"),
    serviceAreaId: v.id("companyServiceAreas"),
    expectedUpdatedAt: v.number(),
    ...serviceAreaArgs,
  },
  returns: v.id("companyServiceAreas"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const area = await ctx.db.get("companyServiceAreas", args.serviceAreaId);
    if (
      area?.companyId !== args.companyId ||
      area.status !== "active" ||
      area.updatedAt !== args.expectedUpdatedAt
    ) {
      companyError("SETTINGS_ENTRY_CHANGED", "This Service Area has changed.");
    }

    await validateCompanyServiceAreaHierarchy(ctx, args);
    const target = await findCompanyServiceArea(ctx, args.companyId, args);
    if (target?._id === area._id) return area._id;
    if (target?.status === "active") {
      companyError(
        "DUPLICATE_COMPANY_SERVICE_AREA",
        "This Service Area is already assigned to the Company.",
      );
    }
    const updatedAt = Math.max(
      Date.now(),
      area.updatedAt + 1,
      (target?.updatedAt ?? 0) + 1,
    );
    if (target) {
      await ctx.db.patch("companyServiceAreas", target._id, {
        status: "active",
        updatedAt,
      });
      await ctx.db.patch("companyServiceAreas", area._id, {
        status: "archived",
        updatedAt,
      });
    } else {
      await ctx.db.patch("companyServiceAreas", area._id, {
        scopeLevel: args.scopeLevel,
        regionId: args.regionId,
        provincePrefectureId: args.provincePrefectureId,
        cityId: args.cityId,
        neighborhoodId: args.neighborhoodId,
        updatedAt,
      });
    }
    return target?._id ?? area._id;
  },
});

export const archiveCompanyServiceArea = mutation({
  args: {
    companyId: v.id("companies"),
    serviceAreaId: v.id("companyServiceAreas"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const serviceArea = await ctx.db.get(
      "companyServiceAreas",
      args.serviceAreaId,
    );
    if (serviceArea === null) {
      companyError(
        "COMPANY_SERVICE_AREA_NOT_FOUND",
        "Company Service Area was not found.",
      );
    }
    if (serviceArea.companyId !== args.companyId) {
      companyError(
        "COMPANY_SERVICE_AREA_SCOPE_MISMATCH",
        "This Service Area does not belong to the authorized Company.",
      );
    }
    if (serviceArea.status === "archived") return null;
    await ctx.db.patch("companyServiceAreas", serviceArea._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
