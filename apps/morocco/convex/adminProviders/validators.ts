import { v, type Infer } from "convex/values";

import { companyProfileStatusValidator, companyVerificationStatusValidator } from "../companies/validators";
import { professionalProfileStatusValidator, professionalVerificationStatusValidator } from "../professionals/validators";
import { providerContactTypeValidator, providerServiceAreaScopeLevelValidator } from "../providers/validators";

export const MAXIMUM_ADMIN_PROVIDER_PAGE_SIZE = 24;
export const MAXIMUM_ADMIN_PROVIDER_SEARCH_LENGTH = 64;

const catalogNameValidator = v.object({
  key: v.optional(v.string()),
  slug: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
});

const geoNameValidator = v.object({
  slug: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
});

export const adminCatalogNameValidator = catalogNameValidator;
export const adminGeoNameValidator = geoNameValidator;

export const adminProviderAccessValidator = v.object({
  displayName: v.string(),
  canReadInventory: v.boolean(),
  canPublishProfessionals: v.boolean(),
  canPublishCompanies: v.boolean(),
  canReviewVerification: v.boolean(),
});

export const adminProfessionalInventoryRowValidator = v.object({
  id: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: professionalProfileStatusValidator,
  verificationStatus: professionalVerificationStatusValidator,
  profession: v.union(catalogNameValidator, v.null()),
  primaryCity: v.union(geoNameValidator, v.null()),
  servicesCount: v.number(),
  contactChannels: v.object({
    hasPublicEmail: v.boolean(),
    hasPublicPhone: v.boolean(),
  }),
  createdAt: v.number(),
  updatedAt: v.number(),
  isPubliclyListed: v.boolean(),
});

export const adminCompanyInventoryRowValidator = v.object({
  id: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: companyProfileStatusValidator,
  verificationStatus: companyVerificationStatusValidator,
  primaryCategory: v.union(catalogNameValidator, v.null()),
  primaryCity: v.union(geoNameValidator, v.null()),
  branchesCount: v.number(),
  servicesCount: v.number(),
  equipmentCount: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
  isPubliclyListed: v.boolean(),
});

const adminContactValidator = v.object({
  type: providerContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
});

const adminLocationValidator = v.object({
  isPrimary: v.boolean(),
  addressLine1: v.string(),
  addressLine2: v.optional(v.string()),
  postalCode: v.optional(v.string()),
  city: geoNameValidator,
  region: geoNameValidator,
  provincePrefecture: geoNameValidator,
  neighborhood: v.optional(geoNameValidator),
});

const adminServiceAreaValidator = v.object({
  scopeLevel: providerServiceAreaScopeLevelValidator,
  region: geoNameValidator,
  provincePrefecture: v.optional(geoNameValidator),
  city: v.optional(geoNameValidator),
  neighborhood: v.optional(geoNameValidator),
});

const adminAffiliationValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  status: v.literal("active"),
});

export const adminProfessionalDetailValidator = v.object({
  id: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  profileStatus: professionalProfileStatusValidator,
  verificationStatus: professionalVerificationStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
  publishedAt: v.optional(v.number()),
  isPubliclyListed: v.boolean(),
  professions: v.array(catalogNameValidator.extend({ isPrimary: v.boolean() })),
  specialties: v.array(catalogNameValidator.extend({ isPrimary: v.boolean() })),
  services: v.array(catalogNameValidator),
  languages: v.array(catalogNameValidator),
  locations: v.array(adminLocationValidator),
  serviceAreas: v.array(adminServiceAreaValidator),
  contacts: v.array(adminContactValidator),
  affiliations: v.array(adminAffiliationValidator),
});

export const adminCompanyDetailValidator = v.object({
  id: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  profileStatus: companyProfileStatusValidator,
  verificationStatus: companyVerificationStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
  publishedAt: v.optional(v.number()),
  isPubliclyListed: v.boolean(),
  categories: v.array(catalogNameValidator.extend({ isPrimary: v.boolean() })),
  services: v.array(catalogNameValidator),
  equipment: v.array(
    catalogNameValidator.extend({
      offersSale: v.boolean(),
      offersRental: v.boolean(),
      offersDelivery: v.boolean(),
      offersInstallation: v.boolean(),
      offersMaintenance: v.boolean(),
    }),
  ),
  branches: v.array(
    v.object({
      branchLabel: v.optional(v.string()),
      isPrimary: v.boolean(),
      isPublic: v.boolean(),
      location: adminLocationValidator,
    }),
  ),
  serviceAreas: v.array(adminServiceAreaValidator),
  contacts: v.array(adminContactValidator),
  affiliations: v.array(adminAffiliationValidator),
});

export const adminProviderCountsValidator = v.object({
  professionals: v.number(),
  companies: v.number(),
});

export type AdminProfessionalInventoryRow = Infer<typeof adminProfessionalInventoryRowValidator>;
export type AdminCompanyInventoryRow = Infer<typeof adminCompanyInventoryRowValidator>;
export type AdminProfessionalDetail = Infer<typeof adminProfessionalDetailValidator>;
export type AdminCompanyDetail = Infer<typeof adminCompanyDetailValidator>;
