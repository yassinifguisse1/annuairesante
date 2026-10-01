import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { companiesCurrent, professionalsCurrent } from "../adminAnalytics/aggregates";
import { MAX_AFFILIATIONS_PER_ENTITY } from "../affiliations/helpers";
import { hasPermission, requirePermission } from "../authorization/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import {
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_EQUIPMENT,
  MAXIMUM_COMPANY_SERVICES,
} from "../companies/helpers";
import { loadPublicCompany } from "../companies/present";
import {
  MAXIMUM_PROFESSIONAL_CONTACTS,
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICES,
} from "../professionals/helpers";
import { loadPublicProfessional } from "../professionals/present";
import {
  MAXIMUM_ADMIN_PROVIDER_PAGE_SIZE,
  MAXIMUM_ADMIN_PROVIDER_SEARCH_LENGTH,
  type AdminCompanyDetail,
  type AdminCompanyInventoryRow,
  type AdminProfessionalDetail,
  type AdminProfessionalInventoryRow,
} from "./validators";

type DatabaseCtx = QueryCtx;

export async function requireProviderInventoryReader(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "admin.providers.review");
}

export async function getProviderManagementCapabilities(ctx: DatabaseCtx) {
  const countryUser = await requireActiveCountryUser(ctx);
  const [canReadInventory, canPublishProfessionals, canPublishCompanies, canReviewVerification] =
    await Promise.all([
      hasPermission(ctx, countryUser._id, "admin.providers.review"),
      hasPermission(ctx, countryUser._id, "professionals.publish"),
      hasPermission(ctx, countryUser._id, "companies.publish"),
      hasPermission(ctx, countryUser._id, "admin.verification.review"),
    ]);
  if (!canReadInventory && !canPublishProfessionals) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Admin Provider Management access is required.",
    });
  }
  return {
    displayName: countryUser.displayName,
    canReadInventory,
    canPublishProfessionals,
    canPublishCompanies,
    canReviewVerification,
  };
}

export function assertAdminProviderPageSize(paginationOpts: { numItems: number }) {
  if (
    !Number.isSafeInteger(paginationOpts.numItems) ||
    paginationOpts.numItems < 1 ||
    paginationOpts.numItems > MAXIMUM_ADMIN_PROVIDER_PAGE_SIZE
  ) {
    throw new ConvexError({
      code: "INVALID_PAGINATION",
      message: `Admin Provider pages must request between 1 and ${MAXIMUM_ADMIN_PROVIDER_PAGE_SIZE} items.`,
    });
  }
}

export function normalizeAdminSearch(value: string | undefined) {
  if (value === undefined) return undefined;
  const search = value.trim();
  if (search.length === 0) return undefined;
  if (search.length < 2 || search.length > MAXIMUM_ADMIN_PROVIDER_SEARCH_LENGTH) {
    throw new ConvexError({
      code: "INVALID_SEARCH",
      message: `Admin Provider search must be between 2 and ${MAXIMUM_ADMIN_PROVIDER_SEARCH_LENGTH} characters.`,
    });
  }
  return search;
}

function searchIndexSeed(value: string) {
  const tokens = value
    .normalize("NFKC")
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);
  return tokens[0] ?? value;
}

export function displayNameMatchesSearch(displayName: string, value: string) {
  const normalizedName = displayName.normalize("NFKC").toLowerCase();
  return value
    .normalize("NFKC")
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean)
    .every((term) => normalizedName.includes(term));
}

export function searchSeed(value: string) {
  return searchIndexSeed(value);
}

