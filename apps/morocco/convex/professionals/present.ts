import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  MAXIMUM_PROFESSIONAL_CONTACTS,
  MAXIMUM_PROFESSIONAL_LANGUAGES,
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICE_AREAS,
  MAXIMUM_PROFESSIONAL_SERVICES,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
  MAXIMUM_SPOKEN_LANGUAGES,
} from "./helpers";

type DatabaseCtx = QueryCtx | MutationCtx;

type KeyedCatalog =
  | Doc<"professions">
  | Doc<"specialties">
  | Doc<"services">
  | Doc<"languages">;

type GeoCatalog =
  | Doc<"regions">
  | Doc<"provincesPrefectures">
  | Doc<"cities">
  | Doc<"neighborhoods">;

function keyedCatalogName(record: KeyedCatalog) {
  return {
    key: record.key,
    slug: record.slug,
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

function geoCatalogName(record: GeoCatalog) {
  return {
    slug: record.slug,
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

export function presentPublicIdentity(professional: Doc<"professionals">) {
  return {
    slug: professional.slug,
    displayName: professional.displayName,
    ...(professional.firstName === undefined
      ? {}
      : { firstName: professional.firstName }),
    ...(professional.lastName === undefined
      ? {}
      : { lastName: professional.lastName }),
    ...(professional.headlineFr === undefined
      ? {}
      : { headlineFr: professional.headlineFr }),
    ...(professional.headlineAr === undefined
      ? {}
      : { headlineAr: professional.headlineAr }),
    ...(professional.headlineEn === undefined
      ? {}
      : { headlineEn: professional.headlineEn }),
    ...(professional.bioFr === undefined ? {} : { bioFr: professional.bioFr }),
    ...(professional.bioAr === undefined ? {} : { bioAr: professional.bioAr }),
    ...(professional.bioEn === undefined ? {} : { bioEn: professional.bioEn }),
    ...(professional.publishedAt === undefined
      ? {}
      : { publishedAt: professional.publishedAt }),
  };
}

export async function loadPublicProfessional(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
) {
  const [
    professionRows,
    specialtyRows,
    serviceRows,
    languageRows,
    locationRows,
    serviceAreaRows,
    contactRows,
  ] = await Promise.all([
    ctx.db
      .query("professionalProfessions")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_PROFESSIONS),
    ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_SPECIALTIES),
    ctx.db
      .query("professionalServices")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_SERVICES),
    ctx.db
      .query("professionalLanguages")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_LANGUAGES),
    ctx.db
      .query("professionalLocations")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_LOCATIONS),
    ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS),
    ctx.db
      .query("professionalContactMethods")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_CONTACTS),
  ]);

  const professions = (
    await Promise.all(
      professionRows.map(async (row) => {
        const profession = await ctx.db.get("professions", row.professionId);
        if (profession === null || profession.status !== "active") return null;
        return {
          ...keyedCatalogName(profession),
          isPrimary: row.isPrimary,
        };
      }),
    )
  ).filter((row) => row !== null);

  const specialties = (
    await Promise.all(
      specialtyRows.map(async (row) => {
        const specialty = await ctx.db.get("specialties", row.specialtyId);
        if (specialty === null || specialty.status !== "active") return null;
        return {
          ...keyedCatalogName(specialty),
          isPrimary: row.isPrimary ?? false,
        };
      }),
    )
  ).filter((row) => row !== null);

  const services = (
    await Promise.all(
      serviceRows.map(async (row) => {
        const service = await ctx.db.get("services", row.serviceId);
        if (service === null || service.status !== "active") return null;
        return keyedCatalogName(service);
      }),
    )
  ).filter((row) => row !== null);

  const languages = (
    await Promise.all(
      languageRows.map(async (row) => {
        const language = await ctx.db.get("languages", row.languageId);
        if (language === null || language.status !== "active") return null;
        return keyedCatalogName(language);
      }),
    )
  ).filter((row) => row !== null);

  const locations = (
    await Promise.all(
      locationRows.map(async (row) => presentPublicLocation(ctx, row)),
    )
  ).filter((row) => row !== null);

  const serviceAreas = (
    await Promise.all(
      serviceAreaRows.map(async (row) => presentPublicServiceArea(ctx, row)),
    )
  ).filter((row) => row !== null);

  const contactMethods = contactRows
    .filter((row) => row.isPublic && row.status === "active")
    .map((row) => ({
      type: row.type,
      value: row.value,
      isPrimary: row.isPrimary,
      ...(row.sortOrder === undefined ? {} : { sortOrder: row.sortOrder }),
    }));

  return {
    ...presentPublicIdentity(professional),
    professions,
    customProfessions: professional.customProfessions ?? [],
    specialties,
    customSpecialties: professional.customSpecialties ?? [],
    services,
    customServices: professional.customServices ?? [],
    languages,
    customLanguages: professional.customLanguages ?? [],
    locations,
    serviceAreas,
    contactMethods,
  };
}

