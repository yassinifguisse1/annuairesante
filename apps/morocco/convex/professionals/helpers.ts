import { assertValidSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  hasPermission,
  requirePermission,
} from "../authorization/helpers";
import {
  geographyError,
  requireCity,
  requireNeighborhood,
  requireProvincePrefecture,
  requireRegion,
  sanitizeAddressLine,
  sanitizeLatitude,
  sanitizeLongitude,
  sanitizePostalCode,
  validateCityHierarchy,
  validateLocationHierarchy,
} from "../geography/helpers";
import {
  requireProfession,
  requireService,
  requireSpecialty,
  taxonomyError,
} from "../taxonomies/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import type {
  ProfessionalContactType,
  ProfessionalMemberRole,
  ServiceAreaScopeLevel,
} from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

export const MAXIMUM_PROFESSIONAL_MEMBERS = 32;
export const MAXIMUM_PROFESSIONAL_PROFESSIONS = 16;
export const MAXIMUM_PROFESSIONAL_SPECIALTIES = 32;
export const MAXIMUM_PROFESSIONAL_SERVICES = 64;
export const MAXIMUM_PROFESSIONAL_LANGUAGES = 16;
export const MAXIMUM_PROFESSIONAL_LOCATIONS = 16;
export const MAXIMUM_PROFESSIONAL_SERVICE_AREAS = 64;
export const MAXIMUM_PROFESSIONAL_CONTACTS = 16;
export const MAXIMUM_SPOKEN_LANGUAGES = 32;
export const MAXIMUM_DISPLAY_NAME_LENGTH = 160;
export const MAXIMUM_HEADLINE_LENGTH = 240;
export const MAXIMUM_BIO_LENGTH = 8_000;
export const MAXIMUM_CONTACT_VALUE_LENGTH = 320;

const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function professionalError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function normalizeText(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ");
}

export function sanitizeProfessionalSlug(value: string): string {
  try {
    return assertValidSlug(value.trim());
  } catch {
    professionalError(
      "INVALID_PROFESSIONAL_SLUG",
      "Slug must be lowercase, ASCII-safe, human-readable, and hyphen-separated.",
    );
  }
}

export function sanitizeDisplayName(value: string): string {
  const name = normalizeText(value);
  if (name.length === 0 || name.length > MAXIMUM_DISPLAY_NAME_LENGTH) {
    professionalError(
      "INVALID_DISPLAY_NAME",
      `displayName must contain between 1 and ${MAXIMUM_DISPLAY_NAME_LENGTH} characters.`,
    );
  }
  return name;
}

export function sanitizeOptionalPersonName(
  value: string | undefined,
  field: string,
): string | undefined {
  if (value === undefined) return undefined;
  const name = normalizeText(value);
  if (name.length === 0) return undefined;
  if (name.length > MAXIMUM_DISPLAY_NAME_LENGTH) {
    professionalError(
      "INVALID_PERSON_NAME",
      `${field} must contain at most ${MAXIMUM_DISPLAY_NAME_LENGTH} characters.`,
    );
  }
  return name;
}

export function sanitizeOptionalNarrative(
  value: string | undefined,
  field: string,
  maximumLength: number,
): string | undefined {
  if (value === undefined) return undefined;
  const text = value.trim();
  if (text.length === 0) return undefined;
  if (text.length > maximumLength) {
    professionalError(
      "INVALID_PROFILE_CONTENT",
      `${field} must contain at most ${maximumLength} characters.`,
    );
  }
  return text;
}

export function sanitizeContactValue(
  type: ProfessionalContactType,
  value: string,
): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAXIMUM_CONTACT_VALUE_LENGTH) {
    professionalError(
      "INVALID_CONTACT_VALUE",
      `${type} must contain between 1 and ${MAXIMUM_CONTACT_VALUE_LENGTH} characters.`,
    );
  }

  if (type === "phone" || type === "whatsapp") {
    if (!PHONE_PATTERN.test(trimmed)) {
      professionalError(
        "INVALID_PHONE",
        "Phone and WhatsApp numbers must use international E.164 format.",
      );
    }
    return trimmed;
  }

  if (type === "email") {
    if (!EMAIL_PATTERN.test(trimmed) || trimmed.includes(" ")) {
      professionalError("INVALID_EMAIL", "Email address is not valid.");
    }
    return trimmed;
  }

  return sanitizeWebsiteUrl(trimmed);
}

export function sanitizeWebsiteUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    professionalError(
      "INVALID_WEBSITE_URL",
      "Website must be a valid HTTP or HTTPS URL.",
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    professionalError(
      "UNSAFE_WEBSITE_URL",
      "Website URLs must use http or https. Unsafe schemes are rejected.",
    );
  }
  if (parsed.username !== "" || parsed.password !== "") {
    professionalError(
      "UNSAFE_WEBSITE_URL",
      "Website URLs must not include credentials.",
    );
  }

  return parsed.toString();
}