function keyedCatalog(record: {
  key: string;
  slug: string;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
}) {
  return {
    key: record.key,
    slug: record.slug,
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

function geoName(record: {
  slug: string;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
}) {
  return {
    slug: record.slug,
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

async function presentPrimaryCityFromLocation(
  ctx: DatabaseCtx,
  locationId: Id<"locations">,
) {
  const location = await ctx.db.get("locations", locationId);
  if (location === null || location.status !== "active") return null;
  const city = await ctx.db.get("cities", location.cityId);
  if (city === null || city.status !== "active") return null;
  return geoName(city);
}

export async function presentAdminProfessionalInventoryRow(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
): Promise<AdminProfessionalInventoryRow> {
  const [professionRows, locationRows, serviceRows, contactRows] = await Promise.all([
    ctx.db
      .query("professionalProfessions")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_PROFESSIONS),
    ctx.db
      .query("professionalLocations")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_LOCATIONS),
    ctx.db
      .query("professionalServices")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_SERVICES),
    ctx.db
      .query("professionalContactMethods")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professional._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_CONTACTS),
  ]);

  const primaryProfessionRow =
    professionRows.find((row) => row.isPrimary) ?? professionRows[0];
  const profession =
    primaryProfessionRow === undefined
      ? null
      : await ctx.db.get("professions", primaryProfessionRow.professionId);
  const primaryLocationRow =
    locationRows.find((row) => row.isPrimary) ?? locationRows[0];

  return {
    id: professional._id,
    slug: professional.slug,
    displayName: professional.displayName,
    profileStatus: professional.profileStatus,
    verificationStatus: professional.verificationStatus,
    profession:
      profession === null || profession === undefined || profession.status !== "active"
        ? null
        : keyedCatalog(profession),
    primaryCity:
      primaryLocationRow === undefined
        ? null
        : await presentPrimaryCityFromLocation(ctx, primaryLocationRow.locationId),
    servicesCount: serviceRows.length,
    contactChannels: {
      hasPublicEmail: contactRows.some(
        (row) => row.isPublic && (row.type === "email"),
      ),
      hasPublicPhone: contactRows.some(
        (row) => row.isPublic && (row.type === "phone" || row.type === "whatsapp"),
      ),
    },
    createdAt: professional._creationTime,
    updatedAt: professional.updatedAt,
    isPubliclyListed: professional.profileStatus === "published",
  };
}

export async function presentAdminCompanyInventoryRow(
  ctx: DatabaseCtx,
  company: Doc<"companies">,
): Promise<AdminCompanyInventoryRow> {
  const [categoryRows, branchRows, serviceRows, equipmentRows] = await Promise.all([
    ctx.db
      .query("companyCategoryLinks")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_CATEGORIES),
    ctx.db
      .query("companyBranches")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_BRANCHES),
    ctx.db
      .query("companyServices")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_SERVICES),
    ctx.db
      .query("companyEquipment")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_EQUIPMENT),
  ]);

  const primaryCategoryRow =
    categoryRows.find((row) => row.isPrimary) ?? categoryRows[0];
  const category =
    primaryCategoryRow === undefined
      ? null
      : await ctx.db.get("companyCategories", primaryCategoryRow.companyCategoryId);
  const primaryBranch = branchRows.find((row) => row.isPrimary) ?? branchRows[0];

  return {
    id: company._id,
    slug: company.slug,
    displayName: company.displayName,
    profileStatus: company.profileStatus,
    verificationStatus: company.verificationStatus,
    primaryCategory:
      category === null || category === undefined || category.status !== "active"
        ? null
        : keyedCatalog(category),
    primaryCity:
      primaryBranch === undefined
        ? null
        : await presentPrimaryCityFromLocation(ctx, primaryBranch.locationId),
    branchesCount: branchRows.length,
    servicesCount: serviceRows.length,
    equipmentCount: equipmentRows.length,
    createdAt: company._creationTime,
    updatedAt: company.updatedAt,
    isPubliclyListed: company.profileStatus === "published",
  };
}

async function loadActiveAffiliations(
  ctx: DatabaseCtx,
  side: { professionalId: Id<"professionals"> } | { companyId: Id<"companies"> },
) {
  const rows =
    "professionalId" in side
      ? await ctx.db
          .query("professionalCompanyAffiliations")
          .withIndex("by_professional_and_status", (index) =>
            index.eq("professionalId", side.professionalId).eq("status", "active"),
          )
          .take(MAX_AFFILIATIONS_PER_ENTITY)
      : await ctx.db
          .query("professionalCompanyAffiliations")
          .withIndex("by_company_and_status", (index) =>
            index.eq("companyId", side.companyId).eq("status", "active"),
          )
          .take(MAX_AFFILIATIONS_PER_ENTITY);

  const presented = await Promise.all(
    rows.map(async (row) => {
      const counterpart =
        "professionalId" in side
          ? await ctx.db.get("companies", row.companyId)
          : await ctx.db.get("professionals", row.professionalId);
      if (counterpart === null) return null;
      return {
        slug: counterpart.slug,
        displayName: counterpart.displayName,
        status: "active" as const,
      };
    }),
  );
  return presented.filter((row) => row !== null);
}