/**
 * Safe Admin publication-review projection: taxonomy, place, and lifecycle
 * status only. Omits contacts, bios, memberships, Claims, and Verification
 * evidence.
 */
export async function loadProfessionalPublicationReview(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
) {
  const publicProfile = await loadPublicProfessional(ctx, professional);
  return {
    professionalId: professional._id,
    slug: publicProfile.slug,
    displayName: publicProfile.displayName,
    ...(publicProfile.headlineFr === undefined
      ? {}
      : { headlineFr: publicProfile.headlineFr }),
    ...(publicProfile.headlineAr === undefined
      ? {}
      : { headlineAr: publicProfile.headlineAr }),
    ...(publicProfile.headlineEn === undefined
      ? {}
      : { headlineEn: publicProfile.headlineEn }),
    profileStatus: professional.profileStatus,
    verified: professional.verificationStatus === "professional_verified",
    updatedAt: professional.updatedAt,
    professions: publicProfile.professions,
    customProfessions: publicProfile.customProfessions,
    specialties: publicProfile.specialties,
    customSpecialties: publicProfile.customSpecialties,
    services: publicProfile.services,
    locations: publicProfile.locations.map((location) => ({
      isPrimary: location.isPrimary,
      city: location.city,
      region: location.region,
      provincePrefecture: location.provincePrefecture,
    })),
    serviceAreas: publicProfile.serviceAreas.map((area) => ({
      scopeLevel: area.scopeLevel,
      region: area.region,
      ...(area.provincePrefecture === undefined
        ? {}
        : { provincePrefecture: area.provincePrefecture }),
      ...(area.city === undefined ? {} : { city: area.city }),
    })),
  };
}

async function presentPublicLocation(
  ctx: DatabaseCtx,
  row: Doc<"professionalLocations">,
) {
  const location = await ctx.db.get("locations", row.locationId);
  if (location === null || location.status !== "active") return null;
  const [region, provincePrefecture, city, neighborhood] = await Promise.all([
    ctx.db.get("regions", location.regionId),
    ctx.db.get("provincesPrefectures", location.provincePrefectureId),
    ctx.db.get("cities", location.cityId),
    location.neighborhoodId === undefined
      ? Promise.resolve(null)
      : ctx.db.get("neighborhoods", location.neighborhoodId),
  ]);
  if (
    region === null ||
    region.status !== "active" ||
    provincePrefecture === null ||
    provincePrefecture.status !== "active" ||
    city === null ||
    city.status !== "active"
  ) {
    return null;
  }
  if (neighborhood !== null && neighborhood.status !== "active") {
    return null;
  }

  return {
    isPrimary: row.isPrimary,
    addressLine1: location.addressLine1,
    ...(location.addressLine2 === undefined
      ? {}
      : { addressLine2: location.addressLine2 }),
    ...(location.postalCode === undefined
      ? {}
      : { postalCode: location.postalCode }),
    region: geoCatalogName(region),
    provincePrefecture: geoCatalogName(provincePrefecture),
    city: geoCatalogName(city),
    ...(neighborhood === null ? {} : { neighborhood: geoCatalogName(neighborhood) }),
    ...(row.openingHours === undefined ? {} : { openingHours: row.openingHours }),
  };
}

