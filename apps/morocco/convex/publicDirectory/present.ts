import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  MAX_AFFILIATIONS_PER_ENTITY,
  MAX_BRANCH_LINKS_PER_AFFILIATION,
} from "../affiliations/helpers";
import {
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_EQUIPMENT,
  MAXIMUM_COMPANY_SERVICE_AREAS,
} from "../companies/helpers";
import { loadPublicCompany } from "../companies/present";
import { presentProfileImage } from "../listingMedia/helpers";
import { getLocalizedName, type AppLocale } from "../localization";
import { presentOpeningHours } from "../openingHours/helpers";
import {
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICE_AREAS,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
} from "../professionals/helpers";
import { loadPublicProfessional } from "../professionals/present";
import { isSafeProviderContactValue } from "../providers/contactValidation";
import { applicableProfessionalRegistrationKeys } from "../providers/registration";
import type { ProfessionalRegistrationKey } from "../providers/registrationValidators";
import type {
  PublicCompanyCard,
  PublicCompanyProfile,
  PublicProfessionalCard,
  PublicProfessionalProfile,
} from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;
type LocalizedSource = {
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};
type KeyedSource = LocalizedSource & { key: string; slug: string };
type GeographySource = LocalizedSource & { slug: string };

const CARD_SERVICE_LIMIT = 3;
const CARD_EQUIPMENT_LIMIT = 4;

