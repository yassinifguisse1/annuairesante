import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import {
  assertGeographyCanChangeParent,
  assertGeographyCanDeactivate,
  assertGeographyRevision,
  assertLocationCanBeArchived,
  assertNeighborhoodCanBeArchived,
  assertRecordMutable,
  ensureUniqueCitySlug,
  ensureUniqueNeighborhoodSlug,
  ensureUniqueProvincePrefectureSlug,
  ensureUniqueRegionSlug,
  geographyError,
  requireCity,
  requireNeighborhood,
  requireProvincePrefecture,
  requireRegion,
  sanitizeAddressLine,
  sanitizeLatitude,
  sanitizeLongitude,
  sanitizeOptionalText,
  sanitizePostalCode,
  sanitizeRequiredName,
  sanitizeSlug,
  sanitizeSortOrder,
  validateCityHierarchy,
  validateLocationHierarchy,
  validateNeighborhoodParent,
  validateProvincePrefectureParent,
} from "./helpers";
import {
  geographyStatusValidator,
  provincePrefectureTypeValidator,
} from "./validators";

const optionalGeographyFields = {
  expectedUpdatedAt: v.optional(v.number()),
  code: v.optional(v.string()),
  nameFr: v.optional(v.string()),
  nameAr: v.optional(v.string()),
  nameEn: v.optional(v.string()),
  status: v.optional(geographyStatusValidator),
  sortOrder: v.optional(v.number()),
};

export const createRegion = mutation({
  args: {
    code: v.optional(v.string()),
    nameFr: v.string(),
    nameAr: v.string(),
    nameEn: v.optional(v.string()),
    slug: v.string(),
    status: geographyStatusValidator,
    sortOrder: v.optional(v.number()),
  },
  returns: v.id("regions"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const slug = sanitizeSlug(args.slug);
    await ensureUniqueRegionSlug(ctx, slug);
    const code = sanitizeOptionalText(args.code, "code");
    const sortOrder = sanitizeSortOrder(args.sortOrder);

    return await ctx.db.insert("regions", {
      ...(code === undefined ? {} : { code }),
      nameFr: sanitizeRequiredName(args.nameFr, "nameFr"),
      nameAr: sanitizeRequiredName(args.nameAr, "nameAr"),
      ...(args.nameEn === undefined
        ? {}
        : { nameEn: sanitizeRequiredName(args.nameEn, "nameEn") }),
      slug,
      status: args.status,
      ...(sortOrder === undefined ? {} : { sortOrder }),
      updatedAt: Date.now(),
    });
  },
});

export const updateRegion = mutation({
  args: { regionId: v.id("regions"), ...optionalGeographyFields },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const region = await requireRegion(ctx, args.regionId);
    assertRecordMutable(region);
    assertGeographyRevision(region, args.expectedUpdatedAt);

    if (args.status && args.status !== "active" && args.status !== region.status) {
      await assertGeographyCanDeactivate(ctx, { kind: "regions", id: region._id }, region.slug);
    }

    const patch: Partial<
      Pick<
        Doc<"regions">,
        "code" | "nameFr" | "nameAr" | "nameEn" | "status" | "sortOrder"
      >
    > & { updatedAt: number } = { updatedAt: Math.max(Date.now(), region.updatedAt + 1) };
    if (args.code !== undefined) {
      patch.code = sanitizeOptionalText(args.code, "code");
    }
    if (args.nameFr !== undefined) {
      patch.nameFr = sanitizeRequiredName(args.nameFr, "nameFr");
    }
    if (args.nameAr !== undefined) {
      patch.nameAr = sanitizeRequiredName(args.nameAr, "nameAr");
    }
    if (args.nameEn !== undefined) {
      patch.nameEn = sanitizeRequiredName(args.nameEn, "nameEn");
    }
    if (args.status !== undefined) patch.status = args.status;
    if (args.sortOrder !== undefined) {
      patch.sortOrder = sanitizeSortOrder(args.sortOrder);
    }

    await ctx.db.patch("regions", region._id, patch);
    return null;
  },
});