export async function requireProfessional(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
): Promise<Doc<"professionals">> {
  const professional = await ctx.db.get("professionals", professionalId);
  if (professional === null) {
    professionalError("PROFESSIONAL_NOT_FOUND", "Professional was not found.");
  }
  return professional;
}

export async function requireLanguage(
  ctx: DatabaseCtx,
  languageId: Id<"languages">,
): Promise<Doc<"languages">> {
  const language = await ctx.db.get("languages", languageId);
  if (language === null) {
    professionalError("LANGUAGE_NOT_FOUND", "Language was not found.");
  }
  return language;
}

export async function requireActiveLanguage(
  ctx: DatabaseCtx,
  languageId: Id<"languages">,
): Promise<Doc<"languages">> {
  const language = await requireLanguage(ctx, languageId);
  if (language.status !== "active") {
    professionalError(
      "INACTIVE_LANGUAGE",
      "Only active spoken languages can be assigned.",
    );
  }
  return language;
}

export async function ensureUniqueProfessionalSlug(
  ctx: DatabaseCtx,
  slug: string,
  excludingId?: Id<"professionals">,
) {
  const existing = await ctx.db
    .query("professionals")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  if (existing !== null && existing._id !== excludingId) {
    professionalError(
      "DUPLICATE_PROFESSIONAL_SLUG",
      "Professional slug is already in use.",
    );
  }
}

export async function listActiveMemberships(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const memberships = await ctx.db
    .query("professionalMembers")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_MEMBERS + 1);
  if (memberships.length > MAXIMUM_PROFESSIONAL_MEMBERS) {
    professionalError(
      "PROFESSIONAL_MEMBER_LIMIT",
      "This Professional has too many memberships.",
    );
  }
  return memberships;
}

export async function findMembership(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  countryUserId: Id<"countryUsers">,
) {
  return await ctx.db
    .query("professionalMembers")
    .withIndex("by_professional_and_user", (index) =>
      index.eq("professionalId", professionalId).eq("countryUserId", countryUserId),
    )
    .unique();
}

export async function countActiveOwners(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const owners = await ctx.db
    .query("professionalMembers")
    .withIndex("by_professional_and_role", (index) =>
      index.eq("professionalId", professionalId).eq("role", "owner"),
    )
    .take(MAXIMUM_PROFESSIONAL_MEMBERS + 1);
  return owners.filter((membership) => membership.status === "active").length;
}

export async function requireProfessionalMember(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findMembership(
    ctx,
    professionalId,
    countryUser._id,
  );
  if (membership === null || membership.status !== "active") {
    professionalError(
      "PROFESSIONAL_MEMBER_REQUIRED",
      "An active Professional membership is required.",
    );
  }
  return { countryUser, membership };
}

export async function requireProfessionalOwner(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const { countryUser, membership } = await requireProfessionalMember(
    ctx,
    professionalId,
  );
  if (membership.role !== "owner") {
    professionalError(
      "PROFESSIONAL_OWNER_REQUIRED",
      "An active Professional owner membership is required.",
    );
  }
  return { countryUser, membership };
}

export async function requireProfessionalManageAccess(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  await requireProfessional(ctx, professionalId);
  const countryUser = await requireActiveCountryUser(ctx);
  if (await hasPermission(ctx, countryUser._id, "professionals.manage")) {
    return { countryUser, via: "admin" as const, membership: null };
  }

  const membership = await findMembership(
    ctx,
    professionalId,
    countryUser._id,
  );
  if (
    membership !== null &&
    membership.status === "active" &&
    (membership.role === "owner" || membership.role === "manager")
  ) {
    return { countryUser, via: "member" as const, membership };
  }

  professionalError(
    "FORBIDDEN",
    "You do not have permission to manage this Professional.",
  );
}

export async function requireProfessionalAdmin(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "professionals.manage");
}

export async function requireProfessionalPublisher(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "professionals.publish");
}

export async function requireProfessionalMembersAdmin(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "professionals.members.manage");
}

export async function findProfessionAssignment(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  professionId: Id<"professions">,
) {
  return await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional_and_profession", (index) =>
      index.eq("professionalId", professionalId).eq("professionId", professionId),
    )
    .unique();
}

export async function requireActiveProfessionalProfession(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  professionId: Id<"professions">,
) {
  const assignment = await findProfessionAssignment(
    ctx,
    professionalId,
    professionId,
  );
  if (assignment === null || assignment.status !== "active") {
    professionalError(
      "PROFESSION_NOT_ASSIGNED",
      "The Professional does not have this profession as an active assignment.",
    );
  }
  return assignment;
}

