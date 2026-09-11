import type { AppLocale } from "@/i18n/locales";

export const COMPANY_VERIFICATION_STATUSES = [
  "unverified",
  "identity_verified",
  "company_verified",
] as const;

export type CompanyVerificationStatus =
  (typeof COMPANY_VERIFICATION_STATUSES)[number];

export type CompanySchemaType =
  "MedicalBusiness" | "LocalBusiness" | "Organization";

export type CompanyPreviewCapability = "delivery" | "home-visit" | "rental";

export type CompanyService = {
  id: string;
  name: string;
  description?: string;
  href?: string;
};

export type CompanyProduct = {
  id: string;
  name: string;
  description?: string;
  href?: string;
};

export type CompanyBrand = {
  id: string;
  name: string;
};

export type CompanyOpeningHours = {
  id: string;
  days: string;
  hours: string;
};

export type LocalizedMediaAlt = Record<AppLocale, string>;

/**
 * Locale-specific company fields. These later map to Convex
 * `translations.fr` / `translations.ar` / `translations.en` on Country Data records.
 */
export type LocalizedCompanyCopy = {
  shortDescription: string;
  description: string;
  primaryCategory: string;
  categories: readonly string[];
  city: string;
  address: string;
  interventionZones: readonly string[];
  deliveryZones: readonly string[];
  services: readonly CompanyService[];
  products: readonly CompanyProduct[];
  brands: readonly CompanyBrand[];
  openingHours: readonly CompanyOpeningHours[];
  seoDescription?: string;
};

export type CompanyProfile = {
  id: string;
  slug: string;
  name: string;
  logo: {
    initials: string;
    alt: LocalizedMediaAlt;
    src?: string;
  };
  coverImage: {
    src: string;
    alt: LocalizedMediaAlt;
  };
  verificationStatus: CompanyVerificationStatus;
  primaryCategorySlug: string;
  citySlug: string;
  phone?: string;
  website?: string;
  socialLinks: readonly {
    network: string;
    url: string;
  }[];
  deliveryAvailable: boolean;
  installationAvailable: boolean;
  maintenanceAvailable: boolean;
  rentalAvailable: boolean;
  saleAvailable: boolean;
  homeIntervention: boolean;
  /** Stable equipment Public Slugs this company offers. Later stored on Country Data. */
  equipmentSlugs: readonly string[];
  /** Stable home-care Public Slugs this company offers. Later stored on Country Data. */
  homeCareServiceSlugs: readonly string[];
  gallery: readonly {
    src: string;
    alt: LocalizedMediaAlt;
  }[];
  schemaType: CompanySchemaType;
  lastUpdated: string;
  translations: Record<AppLocale, LocalizedCompanyCopy>;
};

export function isCompanyPubliclyVerified(
  status: CompanyVerificationStatus,
): boolean {
  return status === "company_verified";
}

export function companyPreviewCapability(
  company: Pick<
    CompanyProfile,
    | "homeIntervention"
    | "rentalAvailable"
    | "saleAvailable"
    | "deliveryAvailable"
  >,
): CompanyPreviewCapability {
  if (
    company.homeIntervention &&
    !company.saleAvailable &&
    !company.rentalAvailable
  ) {
    return "home-visit";
  }

  if (company.rentalAvailable && !company.saleAvailable) {
    return "rental";
  }

  return "delivery";
}
