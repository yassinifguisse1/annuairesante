import { assertValidSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { GeographyStatus } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

const MAXIMUM_NAME_LENGTH = 160;
const MAXIMUM_ADDRESS_LENGTH = 320;
const MAXIMUM_CODE_LENGTH = 64;
const MAXIMUM_POSTAL_CODE_LENGTH = 32;
const MAXIMUM_SORT_ORDER = 1_000_000;

export function geographyError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function normalizeText(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ");
}

export function sanitizeRequiredName(value: string, field: string): string {
  const normalized = normalizeText(value);

  if (normalized.length === 0 || normalized.length > MAXIMUM_NAME_LENGTH) {
    geographyError(
      "INVALID_GEOGRAPHY_NAME",
      `${field} must contain between 1 and ${MAXIMUM_NAME_LENGTH} characters.`,
    );
  }

  return normalized;
}

export function sanitizeAddressLine(value: string, field: string): string {
  const normalized = normalizeText(value);

  if (normalized.length === 0 || normalized.length > MAXIMUM_ADDRESS_LENGTH) {
    geographyError(
      "INVALID_ADDRESS",
      `${field} must contain between 1 and ${MAXIMUM_ADDRESS_LENGTH} characters.`,
    );
  }

  return normalized;
}

export function sanitizeOptionalText(
  value: string,
  field: string,
  maximumLength?: number,
): string;
export function sanitizeOptionalText(
  value: undefined,
  field: string,
  maximumLength?: number,
): undefined;
export function sanitizeOptionalText(
  value: string | undefined,
  field: string,
  maximumLength?: number,
): string | undefined;
export function sanitizeOptionalText(
  value: string | undefined,
  field: string,
  maximumLength = MAXIMUM_CODE_LENGTH,
): string | undefined {
  if (value === undefined) return undefined;

  const normalized = normalizeText(value);
  if (normalized.length === 0 || normalized.length > maximumLength) {
    geographyError(
      "INVALID_GEOGRAPHY_VALUE",
      `${field} must contain between 1 and ${maximumLength} characters.`,
    );
  }

  return normalized;
}

export function sanitizePostalCode(value: string): string;
export function sanitizePostalCode(value: undefined): undefined;
export function sanitizePostalCode(value: string | undefined): string | undefined;
export function sanitizePostalCode(value: string | undefined) {
  return sanitizeOptionalText(value, "postalCode", MAXIMUM_POSTAL_CODE_LENGTH);
}

export function sanitizeSlug(value: string): string {
  const slug = value.trim();

  try {
    return assertValidSlug(slug);
  } catch {
    geographyError(
      "INVALID_GEOGRAPHY_SLUG",
      "Slug must be lowercase, ASCII-safe, human-readable, and hyphen-separated.",
    );
  }
}

export function sanitizeSortOrder(value: number): number;
export function sanitizeSortOrder(value: undefined): undefined;
export function sanitizeSortOrder(value: number | undefined): number | undefined;
export function sanitizeSortOrder(value: number | undefined) {
  if (value === undefined) return undefined;
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAXIMUM_SORT_ORDER
  ) {
    geographyError(
      "INVALID_SORT_ORDER",
      `sortOrder must be an integer between 0 and ${MAXIMUM_SORT_ORDER}.`,
    );
  }
  return value;
}

export function sanitizeLatitude(value: number): number;
export function sanitizeLatitude(value: undefined): undefined;
export function sanitizeLatitude(value: number | undefined): number | undefined;
export function sanitizeLatitude(value: number | undefined) {
  if (value === undefined) return undefined;
  if (!Number.isFinite(value) || value < -90 || value > 90) {
    geographyError(
      "INVALID_LATITUDE",
      "latitude must be a finite number between -90 and 90.",
    );
  }
  return value;
}

export function sanitizeLongitude(value: number): number;
export function sanitizeLongitude(value: undefined): undefined;
export function sanitizeLongitude(value: number | undefined): number | undefined;
export function sanitizeLongitude(value: number | undefined) {
  if (value === undefined) return undefined;
  if (!Number.isFinite(value) || value < -180 || value > 180) {
    geographyError(
      "INVALID_LONGITUDE",
      "longitude must be a finite number between -180 and 180.",
    );
  }
  return value;
}

export function assertRecordMutable(
  record: { status: GeographyStatus },
): void {
  if (record.status === "archived") {
    geographyError(
      "ARCHIVED_GEOGRAPHY_IMMUTABLE",
      "Archived geography cannot be modified or reactivated by this operation.",
    );
  }
}

export async function requireRegion(
  ctx: DatabaseCtx,
  regionId: Id<"regions">,
): Promise<Doc<"regions">> {
  const region = await ctx.db.get("regions", regionId);
  if (region === null) {
    geographyError("REGION_NOT_FOUND", "Region was not found.");
  }
  return region;
}

