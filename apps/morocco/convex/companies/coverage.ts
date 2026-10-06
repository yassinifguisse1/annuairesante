import { v } from "convex/values";

import { mutation } from "../_generated/server";
import {
  MAXIMUM_COMPANY_SERVICE_AREAS,
  assertCompanyMutable,
  companyError,
  findCompanyServiceArea,
  requireCompanyManageAccess,
  validateCompanyServiceAreaHierarchy,
} from "./helpers";
import { companyServiceAreaScopeLevelValidator } from "./validators";

export const addCompanyServiceArea = mutation({
  args: {
    companyId: v.id("companies"),
    scopeLevel: companyServiceAreaScopeLevelValidator,
    regionId: v.id("regions"),
    provincePrefectureId: v.optional(v.id("provincesPrefectures")),
    cityId: v.optional(v.id("cities")),
    neighborhoodId: v.optional(v.id("neighborhoods")),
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