export const archiveRegion = mutation({
  args: { regionId: v.id("regions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const region = await requireRegion(ctx, args.regionId);
    if (region.status === "archived") return null;
    await assertGeographyCanDeactivate(ctx, { kind: "regions", id: region._id }, region.slug);
    await ctx.db.patch("regions", region._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createProvincePrefecture = mutation({
  args: {
    regionId: v.id("regions"),
    type: provincePrefectureTypeValidator,
    code: v.optional(v.string()),
    nameFr: v.string(),
    nameAr: v.string(),
    nameEn: v.optional(v.string()),
    slug: v.string(),
    status: geographyStatusValidator,
    sortOrder: v.optional(v.number()),
  },
  returns: v.id("provincesPrefectures"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    await validateProvincePrefectureParent(ctx, args.regionId, args.status);
    const slug = sanitizeSlug(args.slug);
    await ensureUniqueProvincePrefectureSlug(ctx, slug);
    const code = sanitizeOptionalText(args.code, "code");
    const sortOrder = sanitizeSortOrder(args.sortOrder);

    return await ctx.db.insert("provincesPrefectures", {
      regionId: args.regionId,
      type: args.type,
      ...(code === undefined ? {} : { code }),
      nameFr: sanitizeRequiredName(args.nameFr, "nameFr"),
      nameAr: sanitizeRequiredName(args.nameAr, "nameAr"),
      ...(args.nameEn === undefined
        ? {}
        : { nameEn: sanitizeRequiredName(args.nameEn, "nameEn") }),
      slug,
      status: args.status,
      ...(sortOrder === undefined ? {} : { sortOrder }),
      updatedAt: Date.now(),
    });
  },
});

export const updateProvincePrefecture = mutation({
  args: {
    provincePrefectureId: v.id("provincesPrefectures"),
    regionId: v.optional(v.id("regions")),
    type: v.optional(provincePrefectureTypeValidator),
    ...optionalGeographyFields,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const provincePrefecture = await requireProvincePrefecture(
      ctx,
      args.provincePrefectureId,
    );
    assertRecordMutable(provincePrefecture);
    const nextStatus = args.status ?? provincePrefecture.status;
    const regionId = args.regionId ?? provincePrefecture.regionId;
    const changingParent = regionId !== provincePrefecture.regionId;
    assertGeographyRevision(provincePrefecture, args.expectedUpdatedAt, changingParent);
    if (changingParent) {
      await assertGeographyCanChangeParent(ctx, { kind: "provinces", id: provincePrefecture._id }, provincePrefecture.slug);
    }
    await validateProvincePrefectureParent(ctx, regionId, nextStatus);
    if (nextStatus !== "active" && nextStatus !== provincePrefecture.status) {
      await assertGeographyCanDeactivate(ctx, { kind: "provinces", id: provincePrefecture._id }, provincePrefecture.slug);
    }

    const patch: Partial<
      Pick<
        Doc<"provincesPrefectures">,
        | "type"
        | "regionId"
        | "code"
        | "nameFr"
        | "nameAr"
        | "nameEn"
        | "status"
        | "sortOrder"
      >
    > & { updatedAt: number } = { updatedAt: Math.max(Date.now(), provincePrefecture.updatedAt + 1) };
    if (changingParent) patch.regionId = regionId;
    if (args.type !== undefined) patch.type = args.type;
    if (args.code !== undefined) {
      patch.code = sanitizeOptionalText(args.code, "code");
    }
    if (args.nameFr !== undefined) {
      patch.nameFr = sanitizeRequiredName(args.nameFr, "nameFr");
    }
    if (args.nameAr !== undefined) {
      patch.nameAr = sanitizeRequiredName(args.nameAr, "nameAr");
    }
    if (args.nameEn !== undefined) {
      patch.nameEn = sanitizeRequiredName(args.nameEn, "nameEn");
    }
    if (args.status !== undefined) patch.status = args.status;
    if (args.sortOrder !== undefined) {
      patch.sortOrder = sanitizeSortOrder(args.sortOrder);
    }

    await ctx.db.patch(
      "provincesPrefectures",
      provincePrefecture._id,
      patch,
    );
    return null;
  },
});

export const archiveProvincePrefecture = mutation({
  args: { provincePrefectureId: v.id("provincesPrefectures") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const provincePrefecture = await requireProvincePrefecture(
      ctx,
      args.provincePrefectureId,
    );
    if (provincePrefecture.status === "archived") return null;
    await assertGeographyCanDeactivate(ctx, { kind: "provinces", id: provincePrefecture._id }, provincePrefecture.slug);
    await ctx.db.patch("provincesPrefectures", provincePrefecture._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createCity = mutation({
  args: {
    regionId: v.id("regions"),
    provincePrefectureId: v.id("provincesPrefectures"),
    code: v.optional(v.string()),
    nameFr: v.string(),
    nameAr: v.string(),
    nameEn: v.optional(v.string()),
    slug: v.string(),
    status: geographyStatusValidator,
    sortOrder: v.optional(v.number()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
  },
  returns: v.id("cities"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    await validateCityHierarchy(ctx, args);
    const slug = sanitizeSlug(args.slug);
    await ensureUniqueCitySlug(ctx, slug);
    const code = sanitizeOptionalText(args.code, "code");
    const sortOrder = sanitizeSortOrder(args.sortOrder);
    const latitude = sanitizeLatitude(args.latitude);
    const longitude = sanitizeLongitude(args.longitude);

    return await ctx.db.insert("cities", {
      regionId: args.regionId,
      provincePrefectureId: args.provincePrefectureId,
      ...(code === undefined ? {} : { code }),
      nameFr: sanitizeRequiredName(args.nameFr, "nameFr"),
      nameAr: sanitizeRequiredName(args.nameAr, "nameAr"),
      ...(args.nameEn === undefined
        ? {}
        : { nameEn: sanitizeRequiredName(args.nameEn, "nameEn") }),
      slug,
      status: args.status,
      ...(sortOrder === undefined ? {} : { sortOrder }),
      ...(latitude === undefined ? {} : { latitude }),
      ...(longitude === undefined ? {} : { longitude }),
      updatedAt: Date.now(),
    });
  },
});

export const updateCity = mutation({
  args: {
    cityId: v.id("cities"),
    provincePrefectureId: v.optional(v.id("provincesPrefectures")),
    ...optionalGeographyFields,
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const city = await requireCity(ctx, args.cityId);
    assertRecordMutable(city);
    const nextStatus = args.status ?? city.status;
    const provincePrefectureId = args.provincePrefectureId ?? city.provincePrefectureId;
    const changingParent = provincePrefectureId !== city.provincePrefectureId;
    assertGeographyRevision(city, args.expectedUpdatedAt, changingParent);
    if (changingParent) {
      await assertGeographyCanChangeParent(ctx, { kind: "cities", id: city._id }, city.slug);
    }
    // A City always follows the Region of its Province / Prefecture.
    const regionId = changingParent ? (await requireProvincePrefecture(ctx, provincePrefectureId)).regionId : city.regionId;
    await validateCityHierarchy(ctx, { regionId, provincePrefectureId, status: nextStatus });
    if (nextStatus !== "active" && nextStatus !== city.status) {
      await assertGeographyCanDeactivate(ctx, { kind: "cities", id: city._id }, city.slug);
    }

    const patch: Partial<
      Pick<
        Doc<"cities">,
        | "regionId"
        | "provincePrefectureId"
        | "code"
        | "nameFr"
        | "nameAr"
        | "nameEn"
        | "status"
        | "sortOrder"
        | "latitude"
        | "longitude"
      >
    > & { updatedAt: number } = { updatedAt: Math.max(Date.now(), city.updatedAt + 1) };
    if (changingParent) {
      patch.regionId = regionId;
      patch.provincePrefectureId = provincePrefectureId;
    }
    if (args.code !== undefined) {
      patch.code = sanitizeOptionalText(args.code, "code");
    }
    if (args.nameFr !== undefined) {
      patch.nameFr = sanitizeRequiredName(args.nameFr, "nameFr");
    }
    if (args.nameAr !== undefined) {
      patch.nameAr = sanitizeRequiredName(args.nameAr, "nameAr");
    }
    if (args.nameEn !== undefined) {
      patch.nameEn = sanitizeRequiredName(args.nameEn, "nameEn");
    }
    if (args.status !== undefined) patch.status = args.status;
    if (args.sortOrder !== undefined) {
      patch.sortOrder = sanitizeSortOrder(args.sortOrder);
    }
    if (args.latitude !== undefined) {
      patch.latitude = sanitizeLatitude(args.latitude);
    }
    if (args.longitude !== undefined) {
      patch.longitude = sanitizeLongitude(args.longitude);
    }

    await ctx.db.patch("cities", city._id, patch);
    return null;
  },
});

export const archiveCity = mutation({
  args: { cityId: v.id("cities") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const city = await requireCity(ctx, args.cityId);
    if (city.status === "archived") return null;
    await assertGeographyCanDeactivate(ctx, { kind: "cities", id: city._id }, city.slug);
    await ctx.db.patch("cities", city._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createNeighborhood = mutation({
  args: {
    cityId: v.id("cities"),
    nameFr: v.string(),
    nameAr: v.string(),
    nameEn: v.optional(v.string()),
    slug: v.string(),
    status: geographyStatusValidator,
    sortOrder: v.optional(v.number()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
  },
  returns: v.id("neighborhoods"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    await validateNeighborhoodParent(ctx, args.cityId, args.status);
    const slug = sanitizeSlug(args.slug);
    await ensureUniqueNeighborhoodSlug(ctx, args.cityId, slug);
    const sortOrder = sanitizeSortOrder(args.sortOrder);
    const latitude = sanitizeLatitude(args.latitude);
    const longitude = sanitizeLongitude(args.longitude);

    return await ctx.db.insert("neighborhoods", {
      cityId: args.cityId,
      nameFr: sanitizeRequiredName(args.nameFr, "nameFr"),
      nameAr: sanitizeRequiredName(args.nameAr, "nameAr"),
      ...(args.nameEn === undefined
        ? {}
        : { nameEn: sanitizeRequiredName(args.nameEn, "nameEn") }),
      slug,
      status: args.status,
      ...(sortOrder === undefined ? {} : { sortOrder }),
      ...(latitude === undefined ? {} : { latitude }),
      ...(longitude === undefined ? {} : { longitude }),
      updatedAt: Date.now(),
    });
  },
});

export const updateNeighborhood = mutation({
  args: {
    neighborhoodId: v.id("neighborhoods"),
    nameFr: v.optional(v.string()),
    nameAr: v.optional(v.string()),
    nameEn: v.optional(v.string()),
    status: v.optional(geographyStatusValidator),
    sortOrder: v.optional(v.number()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const neighborhood = await requireNeighborhood(ctx, args.neighborhoodId);
    assertRecordMutable(neighborhood);
    const nextStatus = args.status ?? neighborhood.status;
    await validateNeighborhoodParent(ctx, neighborhood.cityId, nextStatus);
    if (nextStatus === "archived") {
      await assertNeighborhoodCanBeArchived(ctx, neighborhood._id);
    }

    const patch: Partial<
      Pick<
        Doc<"neighborhoods">,
        | "nameFr"
        | "nameAr"
        | "nameEn"
        | "status"
        | "sortOrder"
        | "latitude"
        | "longitude"
      >
    > & { updatedAt: number } = { updatedAt: Date.now() };
    if (args.nameFr !== undefined) {
      patch.nameFr = sanitizeRequiredName(args.nameFr, "nameFr");
    }
    if (args.nameAr !== undefined) {
      patch.nameAr = sanitizeRequiredName(args.nameAr, "nameAr");
    }
    if (args.nameEn !== undefined) {
      patch.nameEn = sanitizeRequiredName(args.nameEn, "nameEn");
    }
    if (args.status !== undefined) patch.status = args.status;
    if (args.sortOrder !== undefined) {
      patch.sortOrder = sanitizeSortOrder(args.sortOrder);
    }
    if (args.latitude !== undefined) {
      patch.latitude = sanitizeLatitude(args.latitude);
    }
    if (args.longitude !== undefined) {
      patch.longitude = sanitizeLongitude(args.longitude);
    }

    await ctx.db.patch("neighborhoods", neighborhood._id, patch);
    return null;
  },
});

export const archiveNeighborhood = mutation({
  args: { neighborhoodId: v.id("neighborhoods") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const neighborhood = await requireNeighborhood(ctx, args.neighborhoodId);
    if (neighborhood.status === "archived") return null;
    await assertNeighborhoodCanBeArchived(ctx, neighborhood._id);
    await ctx.db.patch("neighborhoods", neighborhood._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createLocation = mutation({
  args: {
    regionId: v.id("regions"),
    provincePrefectureId: v.id("provincesPrefectures"),
    cityId: v.id("cities"),
    neighborhoodId: v.optional(v.id("neighborhoods")),
    addressLine1: v.string(),
    addressLine2: v.optional(v.string()),
    postalCode: v.optional(v.string()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
    status: geographyStatusValidator,
  },
  returns: v.id("locations"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    await validateLocationHierarchy(ctx, args);
    const addressLine2 =
      args.addressLine2 === undefined
        ? undefined
        : sanitizeAddressLine(args.addressLine2, "addressLine2");
    const postalCode = sanitizePostalCode(args.postalCode);
    const latitude = sanitizeLatitude(args.latitude);
    const longitude = sanitizeLongitude(args.longitude);

    return await ctx.db.insert("locations", {
      regionId: args.regionId,
      provincePrefectureId: args.provincePrefectureId,
      cityId: args.cityId,
      ...(args.neighborhoodId === undefined
        ? {}
        : { neighborhoodId: args.neighborhoodId }),
      addressLine1: sanitizeAddressLine(args.addressLine1, "addressLine1"),
      ...(addressLine2 === undefined ? {} : { addressLine2 }),
      ...(postalCode === undefined ? {} : { postalCode }),
      ...(latitude === undefined ? {} : { latitude }),
      ...(longitude === undefined ? {} : { longitude }),
      status: args.status,
      updatedAt: Date.now(),
    });
  },
});

export const updateLocation = mutation({
  args: {
    locationId: v.id("locations"),
    regionId: v.optional(v.id("regions")),
    provincePrefectureId: v.optional(v.id("provincesPrefectures")),
    cityId: v.optional(v.id("cities")),
    neighborhoodId: v.optional(v.id("neighborhoods")),
    addressLine1: v.optional(v.string()),
    addressLine2: v.optional(v.string()),
    postalCode: v.optional(v.string()),
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
    status: v.optional(geographyStatusValidator),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const location = await ctx.db.get("locations", args.locationId);
    if (location === null) {
      geographyError("LOCATION_NOT_FOUND", "Location was not found.");
    }
    assertRecordMutable(location);

    const neighborhoodId = args.neighborhoodId ?? location.neighborhoodId;
    const hierarchy = {
      regionId: args.regionId ?? location.regionId,
      provincePrefectureId:
        args.provincePrefectureId ?? location.provincePrefectureId,
      cityId: args.cityId ?? location.cityId,
      ...(neighborhoodId === undefined ? {} : { neighborhoodId }),
      status: args.status ?? location.status,
    };
    await validateLocationHierarchy(ctx, hierarchy);

    const patch: Partial<
      Pick<
        Doc<"locations">,
        | "regionId"
        | "provincePrefectureId"
        | "cityId"
        | "neighborhoodId"
        | "addressLine1"
        | "addressLine2"
        | "postalCode"
        | "latitude"
        | "longitude"
        | "status"
      >
    > & { updatedAt: number } = { updatedAt: Date.now() };
    if (args.regionId !== undefined) patch.regionId = args.regionId;
    if (args.provincePrefectureId !== undefined) {
      patch.provincePrefectureId = args.provincePrefectureId;
    }
    if (args.cityId !== undefined) patch.cityId = args.cityId;
    if (args.neighborhoodId !== undefined) {
      patch.neighborhoodId = args.neighborhoodId;
    }
    if (args.addressLine1 !== undefined) {
      patch.addressLine1 = sanitizeAddressLine(
        args.addressLine1,
        "addressLine1",
      );
    }
    if (args.addressLine2 !== undefined) {
      patch.addressLine2 = sanitizeAddressLine(
        args.addressLine2,
        "addressLine2",
      );
    }
    if (args.postalCode !== undefined) {
      patch.postalCode = sanitizePostalCode(args.postalCode);
    }
    if (args.latitude !== undefined) {
      patch.latitude = sanitizeLatitude(args.latitude);
    }
    if (args.longitude !== undefined) {
      patch.longitude = sanitizeLongitude(args.longitude);
    }
    if (args.status !== undefined) patch.status = args.status;

    await ctx.db.patch("locations", location._id, patch);
    return null;
  },
});

export const archiveLocation = mutation({
  args: { locationId: v.id("locations") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "geography.manage");
    const location = await ctx.db.get("locations", args.locationId);
    if (location === null) {
      geographyError("LOCATION_NOT_FOUND", "Location was not found.");
    }
    if (location.status === "archived") return null;
    await assertLocationCanBeArchived(ctx, location._id);
    await ctx.db.patch("locations", location._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
