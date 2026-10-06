import type { AppLocale } from "../i18n/locales.ts";

export type ProfessionalAvailability = "home-visit" | "this-week" | "clinic";

export const VERIFICATION_STATUSES = [
  "unverified",
  "identity_verified",
  "professional_verified",
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export type ProfessionalService = {
  id: string;
  name: string;
  description?: string;
};

export type ProfessionalQualification = {
  id: string;
  title: string;
  issuer?: string;
  year?: string;
};

/**
 * Locale-specific professional fields. These later map to Convex
 * `translations.fr` / `translations.ar` / `translations.en` on Country Data records.
 */
export type LocalizedProfessionalCopy = {
  profession: string;
  specialty: string;
  city: string;
  bio: string;
  experience: string;
  availability: string;
  interventionZones: readonly string[];
  languages: readonly string[];
  services: readonly ProfessionalService[];
  qualifications: readonly ProfessionalQualification[];
  indicativePrice?: string;
  seoDescription?: string;
};

export type ProfessionalProfile = {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  displayName: string;
  profileImage: {
    src: string;
    alt: Record<AppLocale, string>;
  };
  verificationStatus: VerificationStatus;
  citySlug: string;
  specialtySlug?: string;
  /** Stable home-care Public Slugs this professional offers. Later stored on Country Data. */
  homeCareServiceSlugs: readonly string[];
  homeVisit: boolean;
  cabinetAvailable: boolean;
  previewAvailability: ProfessionalAvailability;
  phone?: string;
  website?: string;
  lastUpdated: string;
  translations: Record<AppLocale, LocalizedProfessionalCopy>;
};

export function isPubliclyVerified(status: VerificationStatus): boolean {
  return status === "professional_verified";
}