async function presentPublicServiceArea(
  ctx: DatabaseCtx,
  row: Doc<"professionalServiceAreas">,
) {
  const region = await ctx.db.get("regions", row.regionId);
  if (region === null || region.status !== "active") return null;
  const provincePrefecture =
    row.provincePrefectureId === undefined
      ? null
      : await ctx.db.get("provincesPrefectures", row.provincePrefectureId);
  if (
    row.provincePrefectureId !== undefined &&
    (provincePrefecture === null || provincePrefecture.status !== "active")
  ) {
    return null;
  }
  const city =
    row.cityId === undefined ? null : await ctx.db.get("cities", row.cityId);
  if (row.cityId !== undefined && (city === null || city.status !== "active")) {
    return null;
  }
  const neighborhood =
    row.neighborhoodId === undefined
      ? null
      : await ctx.db.get("neighborhoods", row.neighborhoodId);
  if (
    row.neighborhoodId !== undefined &&
    (neighborhood === null || neighborhood.status !== "active")
  ) {
    return null;
  }

  return {
    scopeLevel: row.scopeLevel,
    region: geoCatalogName(region),
    ...(provincePrefecture === null
      ? {}
      : { provincePrefecture: geoCatalogName(provincePrefecture) }),
    ...(city === null ? {} : { city: geoCatalogName(city) }),
    ...(neighborhood === null ? {} : { neighborhood: geoCatalogName(neighborhood) }),
  };
}

export async function listActiveLanguages(ctx: DatabaseCtx) {
  const languages = await ctx.db
    .query("languages")
    .withIndex("by_status", (index) => index.eq("status", "active"))
    .take(MAXIMUM_SPOKEN_LANGUAGES);
  return [...languages].sort(
    (left, right) =>
      (left.sortOrder ?? Number.MAX_SAFE_INTEGER) -
        (right.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
      left.nameFr.localeCompare(right.nameFr, "fr"),
  );
}

export function presentManagedProfessional(professional: Doc<"professionals">) {
  return {
    _id: professional._id,
    slug: professional.slug,
    displayName: professional.displayName,
    ...(professional.firstName === undefined
      ? {}
      : { firstName: professional.firstName }),
    ...(professional.lastName === undefined
      ? {}
      : { lastName: professional.lastName }),
    ...(professional.headlineFr === undefined
      ? {}
      : { headlineFr: professional.headlineFr }),
    ...(professional.headlineAr === undefined
      ? {}
      : { headlineAr: professional.headlineAr }),
    ...(professional.headlineEn === undefined
      ? {}
      : { headlineEn: professional.headlineEn }),
    ...(professional.bioFr === undefined ? {} : { bioFr: professional.bioFr }),
    ...(professional.bioAr === undefined ? {} : { bioAr: professional.bioAr }),
    ...(professional.bioEn === undefined ? {} : { bioEn: professional.bioEn }),
    profileStatus: professional.profileStatus,
    verificationStatus: professional.verificationStatus,
    ...(professional.publishedAt === undefined
      ? {}
      : { publishedAt: professional.publishedAt }),
    ...(professional.customProfessions === undefined
      ? {}
      : { customProfessions: professional.customProfessions }),
    ...(professional.customSpecialties === undefined
      ? {}
      : { customSpecialties: professional.customSpecialties }),
    ...(professional.customServices === undefined
      ? {}
      : { customServices: professional.customServices }),
    ...(professional.customLanguages === undefined
      ? {}
      : { customLanguages: professional.customLanguages }),
    updatedAt: professional.updatedAt,
  };
}

/**
 * Digest of everything an administrator sees before publishing a Professional
 * (S19). `publishProfessional` refuses a stale revision, as Companies do, so
 * content edited after the review was opened is never published unseen.
 */
export async function loadProfessionalPublicationRevision(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
): Promise<string> {
  const publicProfile = await loadPublicProfessional(ctx, professional);
  const reviewedData = JSON.stringify([
    professional._id,
    professional.updatedAt,
    professional.profileStatus,
    professional.verificationStatus,
    professional.displayName,
    professional.headlineFr,
    professional.headlineAr,
    professional.headlineEn,
    professional.bioFr,
    professional.bioAr,
    professional.bioEn,
    publicProfile,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(reviewedData));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