export async function presentAdminProfessionalDetail(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
): Promise<AdminProfessionalDetail> {
  const [publicProfile, affiliations] = await Promise.all([
    loadPublicProfessional(ctx, professional),
    loadActiveAffiliations(ctx, { professionalId: professional._id }),
  ]);
  return {
    id: professional._id,
    slug: publicProfile.slug,
    displayName: publicProfile.displayName,
    ...(publicProfile.headlineFr === undefined ? {} : { headlineFr: publicProfile.headlineFr }),
    ...(publicProfile.headlineAr === undefined ? {} : { headlineAr: publicProfile.headlineAr }),
    ...(publicProfile.headlineEn === undefined ? {} : { headlineEn: publicProfile.headlineEn }),
    profileStatus: professional.profileStatus,
    verificationStatus: professional.verificationStatus,
    createdAt: professional._creationTime,
    updatedAt: professional.updatedAt,
    ...(professional.publishedAt === undefined ? {} : { publishedAt: professional.publishedAt }),
    isPubliclyListed: professional.profileStatus === "published",
    professions: publicProfile.professions,
    specialties: publicProfile.specialties,
    services: publicProfile.services,
    languages: publicProfile.languages,
    locations: publicProfile.locations,
    serviceAreas: publicProfile.serviceAreas,
    contacts: publicProfile.contactMethods.map((contact) => ({
      type: contact.type,
      value: contact.value,
      isPrimary: contact.isPrimary,
    })),
    affiliations,
  };
}

export async function presentAdminCompanyDetail(
  ctx: DatabaseCtx,
  company: Doc<"companies">,
): Promise<AdminCompanyDetail> {
  const [publicProfile, affiliations, branchRows] = await Promise.all([
    loadPublicCompany(ctx, company),
    loadActiveAffiliations(ctx, { companyId: company._id }),
    ctx.db
      .query("companyBranches")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_BRANCHES),
  ]);

  const branches = await Promise.all(
    branchRows.map(async (row) => {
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
      return {
        ...(row.branchLabel === undefined ? {} : { branchLabel: row.branchLabel }),
        isPrimary: row.isPrimary,
        isPublic: row.isPublic,
        location: {
          isPrimary: row.isPrimary,
          addressLine1: location.addressLine1,
          ...(location.addressLine2 === undefined ? {} : { addressLine2: location.addressLine2 }),
          ...(location.postalCode === undefined ? {} : { postalCode: location.postalCode }),
          city: geoName(city),
          region: geoName(region),
          provincePrefecture: geoName(provincePrefecture),
          ...(neighborhood === null || neighborhood.status !== "active"
            ? {}
            : { neighborhood: geoName(neighborhood) }),
        },
      };
    }),
  );

  return {
    id: company._id,
    slug: publicProfile.slug,
    displayName: publicProfile.displayName,
    ...(publicProfile.headlineFr === undefined ? {} : { headlineFr: publicProfile.headlineFr }),
    ...(publicProfile.headlineAr === undefined ? {} : { headlineAr: publicProfile.headlineAr }),
    ...(publicProfile.headlineEn === undefined ? {} : { headlineEn: publicProfile.headlineEn }),
    profileStatus: company.profileStatus,
    verificationStatus: company.verificationStatus,
    createdAt: company._creationTime,
    updatedAt: company.updatedAt,
    ...(company.publishedAt === undefined ? {} : { publishedAt: company.publishedAt }),
    isPubliclyListed: company.profileStatus === "published",
    categories: publicProfile.categories,
    services: publicProfile.services,
    equipment: publicProfile.equipment,
    branches: branches.filter((row) => row !== null),
    serviceAreas: publicProfile.serviceAreas,
    contacts: publicProfile.contactMethods.map((contact) => ({
      type: contact.type,
      value: contact.value,
      isPrimary: contact.isPrimary,
    })),
    affiliations,
  };
}

export async function countAdminProviders(ctx: DatabaseCtx) {
  const [professionals, companies] = await Promise.all([
    professionalsCurrent.count(ctx),
    companiesCurrent.count(ctx),
  ]);
  return { professionals, companies };
}