export async function requireProvincePrefecture(
  ctx: DatabaseCtx,
  provincePrefectureId: Id<"provincesPrefectures">,
): Promise<Doc<"provincesPrefectures">> {
  const provincePrefecture = await ctx.db.get(
    "provincesPrefectures",
    provincePrefectureId,
  );
  if (provincePrefecture === null) {
    geographyError(
      "PROVINCE_PREFECTURE_NOT_FOUND",
      "Province or prefecture was not found.",
    );
  }
  return provincePrefecture;
}

export async function requireCity(
  ctx: DatabaseCtx,
  cityId: Id<"cities">,
): Promise<Doc<"cities">> {
  const city = await ctx.db.get("cities", cityId);
  if (city === null) geographyError("CITY_NOT_FOUND", "City was not found.");
  return city;
}

export async function requireNeighborhood(
  ctx: DatabaseCtx,
  neighborhoodId: Id<"neighborhoods">,
): Promise<Doc<"neighborhoods">> {
  const neighborhood = await ctx.db.get("neighborhoods", neighborhoodId);
  if (neighborhood === null) {
    geographyError("NEIGHBORHOOD_NOT_FOUND", "Neighborhood was not found.");
  }
  return neighborhood;
}

function assertParentStatus(
  parent: { status: GeographyStatus },
  childStatus: GeographyStatus,
  label: string,
) {
  if (parent.status === "archived") {
    geographyError(
      "ARCHIVED_GEOGRAPHY_PARENT",
      `${label} is archived and cannot receive a child.`,
    );
  }
  if (childStatus === "active" && parent.status !== "active") {
    geographyError(
      "INACTIVE_GEOGRAPHY_PARENT",
      `An active child requires an active ${label.toLowerCase()}.`,
    );
  }
}

export async function validateProvincePrefectureParent(
  ctx: DatabaseCtx,
  regionId: Id<"regions">,
  childStatus: GeographyStatus,
) {
  const region = await requireRegion(ctx, regionId);
  assertParentStatus(region, childStatus, "Region");
  return region;
}

export async function validateCityHierarchy(
  ctx: DatabaseCtx,
  hierarchy: {
    regionId: Id<"regions">;
    provincePrefectureId: Id<"provincesPrefectures">;
    status: GeographyStatus;
  },
) {
  const [region, provincePrefecture] = await Promise.all([
    requireRegion(ctx, hierarchy.regionId),
    requireProvincePrefecture(ctx, hierarchy.provincePrefectureId),
  ]);

  if (provincePrefecture.regionId !== hierarchy.regionId) {
    geographyError(
      "INCONSISTENT_CITY_HIERARCHY",
      "City region must match its province or prefecture region.",
    );
  }

  assertParentStatus(region, hierarchy.status, "Region");
  assertParentStatus(
    provincePrefecture,
    hierarchy.status,
    "Province or prefecture",
  );

  return { region, provincePrefecture };
}

export async function validateNeighborhoodParent(
  ctx: DatabaseCtx,
  cityId: Id<"cities">,
  childStatus: GeographyStatus,
) {
  const city = await requireCity(ctx, cityId);
  assertParentStatus(city, childStatus, "City");
  return city;
}

export async function validateLocationHierarchy(
  ctx: DatabaseCtx,
  hierarchy: {
    regionId: Id<"regions">;
    provincePrefectureId: Id<"provincesPrefectures">;
    cityId: Id<"cities">;
    neighborhoodId?: Id<"neighborhoods">;
    status: GeographyStatus;
  },
) {
  const { region, provincePrefecture } = await validateCityHierarchy(ctx, {
    regionId: hierarchy.regionId,
    provincePrefectureId: hierarchy.provincePrefectureId,
    status: hierarchy.status,
  });
  const city = await requireCity(ctx, hierarchy.cityId);

  if (
    city.regionId !== hierarchy.regionId ||
    city.provincePrefectureId !== hierarchy.provincePrefectureId
  ) {
    geographyError(
      "INCONSISTENT_LOCATION_HIERARCHY",
      "Location city does not belong to the supplied region and province or prefecture.",
    );
  }
  assertParentStatus(city, hierarchy.status, "City");

  let neighborhood: Doc<"neighborhoods"> | null = null;
  if (hierarchy.neighborhoodId !== undefined) {
    neighborhood = await requireNeighborhood(ctx, hierarchy.neighborhoodId);
    if (neighborhood.cityId !== hierarchy.cityId) {
      geographyError(
        "INCONSISTENT_LOCATION_NEIGHBORHOOD",
        "Location neighborhood does not belong to the supplied city.",
      );
    }
    assertParentStatus(neighborhood, hierarchy.status, "Neighborhood");
  }

  return { region, provincePrefecture, city, neighborhood };
}