function localizedNarrative(
  record: object,
  locale: AppLocale,
  keys: { fr: string; ar: string; en: string },
) {
  const value = (record as Record<string, unknown>)[keys[locale]];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function catalogItem(record: KeyedSource, locale: AppLocale) {
  return {
    key: record.key,
    slug: record.slug,
    name: getLocalizedName(record, locale),
  };
}

function geographyItem(record: GeographySource, locale: AppLocale) {
  return {
    slug: record.slug,
    name: getLocalizedName(record, locale),
  };
}

function contactMethod(record: {
  type: "phone" | "whatsapp" | "email" | "website";
  value: string;
  isPrimary: boolean;
}) {
  return {
    type: record.type,
    value: record.value,
    isPrimary: record.isPrimary,
  };
}

function publicLocation(
  location: {
    isPrimary?: boolean;
    addressLine1: string;
    addressLine2?: string;
    postalCode?: string;
    region: GeographySource;
    provincePrefecture: GeographySource;
    city: GeographySource;
    neighborhood?: GeographySource;
  },
  locale: AppLocale,
) {
  return {
    isPrimary: location.isPrimary ?? false,
    addressLine1: location.addressLine1,
    ...(location.addressLine2 === undefined
      ? {}
      : { addressLine2: location.addressLine2 }),
    ...(location.postalCode === undefined
      ? {}
      : { postalCode: location.postalCode }),
    region: geographyItem(location.region, locale),
    provincePrefecture: geographyItem(location.provincePrefecture, locale),
    city: geographyItem(location.city, locale),
    ...(location.neighborhood === undefined
      ? {}
      : { neighborhood: geographyItem(location.neighborhood, locale) }),
  };
}

function publicServiceArea(
  area: {
    scopeLevel: "region" | "province_prefecture" | "city" | "neighborhood";
    region: GeographySource;
    provincePrefecture?: GeographySource;
    city?: GeographySource;
    neighborhood?: GeographySource;
  },
  locale: AppLocale,
) {
  return {
    scopeLevel: area.scopeLevel,
    region: geographyItem(area.region, locale),
    ...(area.provincePrefecture === undefined
      ? {}
      : {
          provincePrefecture: geographyItem(area.provincePrefecture, locale),
        }),
    ...(area.city === undefined
      ? {}
      : { city: geographyItem(area.city, locale) }),
    ...(area.neighborhood === undefined
      ? {}
      : { neighborhood: geographyItem(area.neighborhood, locale) }),
  };
}

async function publicBranchesForAffiliation(
  ctx: DatabaseCtx,
  affiliationId: Id<"professionalCompanyAffiliations">,
) {
  const links = await ctx.db
    .query("professionalAffiliationBranches")
    .withIndex("by_affiliation_and_status", (query) =>
      query.eq("affiliationId", affiliationId).eq("status", "active"),
    )
    .take(MAX_BRANCH_LINKS_PER_AFFILIATION);
  const branches = await Promise.all(
    links.map((link) => ctx.db.get("companyBranches", link.branchId)),
  );
  return branches.flatMap((branch) =>
    branch !== null && branch.status === "active" && branch.isPublic
      ? [
          {
            ...(branch.branchLabel === undefined
              ? {}
              : { branchLabel: branch.branchLabel }),
            isPrimary: branch.isPrimary,
          },
        ]
      : [],
  );
}

async function companyAffiliationsForProfessional(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const rows = await ctx.db
    .query("professionalCompanyAffiliations")
    .withIndex("by_professional_and_status", (query) =>
      query.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAX_AFFILIATIONS_PER_ENTITY);
  const affiliations = await Promise.all(
    rows.map(async (row) => {
      const company = await ctx.db.get("companies", row.companyId);
      if (company === null || company.profileStatus !== "published") return null;
      return {
        slug: company.slug,
        displayName: company.displayName,
        branches: await publicBranchesForAffiliation(ctx, row._id),
      };
    }),
  );
  return affiliations.filter((row) => row !== null);
}

async function professionalAffiliationsForCompany(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const rows = await ctx.db
    .query("professionalCompanyAffiliations")
    .withIndex("by_company_and_status", (query) =>
      query.eq("companyId", companyId).eq("status", "active"),
    )
    .take(MAX_AFFILIATIONS_PER_ENTITY);
  const affiliations = await Promise.all(
    rows.map(async (row) => {
      const professional = await ctx.db.get("professionals", row.professionalId);
      if (
        professional === null ||
        professional.profileStatus !== "published"
      ) {
        return null;
      }
      return {
        slug: professional.slug,
        displayName: professional.displayName,
        branches: await publicBranchesForAffiliation(ctx, row._id),
      };
    }),
  );
  return affiliations.filter((row) => row !== null);
}

/** Hides a stored number whose profession no longer uses it. */
function publicProfessionalRegistration(
  professional: Doc<"professionals">,
  applicable: ProfessionalRegistrationKey[],
) {
  return {
    applicable,
    inpe: applicable.includes("inpe") ? (professional.inpe ?? null) : null,
    ordreNumber: applicable.includes("ordreNumber")
      ? (professional.ordreNumber ?? null)
      : null,
  };
}

export async function loadPublicProfessionalProfile(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
  locale: AppLocale,
): Promise<PublicProfessionalProfile> {
  const [source, affiliations] = await Promise.all([
    loadPublicProfessional(ctx, professional),
    companyAffiliationsForProfessional(ctx, professional._id),
  ]);
  return {
    slug: source.slug,
    displayName: source.displayName,
    headline: localizedNarrative(source, locale, {
      fr: "headlineFr",
      ar: "headlineAr",
      en: "headlineEn",
    }),
    bio: localizedNarrative(source, locale, {
      fr: "bioFr",
      ar: "bioAr",
      en: "bioEn",
    }),
    consultationFee: professional.consultationFee ?? null,
    registration: publicProfessionalRegistration(
      professional,
      await applicableProfessionalRegistrationKeys(ctx, professional._id),
    ),
    verified: professional.verificationStatus === "professional_verified",
    professions: source.professions.map((item) => ({
      ...catalogItem(item, locale),
      isPrimary: item.isPrimary,
    })),
    customProfessions: source.customProfessions,
    specialties: source.specialties.map((item) => ({
      ...catalogItem(item, locale),
      isPrimary: item.isPrimary,
    })),
    customSpecialties: source.customSpecialties,
    services: source.services.map((item) => catalogItem(item, locale)),
    customServices: source.customServices,
    languages: source.languages.map((item) => catalogItem(item, locale)),
    customLanguages: source.customLanguages,
    locations: source.locations.map((item) => ({
      ...publicLocation(item, locale),
      openingHours: presentOpeningHours(item.openingHours ?? professional.openingHours, locale),
    })),
    serviceAreas: source.serviceAreas.map((item) =>
      publicServiceArea(item, locale),
    ),
    contactMethods: source.contactMethods
      .filter((item) => isSafeProviderContactValue(item.type, item.value))
      .map(contactMethod),
    affiliations,
    profileImage: await presentProfileImage(ctx, professional.profileImage),
    openingHours: presentOpeningHours(professional.openingHours, locale),
  };
}

export async function loadPublicCompanyProfile(
  ctx: DatabaseCtx,
  company: Doc<"companies">,
  locale: AppLocale,
): Promise<PublicCompanyProfile> {
  const [source, affiliations] = await Promise.all([
    loadPublicCompany(ctx, company),
    professionalAffiliationsForCompany(ctx, company._id),
  ]);
  return {
    slug: source.slug,
    displayName: source.displayName,
    headline: localizedNarrative(source, locale, {
      fr: "headlineFr",
      ar: "headlineAr",
      en: "headlineEn",
    }),
    description: localizedNarrative(source, locale, {
      fr: "descriptionFr",
      ar: "descriptionAr",
      en: "descriptionEn",
    }),
    registration: {
      ice: company.ice ?? null,
      rcNumber: company.rcNumber ?? null,
    },
    verified: company.verificationStatus === "company_verified",
    categories: source.categories.map((item) => ({
      ...catalogItem(item, locale),
      isPrimary: item.isPrimary,
    })),
    services: source.services.map((item) => catalogItem(item, locale)),
    equipment: source.equipment.map((item) => ({
      ...catalogItem(item, locale),
      offersSale: item.offersSale,
      offersRental: item.offersRental,
      offersDelivery: item.offersDelivery,
      offersInstallation: item.offersInstallation,
      offersMaintenance: item.offersMaintenance,
    })),
    contactMethods: source.contactMethods
      .filter((item) => isSafeProviderContactValue(item.type, item.value))
      .map(contactMethod),
    branches: source.branches.map((branch) => ({
      ...(branch.branchLabel === undefined
        ? {}
        : { branchLabel: branch.branchLabel }),
      isPrimary: branch.isPrimary,
      location: {
        ...publicLocation({ ...branch.location, isPrimary: branch.isPrimary }, locale),
        openingHours: presentOpeningHours(branch.openingHours ?? company.openingHours, locale),
      },
      contactMethods: branch.contactMethods
        .filter((item) => isSafeProviderContactValue(item.type, item.value))
        .map(contactMethod),
    })),
    serviceAreas: source.serviceAreas.map((item) =>
      publicServiceArea(item, locale),
    ),
    affiliations,
    profileImage: await presentProfileImage(ctx, company.profileImage),
    openingHours: presentOpeningHours(company.openingHours, locale),
  };
}

async function loadActiveKeyed<T extends "professions" | "specialties" | "services" | "companyCategories" | "equipmentTypes">(
  ctx: DatabaseCtx,
  table: T,
  id: Id<T>,
) {
  const record = await ctx.db.get(table, id);
  return record !== null && record.status === "active" ? record : null;
}

async function locationCity(
  ctx: DatabaseCtx,
  locationId: Id<"locations">,
  locale: AppLocale,
) {
  const location = await ctx.db.get("locations", locationId);
  if (location === null || location.status !== "active") return null;
  const city = await ctx.db.get("cities", location.cityId);
  return city !== null && city.status === "active"
    ? geographyItem(city, locale)
    : null;
}

async function serviceAreaCities(
  ctx: DatabaseCtx,
  rows: readonly { cityId?: Id<"cities"> }[],
  locale: AppLocale,
) {
  const ids = [...new Set(rows.flatMap((row) => (row.cityId ? [row.cityId] : [])))];
  const cities = await Promise.all(ids.map((id) => ctx.db.get("cities", id)));
  return cities.flatMap((city) =>
    city !== null && city.status === "active"
      ? [geographyItem(city, locale)]
      : [],
  );
}

export async function loadPublicProfessionalCard(
  ctx: DatabaseCtx,
  professional: Doc<"professionals">,
  locale: AppLocale,
): Promise<PublicProfessionalCard> {
  const [professionRows, specialtyRows, serviceRows, locationRows, areaRows] =
    await Promise.all([
      ctx.db
        .query("professionalProfessions")
        .withIndex("by_professional_and_status", (query) =>
          query.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_PROFESSIONS),
      ctx.db
        .query("professionalSpecialties")
        .withIndex("by_professional_and_status", (query) =>
          query.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_SPECIALTIES),
      ctx.db
        .query("professionalServices")
        .withIndex("by_professional_and_status", (query) =>
          query.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(CARD_SERVICE_LIMIT),
      ctx.db
        .query("professionalLocations")
        .withIndex("by_professional_and_status", (query) =>
          query.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_LOCATIONS),
      ctx.db
        .query("professionalServiceAreas")
        .withIndex("by_professional_and_status", (query) =>
          query.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS),
    ]);
  const primaryProfessionRow =
    professionRows.find((row) => row.isPrimary) ?? professionRows[0];
  const primarySpecialtyRow =
    specialtyRows.find((row) => row.isPrimary) ?? specialtyRows[0];
  const primaryLocationRow =
    locationRows.find((row) => row.isPrimary) ?? locationRows[0];
  const [profession, specialty, services, city, areaCities] = await Promise.all([
    primaryProfessionRow
      ? loadActiveKeyed(ctx, "professions", primaryProfessionRow.professionId)
      : null,
    primarySpecialtyRow
      ? loadActiveKeyed(ctx, "specialties", primarySpecialtyRow.specialtyId)
      : null,
    Promise.all(
      serviceRows.map((row) =>
        loadActiveKeyed(ctx, "services", row.serviceId),
      ),
    ),
    primaryLocationRow
      ? locationCity(ctx, primaryLocationRow.locationId, locale)
      : null,
    serviceAreaCities(ctx, areaRows, locale),
  ]);
  return {
    slug: professional.slug,
    displayName: professional.displayName,
    headline: localizedNarrative(professional, locale, {
      fr: "headlineFr",
      ar: "headlineAr",
      en: "headlineEn",
    }),
    verified: professional.verificationStatus === "professional_verified",
    primaryProfession: profession ? catalogItem(profession, locale) : null,
    primarySpecialty: specialty ? catalogItem(specialty, locale) : null,
    primaryLocationCity: city,
    serviceAreaCities: areaCities,
    services: services.flatMap((service) =>
      service ? [catalogItem(service, locale)] : [],
    ),
    profileImage: await presentProfileImage(ctx, professional.profileImage),
    openingHours: presentOpeningHours(
      primaryLocationRow?.openingHours ?? professional.openingHours,
      locale,
    ),
  };
}

export async function loadPublicCompanyCard(
  ctx: DatabaseCtx,
  company: Doc<"companies">,
  locale: AppLocale,
): Promise<PublicCompanyCard> {
  const [categoryRows, serviceRows, equipmentRows, branchRows, areaRows] =
    await Promise.all([
      ctx.db
        .query("companyCategoryLinks")
        .withIndex("by_company_and_status", (query) =>
          query.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_CATEGORIES),
      ctx.db
        .query("companyServices")
        .withIndex("by_company_and_status", (query) =>
          query.eq("companyId", company._id).eq("status", "active"),
        )
        .take(CARD_SERVICE_LIMIT),
      ctx.db
        .query("companyEquipment")
        .withIndex("by_company_and_status", (query) =>
          query.eq("companyId", company._id).eq("status", "active"),
        )
        .take(Math.min(CARD_EQUIPMENT_LIMIT, MAXIMUM_COMPANY_EQUIPMENT)),
      ctx.db
        .query("companyBranches")
        .withIndex("by_company_and_status", (query) =>
          query.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_BRANCHES),
      ctx.db
        .query("companyServiceAreas")
        .withIndex("by_company_and_status", (query) =>
          query.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_SERVICE_AREAS),
    ]);
  const publicBranches = branchRows.filter((row) => row.isPublic);
  const primaryCategoryRow =
    categoryRows.find((row) => row.isPrimary) ?? categoryRows[0];
  const primaryBranch =
    publicBranches.find((row) => row.isPrimary) ?? publicBranches[0];
  const [category, services, equipmentPairs, city, areaCities] =
    await Promise.all([
      primaryCategoryRow
        ? loadActiveKeyed(
            ctx,
            "companyCategories",
            primaryCategoryRow.companyCategoryId,
          )
        : null,
      Promise.all(
        serviceRows.map((row) =>
          loadActiveKeyed(ctx, "services", row.serviceId),
        ),
      ),
      Promise.all(
        equipmentRows.map(async (row) => ({
          row,
          equipment: await loadActiveKeyed(
            ctx,
            "equipmentTypes",
            row.equipmentTypeId,
          ),
        })),
      ),
      primaryBranch ? locationCity(ctx, primaryBranch.locationId, locale) : null,
      serviceAreaCities(ctx, areaRows, locale),
    ]);
  return {
    slug: company.slug,
    displayName: company.displayName,
    headline: localizedNarrative(company, locale, {
      fr: "headlineFr",
      ar: "headlineAr",
      en: "headlineEn",
    }),
    verified: company.verificationStatus === "company_verified",
    primaryCategory: category ? catalogItem(category, locale) : null,
    primaryLocationCity: city,
    serviceAreaCities: areaCities,
    services: services.flatMap((service) =>
      service ? [catalogItem(service, locale)] : [],
    ),
    equipment: equipmentPairs.flatMap(({ row, equipment }) =>
      equipment
        ? [
            {
              ...catalogItem(equipment, locale),
              offersSale: row.offersSale,
              offersRental: row.offersRental,
              offersDelivery: row.offersDelivery,
              offersInstallation: row.offersInstallation,
              offersMaintenance: row.offersMaintenance,
            },
          ]
        : [],
    ),
    profileImage: await presentProfileImage(ctx, company.profileImage),
    openingHours: presentOpeningHours(
      primaryBranch?.openingHours ?? company.openingHours,
      locale,
    ),
  };
}