export async function clearOtherPrimaryProfessions(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  keepId: Id<"professionalProfessions">,
) {
  const assignments = await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_PROFESSIONS + 1);
  const now = Date.now();
  for (const assignment of assignments) {
    if (assignment._id !== keepId && assignment.isPrimary) {
      await ctx.db.patch("professionalProfessions", assignment._id, {
        isPrimary: false,
        updatedAt: now,
      });
    }
  }
}

export async function clearOtherPrimaryLocations(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  keepId: Id<"professionalLocations">,
) {
  const assignments = await ctx.db
    .query("professionalLocations")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_LOCATIONS + 1);
  const now = Date.now();
  for (const assignment of assignments) {
    if (assignment._id !== keepId && assignment.isPrimary) {
      await ctx.db.patch("professionalLocations", assignment._id, {
        isPrimary: false,
        updatedAt: now,
      });
    }
  }
}

export async function clearOtherPrimaryContacts(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  type: ProfessionalContactType,
  keepId: Id<"professionalContactMethods">,
) {
  const contacts = await ctx.db
    .query("professionalContactMethods")
    .withIndex("by_professional_and_type", (index) =>
      index.eq("professionalId", professionalId).eq("type", type),
    )
    .take(MAXIMUM_PROFESSIONAL_CONTACTS + 1);
  const now = Date.now();
  for (const contact of contacts) {
    if (
      contact._id !== keepId &&
      contact.status === "active" &&
      contact.isPrimary
    ) {
      await ctx.db.patch("professionalContactMethods", contact._id, {
        isPrimary: false,
        updatedAt: now,
      });
    }
  }
}

export async function assertProfessionHasNoActiveSpecialties(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  professionId: Id<"professions">,
) {
  const dependents = await ctx.db
    .query("professionalSpecialties")
    .withIndex("by_professional_and_profession", (index) =>
      index.eq("professionalId", professionalId).eq("professionId", professionId),
    )
    .take(MAXIMUM_PROFESSIONAL_SPECIALTIES + 1);
  if (dependents.some((row) => row.status === "active")) {
    professionalError(
      "ACTIVE_SPECIALTY_DEPENDENTS",
      "Remove or archive specialties that depend on this profession first.",
    );
  }
}

export async function requireCompatibleProfessionSpecialty(
  ctx: DatabaseCtx,
  professionId: Id<"professions">,
  specialtyId: Id<"specialties">,
) {
  const [profession, specialty] = await Promise.all([
    requireProfession(ctx, professionId),
    requireSpecialty(ctx, specialtyId),
  ]);
  if (profession.status !== "active") {
    taxonomyError(
      "INACTIVE_PROFESSION",
      "Only an active profession can receive a Professional specialty.",
    );
  }
  if (specialty.status !== "active") {
    taxonomyError(
      "INACTIVE_SPECIALTY",
      "Only an active specialty can be assigned to a Professional.",
    );
  }

  const canonical = await ctx.db
    .query("professionSpecialties")
    .withIndex("by_profession_and_specialty", (index) =>
      index.eq("professionId", professionId).eq("specialtyId", specialtyId),
    )
    .unique();
  if (canonical === null) {
    professionalError(
      "INCOMPATIBLE_SPECIALTY",
      "This specialty is not compatible with the assigned profession.",
    );
  }
  if (canonical.status !== "active") {
    professionalError(
      "INACTIVE_PROFESSION_SPECIALTY",
      "The canonical profession-specialty relationship is not active.",
    );
  }
  return { profession, specialty, canonical };
}

export async function requireAssignableService(
  ctx: DatabaseCtx,
  serviceId: Id<"services">,
) {
  const service = await requireService(ctx, serviceId);
  if (service.status !== "active") {
    taxonomyError(
      "INACTIVE_SERVICE",
      "Only an active service can be assigned to a Professional.",
    );
  }
  const category = await ctx.db.get(
    "serviceCategories",
    service.serviceCategoryId,
  );
  if (category === null || category.status !== "active") {
    taxonomyError(
      "INACTIVE_SERVICE_CATEGORY",
      "An active service requires an active service category.",
    );
  }
  return service;
}