export async function ensureUniqueRegionSlug(
  ctx: DatabaseCtx,
  slug: string,
  excludingId?: Id<"regions">,
): Promise<void> {
  const existing = await ctx.db
    .query("regions")
    .withIndex("by_slug", (query) => query.eq("slug", slug))
    .unique();
  if (existing !== null && existing._id !== excludingId) {
    geographyError("DUPLICATE_REGION_SLUG", "Region slug is already in use.");
  }
}

export async function ensureUniqueProvincePrefectureSlug(
  ctx: DatabaseCtx,
  slug: string,
  excludingId?: Id<"provincesPrefectures">,
) {
  const existing = await ctx.db
    .query("provincesPrefectures")
    .withIndex("by_slug", (query) => query.eq("slug", slug))
    .unique();
  if (existing !== null && existing._id !== excludingId) {
    geographyError(
      "DUPLICATE_PROVINCE_PREFECTURE_SLUG",
      "Province or prefecture slug is already in use.",
    );
  }
}

export async function ensureUniqueCitySlug(
  ctx: DatabaseCtx,
  slug: string,
  excludingId?: Id<"cities">,
) {
  const existing = await ctx.db
    .query("cities")
    .withIndex("by_slug", (query) => query.eq("slug", slug))
    .unique();
  if (existing !== null && existing._id !== excludingId) {
    geographyError("DUPLICATE_CITY_SLUG", "City slug is already in use.");
  }
}

export async function ensureUniqueNeighborhoodSlug(
  ctx: DatabaseCtx,
  cityId: Id<"cities">,
  slug: string,
  excludingId?: Id<"neighborhoods">,
) {
  const existing = await ctx.db
    .query("neighborhoods")
    .withIndex("by_city_and_slug", (query) =>
      query.eq("cityId", cityId).eq("slug", slug),
    )
    .unique();
  if (existing !== null && existing._id !== excludingId) {
    geographyError(
      "DUPLICATE_NEIGHBORHOOD_SLUG",
      "Neighborhood slug is already in use for this city.",
    );
  }
}

