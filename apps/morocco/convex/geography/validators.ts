import { v } from "convex/values";

export const geographyStatusValidator = v.union(
  v.literal("active"),
  v.literal("inactive"),
  v.literal("archived"),
);

export const provincePrefectureTypeValidator = v.union(
  v.literal("province"),
  v.literal("prefecture"),
);

export const regionFieldsValidator = v.object({
  code: v.optional(v.string()),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  slug: v.string(),
  status: geographyStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export const provincePrefectureFieldsValidator = v.object({
  regionId: v.id("regions"),
  type: provincePrefectureTypeValidator,
  code: v.optional(v.string()),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  slug: v.string(),
  status: geographyStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export const cityFieldsValidator = v.object({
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
  updatedAt: v.number(),
});

export const neighborhoodFieldsValidator = v.object({
  cityId: v.id("cities"),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  slug: v.string(),
  status: geographyStatusValidator,
  sortOrder: v.optional(v.number()),
  latitude: v.optional(v.number()),
  longitude: v.optional(v.number()),
  updatedAt: v.number(),
});

export const locationFieldsValidator = v.object({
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
  updatedAt: v.number(),
});

export const regionDocumentValidator = v.object({
  _id: v.id("regions"),
  _creationTime: v.number(),
  ...regionFieldsValidator.fields,
});

export const provincePrefectureDocumentValidator = v.object({
  _id: v.id("provincesPrefectures"),
  _creationTime: v.number(),
  ...provincePrefectureFieldsValidator.fields,
});

export const cityDocumentValidator = v.object({
  _id: v.id("cities"),
  _creationTime: v.number(),
  ...cityFieldsValidator.fields,
});

export const neighborhoodDocumentValidator = v.object({
  _id: v.id("neighborhoods"),
  _creationTime: v.number(),
  ...neighborhoodFieldsValidator.fields,
});

export const locationDocumentValidator = v.object({
  _id: v.id("locations"),
  _creationTime: v.number(),
  ...locationFieldsValidator.fields,
});

/**
 * Future service-area assignments can target one geography level without
 * overloading physical Location records. Provider relationship tables are
 * deliberately deferred until those provider domains exist.
 */
export const geographicScopeValidator = v.union(
  v.object({ level: v.literal("region"), regionId: v.id("regions") }),
  v.object({
    level: v.literal("province_prefecture"),
    provincePrefectureId: v.id("provincesPrefectures"),
  }),
  v.object({ level: v.literal("city"), cityId: v.id("cities") }),
  v.object({
    level: v.literal("neighborhood"),
    neighborhoodId: v.id("neighborhoods"),
  }),
);

export type GeographyStatus =
  | "active"
  | "inactive"
  | "archived";
