import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import { requirePermission } from "../authorization/helpers";
import {
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_SERVICE_AREAS,
  assertProfessionalMutable,
  clearOtherPrimaryLocations,
  findDuplicateServiceArea,
  insertPhysicalLocation,
    professionalError,
    requireProfessional,
    requireProfessionalManageAccess,
  validateServiceAreaHierarchy,
} from "./helpers";
import { serviceAreaScopeLevelValidator } from "./validators";

export const linkProfessionalLocation = mutation({
  args: {
    professionalId: v.id("professionals"),
    locationId: v.id("locations"),
    isPrimary: v.optional(v.boolean()),
  },
  returns: v.id("professionalLocations"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "professionals.manage");
    assertProfessionalMutable(await requireProfessional(ctx, args.professionalId));
    const location = await ctx.db.get("locations", args.locationId);
    if (location === null) {
      professionalError("LOCATION_NOT_FOUND", "Location was not found.");
    }
    if (location.status !== "active") {
      professionalError(
        "INACTIVE_LOCATION",
        "Only an active physical location can be linked.",
      );
    }

    const existing = await ctx.db
      .query("professionalLocations")
      .withIndex("by_professional_and_location", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("locationId", args.locationId),
      )
      .unique();
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active") {
        professionalError(
          "DUPLICATE_PROFESSIONAL_LOCATION",
          "This location is already linked to the Professional.",
        );
      }
      await ctx.db.patch("professionalLocations", existing._id, {
        status: "active",
        isPrimary: args.isPrimary ?? existing.isPrimary,
        updatedAt: now,
      });
      if (args.isPrimary) {
        await clearOtherPrimaryLocations(ctx, args.professionalId, existing._id);
      }
      return existing._id;
    }

    const current = await ctx.db
      .query("professionalLocations")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_LOCATIONS + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_LOCATIONS) {
      professionalError(
        "PROFESSIONAL_LOCATION_LIMIT",
        "This Professional has too many physical locations.",
      );
    }

    const assignmentId = await ctx.db.insert("professionalLocations", {
      professionalId: args.professionalId,
      locationId: args.locationId,
      isPrimary: args.isPrimary ?? false,
      status: "active",
      updatedAt: now,
    });
    if (args.isPrimary) {
      await clearOtherPrimaryLocations(ctx, args.professionalId, assignmentId);
    }
    return assignmentId;
  },
});

export const addProfessionalLocation = mutation({
  args: {
    professionalId: v.id("professionals"),
    regionId: v.id("regions"),
    provincePrefectureId: v.id("provincesPrefectures"),
    cityId: v.id("cities"),
    neighborhoodId: v.optional(v.id("neighborhoods")),
    addressLine1: v.string(),
    addressLine2: v.optional(v.string()),
    postalCode: v.optional(v.string()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
    isPrimary: v.optional(v.boolean()),
  },
  returns: v.id("professionalLocations"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "professionals.manage");
    assertProfessionalMutable(await requireProfessional(ctx, args.professionalId));
    const locationId = await insertPhysicalLocation(ctx, args);
    const current = await ctx.db
      .query("professionalLocations")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_LOCATIONS + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_LOCATIONS) {
      professionalError(
        "PROFESSIONAL_LOCATION_LIMIT",
        "This Professional has too many physical locations.",
      );
    }

    const assignmentId = await ctx.db.insert("professionalLocations", {
      professionalId: args.professionalId,
      locationId,
      isPrimary: args.isPrimary ?? false,
      status: "active",
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryLocations(ctx, args.professionalId, assignmentId);
    }
    return assignmentId;
  },
});

export const removeProfessionalLocation = mutation({
  args: {
    professionalId: v.id("professionals"),
    locationId: v.id("locations"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "professionals.manage");
    assertProfessionalMutable(await requireProfessional(ctx, args.professionalId));
    const existing = await ctx.db
      .query("professionalLocations")
      .withIndex("by_professional_and_location", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("locationId", args.locationId),
      )
      .unique();
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("professionalLocations", existing._id, {
      status: "archived",
      isPrimary: false,
      updatedAt: Date.now(),
    });
    return null;
  },
});

const serviceAreaArgs = {
  scopeLevel: serviceAreaScopeLevelValidator,
  regionId: v.id("regions"),
  provincePrefectureId: v.optional(v.id("provincesPrefectures")),
  cityId: v.optional(v.id("cities")),
  neighborhoodId: v.optional(v.id("neighborhoods")),
};

export const addServiceArea = mutation({
  args: {
    professionalId: v.id("professionals"),
    ...serviceAreaArgs,
  },
  returns: v.id("professionalServiceAreas"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    await validateServiceAreaHierarchy(ctx, args);
    const duplicate = await findDuplicateServiceArea(
      ctx,
      args.professionalId,
      args,
    );
    const now = Date.now();
    if (duplicate !== null) {
      if (duplicate.status === "active") {
        professionalError(
          "DUPLICATE_SERVICE_AREA",
          "This service area is already assigned to the Professional.",
        );
      }
      await ctx.db.patch("professionalServiceAreas", duplicate._id, {
        status: "active",
        updatedAt: now,
      });
      return duplicate._id;
    }

    const current = await ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_SERVICE_AREAS) {
      professionalError(
        "PROFESSIONAL_SERVICE_AREA_LIMIT",
        "This Professional has too many service areas.",
      );
    }

    return await ctx.db.insert("professionalServiceAreas", {
      professionalId: args.professionalId,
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

export const updateServiceArea = mutation({
  args: {
    professionalId: v.id("professionals"),
    serviceAreaId: v.id("professionalServiceAreas"),
    expectedUpdatedAt: v.number(),
    ...serviceAreaArgs,
  },
  returns: v.id("professionalServiceAreas"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const area = await ctx.db.get("professionalServiceAreas", args.serviceAreaId);
    if (
      area?.professionalId !== args.professionalId ||
      area.status !== "active" ||
      area.updatedAt !== args.expectedUpdatedAt
    ) {
      professionalError("SETTINGS_ENTRY_CHANGED", "This service area has changed.");
    }

    await validateServiceAreaHierarchy(ctx, args);
    const target = await findDuplicateServiceArea(ctx, args.professionalId, args);
    if (target?._id === area._id) return area._id;
    if (target?.status === "active") {
      professionalError("DUPLICATE_SERVICE_AREA", "This service area is already assigned to the Professional.");
    }

    const updatedAt = Math.max(Date.now(), area.updatedAt + 1, (target?.updatedAt ?? 0) + 1);
    if (target) {
      await ctx.db.patch("professionalServiceAreas", target._id, { status: "active", updatedAt });
      await ctx.db.patch("professionalServiceAreas", area._id, { status: "archived", updatedAt });
    } else {
      await ctx.db.patch("professionalServiceAreas", area._id, {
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

export const removeServiceArea = mutation({
  args: { serviceAreaId: v.id("professionalServiceAreas") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const serviceArea = await ctx.db.get(
      "professionalServiceAreas",
      args.serviceAreaId,
    );
    if (serviceArea === null) {
      professionalError("SERVICE_AREA_NOT_FOUND", "Service area was not found.");
    }
    const { professional } = await requireProfessionalManageAccess(ctx, serviceArea.professionalId);
    assertProfessionalMutable(professional);
    if (serviceArea.status === "archived") return null;
    await ctx.db.patch("professionalServiceAreas", serviceArea._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
