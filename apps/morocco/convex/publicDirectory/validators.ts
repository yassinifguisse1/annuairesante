import { v, type Infer } from "convex/values";

import { publicProfileImageValidator } from "../listingMedia/validators";
import { appLocaleValidator } from "../localization";
import { publicOpeningHoursValidator } from "../openingHours/validators";
import { consultationFeeValidator } from "../providers/practicalValidators";
import { professionalRegistrationKeyValidator } from "../providers/registrationValidators";
import { providerContactTypeValidator } from "../providers/validators";

export { appLocaleValidator };

const nullableProfileImageValidator = v.union(publicProfileImageValidator, v.null());
const nullableOpeningHoursValidator = v.union(publicOpeningHoursValidator, v.null());

export const nullableLocalizedTextValidator = v.union(v.string(), v.null());

export const publicCatalogItemValidator = v.object({
  key: v.string(),
  slug: v.string(),
  name: nullableLocalizedTextValidator,
});

export const publicAssignedCatalogItemValidator =
  publicCatalogItemValidator.extend({
    isPrimary: v.boolean(),
  });

export const publicGeographyItemValidator = v.object({
  slug: v.string(),
  name: nullableLocalizedTextValidator,
});

export const publicContactMethodValidator = v.object({
  type: providerContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
});

export const publicLocationValidator = v.object({
  isPrimary: v.boolean(),
  addressLine1: v.string(),
  addressLine2: v.optional(v.string()),
  postalCode: v.optional(v.string()),
  region: publicGeographyItemValidator,
  provincePrefecture: publicGeographyItemValidator,
  city: publicGeographyItemValidator,
  neighborhood: v.optional(publicGeographyItemValidator),
  /** The place's own hours, or the listing default when it has none. */
  openingHours: nullableOpeningHoursValidator,
});

export const publicServiceAreaValidator = v.object({
  scopeLevel: v.union(
    v.literal("region"),
    v.literal("province_prefecture"),
    v.literal("city"),
    v.literal("neighborhood"),
  ),
  region: publicGeographyItemValidator,
  provincePrefecture: v.optional(publicGeographyItemValidator),
  city: v.optional(publicGeographyItemValidator),
  neighborhood: v.optional(publicGeographyItemValidator),
});

export const publicAffiliationBranchValidator = v.object({
  branchLabel: v.optional(v.string()),
  isPrimary: v.boolean(),
});

export const publicCompanyAffiliationValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  branches: v.array(publicAffiliationBranchValidator),
});

export const publicProfessionalAffiliationValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  branches: v.array(publicAffiliationBranchValidator),
});

export const publicProfessionalProfileValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  headline: nullableLocalizedTextValidator,
  bio: nullableLocalizedTextValidator,
  consultationFee: v.union(consultationFeeValidator, v.null()),
  registration: v.object({
    applicable: v.array(professionalRegistrationKeyValidator),
    inpe: v.union(v.string(), v.null()),
    ordreNumber: v.union(v.string(), v.null()),
  }),
  verified: v.boolean(),
  professions: v.array(publicAssignedCatalogItemValidator),
  customProfessions: v.array(v.string()),
  specialties: v.array(publicAssignedCatalogItemValidator),
  customSpecialties: v.array(v.string()),
  services: v.array(publicCatalogItemValidator),
  customServices: v.array(v.string()),
  languages: v.array(publicCatalogItemValidator),
  customLanguages: v.array(v.string()),
  locations: v.array(publicLocationValidator),
  serviceAreas: v.array(publicServiceAreaValidator),
  contactMethods: v.array(publicContactMethodValidator),
  affiliations: v.array(publicCompanyAffiliationValidator),
  profileImage: nullableProfileImageValidator,
  /** The listing default hours (shown when there is no practice location). */
  openingHours: nullableOpeningHoursValidator,
});

export const publicEquipmentCapabilityValidator =
  publicCatalogItemValidator.extend({
    offersSale: v.boolean(),
    offersRental: v.boolean(),
    offersDelivery: v.boolean(),
    offersInstallation: v.boolean(),
    offersMaintenance: v.boolean(),
  });

export const publicBranchValidator = v.object({
  branchLabel: v.optional(v.string()),
  isPrimary: v.boolean(),
  location: publicLocationValidator,
  contactMethods: v.array(publicContactMethodValidator),
});

export const publicCompanyProfileValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  headline: nullableLocalizedTextValidator,
  description: nullableLocalizedTextValidator,
  registration: v.object({
    ice: v.union(v.string(), v.null()),
    rcNumber: v.union(v.string(), v.null()),
  }),
  verified: v.boolean(),
  categories: v.array(publicAssignedCatalogItemValidator),
  services: v.array(publicCatalogItemValidator),
  equipment: v.array(publicEquipmentCapabilityValidator),
  contactMethods: v.array(publicContactMethodValidator),
  branches: v.array(publicBranchValidator),
  serviceAreas: v.array(publicServiceAreaValidator),
  affiliations: v.array(publicProfessionalAffiliationValidator),
  profileImage: nullableProfileImageValidator,
  /** The listing default hours (shown when there is no public branch). */
  openingHours: nullableOpeningHoursValidator,
});

export const publicProfessionalCardValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  headline: nullableLocalizedTextValidator,
  verified: v.boolean(),
  primaryProfession: v.union(publicCatalogItemValidator, v.null()),
  primarySpecialty: v.union(publicCatalogItemValidator, v.null()),
  primaryLocationCity: v.union(publicGeographyItemValidator, v.null()),
  serviceAreaCities: v.array(publicGeographyItemValidator),
  services: v.array(publicCatalogItemValidator),
  profileImage: nullableProfileImageValidator,
  /** Hours of the primary place, else the listing default. */
  openingHours: nullableOpeningHoursValidator,
});

export const publicCompanyCardValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  headline: nullableLocalizedTextValidator,
  verified: v.boolean(),
  primaryCategory: v.union(publicCatalogItemValidator, v.null()),
  primaryLocationCity: v.union(publicGeographyItemValidator, v.null()),
  serviceAreaCities: v.array(publicGeographyItemValidator),
  services: v.array(publicCatalogItemValidator),
  equipment: v.array(publicEquipmentCapabilityValidator),
  profileImage: nullableProfileImageValidator,
  /** Hours of the primary branch, else the listing default. */
  openingHours: nullableOpeningHoursValidator,
});

export type PublicProfessionalProfile = Infer<
  typeof publicProfessionalProfileValidator
>;
export type PublicCompanyProfile = Infer<typeof publicCompanyProfileValidator>;
export type PublicProfessionalCard = Infer<
  typeof publicProfessionalCardValidator
>;
export type PublicCompanyCard = Infer<typeof publicCompanyCardValidator>;