export async function validateServiceAreaHierarchy(
  ctx: DatabaseCtx,
  args: {
    scopeLevel: ServiceAreaScopeLevel;
    regionId: Id<"regions">;
    provincePrefectureId?: Id<"provincesPrefectures">;
    cityId?: Id<"cities">;
    neighborhoodId?: Id<"neighborhoods">;
  },
) {
  const region = await requireRegion(ctx, args.regionId);
  if (region.status !== "active") {
    geographyError(
      "INACTIVE_GEOGRAPHY",
      "Service areas require an active region.",
    );
  }

  if (args.scopeLevel === "region") {
    if (
      args.provincePrefectureId !== undefined ||
      args.cityId !== undefined ||
      args.neighborhoodId !== undefined
    ) {
      professionalError(
        "INVALID_SERVICE_AREA_SCOPE",
        "A region service area must not include child geography IDs.",
      );
    }
    return { region };
  }

  if (args.provincePrefectureId === undefined) {
    professionalError(
      "INVALID_SERVICE_AREA_SCOPE",
      "This service area scope requires a province or prefecture.",
    );
  }
  const provincePrefecture = await requireProvincePrefecture(
    ctx,
    args.provincePrefectureId,
  );
  await validateCityHierarchy(ctx, {
    regionId: args.regionId,
    provincePrefectureId: args.provincePrefectureId,
    status: "active",
  });

  if (args.scopeLevel === "province_prefecture") {
    if (args.cityId !== undefined || args.neighborhoodId !== undefined) {
      professionalError(
        "INVALID_SERVICE_AREA_SCOPE",
        "A province or prefecture service area must not include city or neighborhood IDs.",
      );
    }
    return { region, provincePrefecture };
  }

  if (args.cityId === undefined) {
    professionalError(
      "INVALID_SERVICE_AREA_SCOPE",
      "This service area scope requires a city.",
    );
  }
  await validateLocationHierarchy(ctx, {
    regionId: args.regionId,
    provincePrefectureId: args.provincePrefectureId,
    cityId: args.cityId,
    ...(args.neighborhoodId === undefined
      ? {}
      : { neighborhoodId: args.neighborhoodId }),
    status: "active",
  });

  if (args.scopeLevel === "city" && args.neighborhoodId !== undefined) {
    professionalError(
      "INVALID_SERVICE_AREA_SCOPE",
      "A city service area must not include a neighborhood ID.",
    );
  }
  if (args.scopeLevel === "neighborhood" && args.neighborhoodId === undefined) {
    professionalError(
      "INVALID_SERVICE_AREA_SCOPE",
      "A neighborhood service area requires a neighborhood ID.",
    );
  }

  return {
    region,
    provincePrefecture,
    city: await requireCity(ctx, args.cityId),
    neighborhood:
      args.neighborhoodId === undefined
        ? null
        : await requireNeighborhood(ctx, args.neighborhoodId),
  };
}

function serviceAreaIdentity(
  row: Pick<
    Doc<"professionalServiceAreas">,
    | "scopeLevel"
    | "regionId"
    | "provincePrefectureId"
    | "cityId"
    | "neighborhoodId"
  >,
) {
  return [
    row.scopeLevel,
    row.regionId,
    row.provincePrefectureId ?? "",
    row.cityId ?? "",
    row.neighborhoodId ?? "",
  ].join(":");
}

export async function findDuplicateServiceArea(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  identity: {
    scopeLevel: ServiceAreaScopeLevel;
    regionId: Id<"regions">;
    provincePrefectureId?: Id<"provincesPrefectures">;
    cityId?: Id<"cities">;
    neighborhoodId?: Id<"neighborhoods">;
  },
) {
  const existing = await ctx.db
    .query("professionalServiceAreas")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS + 1);
  const target = serviceAreaIdentity(identity);
  return (
    existing.find((row) => serviceAreaIdentity(row) === target) ?? null
  );
}

export async function insertPhysicalLocation(
  ctx: MutationCtx,
  args: {
    regionId: Id<"regions">;
    provincePrefectureId: Id<"provincesPrefectures">;
    cityId: Id<"cities">;
    neighborhoodId?: Id<"neighborhoods">;
    addressLine1: string;
    addressLine2?: string;
    postalCode?: string;
    latitude?: number;
    longitude?: number;
  },
) {
  await validateLocationHierarchy(ctx, { ...args, status: "active" });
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
    status: "active",
    updatedAt: Date.now(),
  });
}

export function assertMemberRole(role: ProfessionalMemberRole) {
  if (role !== "owner" && role !== "manager") {
    professionalError("INVALID_MEMBER_ROLE", "Unsupported membership role.");
  }
}

export async function assertNotRemovingLastOwner(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  membership: Doc<"professionalMembers">,
  nextRole?: ProfessionalMemberRole,
  nextStatus?: "active" | "archived",
) {
  const remainingOwner =
    membership.role === "owner" && membership.status === "active";
  if (!remainingOwner) return;

  const demoting =
    nextRole === "manager" || nextStatus === "archived";
  if (!demoting) return;

  if ((await countActiveOwners(ctx, professionalId)) <= 1) {
    professionalError(
      "LAST_PROFESSIONAL_OWNER",
      "The final active Professional owner cannot be removed or demoted.",
    );
  }
}