export async function assertRegionCanBeArchived(
  ctx: DatabaseCtx,
  regionId: Id<"regions">,
) {
  const [province, city, location, serviceArea] = await Promise.all([
    ctx.db
      .query("provincesPrefectures")
      .withIndex("by_region_and_status", (query) =>
        query.eq("regionId", regionId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("cities")
      .withIndex("by_region_and_status", (query) =>
        query.eq("regionId", regionId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("locations")
      .withIndex("by_region_and_status", (query) =>
        query.eq("regionId", regionId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_region_and_status", (query) =>
        query.eq("regionId", regionId).eq("status", "active"),
      )
      .first(),
  ]);
  if (
    province !== null ||
    city !== null ||
    location !== null ||
    serviceArea !== null
  ) {
    geographyError(
      "ACTIVE_REGION_DEPENDENCIES",
      "Region cannot be archived while active children, locations, or Professional service areas depend on it.",
    );
  }
}

export async function assertProvincePrefectureCanBeArchived(
  ctx: DatabaseCtx,
  provincePrefectureId: Id<"provincesPrefectures">,
) {
  const [city, location, serviceArea] = await Promise.all([
    ctx.db
      .query("cities")
      .withIndex("by_province_prefecture_and_status", (query) =>
        query
          .eq("provincePrefectureId", provincePrefectureId)
          .eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("locations")
      .withIndex("by_province_prefecture_and_status", (query) =>
        query
          .eq("provincePrefectureId", provincePrefectureId)
          .eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_province_prefecture_and_status", (query) =>
        query
          .eq("provincePrefectureId", provincePrefectureId)
          .eq("status", "active"),
      )
      .first(),
  ]);
  if (city !== null || location !== null || serviceArea !== null) {
    geographyError(
      "ACTIVE_PROVINCE_PREFECTURE_DEPENDENCIES",
      "Province or prefecture cannot be archived while active cities, locations, or Professional service areas depend on it.",
    );
  }
}

export async function assertCityCanBeArchived(
  ctx: DatabaseCtx,
  cityId: Id<"cities">,
) {
  const [neighborhood, location, serviceArea] = await Promise.all([
    ctx.db
      .query("neighborhoods")
      .withIndex("by_city_and_status", (query) =>
        query.eq("cityId", cityId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("locations")
      .withIndex("by_city_and_status", (query) =>
        query.eq("cityId", cityId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_city_and_status", (query) =>
        query.eq("cityId", cityId).eq("status", "active"),
      )
      .first(),
  ]);
  if (neighborhood !== null || location !== null || serviceArea !== null) {
    geographyError(
      "ACTIVE_CITY_DEPENDENCIES",
      "City cannot be archived while active neighborhoods, locations, or Professional service areas depend on it.",
    );
  }
}

export async function assertNeighborhoodCanBeArchived(
  ctx: DatabaseCtx,
  neighborhoodId: Id<"neighborhoods">,
) {
  const [location, serviceArea] = await Promise.all([
    ctx.db
      .query("locations")
      .withIndex("by_neighborhood_and_status", (query) =>
        query.eq("neighborhoodId", neighborhoodId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_neighborhood_and_status", (query) =>
        query.eq("neighborhoodId", neighborhoodId).eq("status", "active"),
      )
      .first(),
  ]);
  if (location !== null || serviceArea !== null) {
    geographyError(
      "ACTIVE_NEIGHBORHOOD_DEPENDENCIES",
      "Neighborhood cannot be archived while active locations or Professional service areas depend on it.",
    );
  }
}

export async function assertLocationCanBeArchived(
  ctx: DatabaseCtx,
  locationId: Id<"locations">,
) {
  const assignment = await ctx.db
    .query("professionalLocations")
    .withIndex("by_location_and_status", (query) =>
      query.eq("locationId", locationId).eq("status", "active"),
    )
    .first();
  if (assignment !== null) {
    geographyError(
      "ACTIVE_PROFESSIONAL_LOCATION",
      "Location cannot be archived while an active Professional location depends on it.",
    );
  }

  const branches = await ctx.db
    .query("companyBranches")
    .withIndex("by_location", (query) => query.eq("locationId", locationId))
    .take(32);
  if (branches.some((branch) => branch.status !== "archived")) {
    geographyError(
      "ACTIVE_COMPANY_BRANCH_LOCATION",
      "Location cannot be archived while an active or inactive Company Branch depends on it.",
    );
  }
}

type PhysicalLocationInput = {
  regionId: Id<"regions">;
  provincePrefectureId: Id<"provincesPrefectures">;
  cityId: Id<"cities">;
  neighborhoodId?: Id<"neighborhoods">;
  addressLine1: string;
  addressLine2?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
};

async function preparePhysicalLocation(
  ctx: DatabaseCtx,
  args: PhysicalLocationInput,
) {
  await validateLocationHierarchy(ctx, { ...args, status: "active" });
  const addressLine2 =
    args.addressLine2 === undefined
      ? undefined
      : sanitizeAddressLine(args.addressLine2, "addressLine2");
  const postalCode = sanitizePostalCode(args.postalCode);
  const latitude = sanitizeLatitude(args.latitude);
  const longitude = sanitizeLongitude(args.longitude);

  return {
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
    status: "active" as const,
  };
}

export async function insertPhysicalLocation(
  ctx: MutationCtx,
  args: PhysicalLocationInput,
) {
  const location = await preparePhysicalLocation(ctx, args);
  return await ctx.db.insert("locations", {
    ...location,
    updatedAt: Date.now(),
  });
}

export async function updateLinkedPhysicalLocation(
  ctx: MutationCtx,
  location: Doc<"locations">,
  linkId: Id<"professionalLocations"> | Id<"companyBranches">,
  input: Omit<PhysicalLocationInput, "latitude" | "longitude">,
) {
  const address = await preparePhysicalLocation(ctx, input);
  const {
    regionId,
    provincePrefectureId,
    cityId,
    neighborhoodId,
    addressLine1,
    addressLine2,
    postalCode,
  } = address;
  if (
    regionId === location.regionId &&
    provincePrefectureId === location.provincePrefectureId &&
    cityId === location.cityId &&
    neighborhoodId === location.neighborhoodId &&
    addressLine1 === location.addressLine1 &&
    addressLine2 === location.addressLine2 &&
    postalCode === location.postalCode
  )
    return null;

  const [professionalLinks, companyBranches] = await Promise.all([
    ctx.db
      .query("professionalLocations")
      .withIndex("by_location", (q) => q.eq("locationId", location._id))
      .take(2),
    ctx.db
      .query("companyBranches")
      .withIndex("by_location", (q) => q.eq("locationId", location._id))
      .take(2),
  ]);
  const updatedAt = Math.max(Date.now(), location.updatedAt + 1);

  // Move only the edited link when another listing uses the address.
  if (
    professionalLinks.some(({ _id }) => _id !== linkId) ||
    companyBranches.some(({ _id }) => _id !== linkId)
  ) {
    const locationId = await ctx.db.insert("locations", {
      ...address,
      updatedAt,
    });
    return { locationId, updatedAt };
  }

  await ctx.db.patch("locations", location._id, {
    ...address,
    neighborhoodId,
    addressLine2,
    postalCode,
    latitude: undefined,
    longitude: undefined,
    updatedAt,
  });
  return { locationId: location._id, updatedAt };
}
