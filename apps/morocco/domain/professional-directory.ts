import type { IndexabilityStatus } from "@annuaire-sante/seo/contracts";

import type {
  ProfessionalAvailability,
  VerificationStatus,
} from "./professional.ts";
import type { AppLocale } from "../i18n/locales.ts";

export const PROFESSIONAL_DIRECTORY_SORTS = [
  "relevance",
  "verified",
  "availability",
] as const;

export type ProfessionalDirectorySort =
  (typeof PROFESSIONAL_DIRECTORY_SORTS)[number];

export const PROFESSIONAL_LANGUAGE_CODES = ["fr", "ar", "en"] as const;

export type ProfessionalLanguageCode =
  (typeof PROFESSIONAL_LANGUAGE_CODES)[number];

export type ProfessionalDirectoryFilters = {
  verified: boolean;
  homeVisit: boolean;
  cabinet: boolean;
  available: boolean;
  language?: ProfessionalLanguageCode;
  zone?: string;
};

export const EMPTY_PROFESSIONAL_DIRECTORY_FILTERS: ProfessionalDirectoryFilters =
  {
    verified: false,
    homeVisit: false,
    cabinet: false,
    available: false,
  };

export type ProfessionalDirectoryQuery = {
  locale: AppLocale;
  specialtySlug?: string;
  citySlug?: string;
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  cursor?: string;
  limit: number;
};

export type ProfessionalDirectoryItem = {
  id: string;
  slug: string;
  displayName: string;
  profession: string;
  specialty: string;
  specialtySlug?: string;
  profileImage: {
    src: string;
    alt: string;
  };
  verificationStatus: VerificationStatus;
  city: {
    slug: string;
    name: string;
  };
  interventionZones: readonly string[];
  languages: readonly string[];
  languageCodes: readonly ProfessionalLanguageCode[];
  homeVisit: boolean;
  cabinetAvailable: boolean;
  availability: ProfessionalAvailability;
  isAvailable: boolean;
  indicativePrice?: string;
  services: readonly string[];
  shortBio: string;
};

export type ProfessionalDirectoryPageInfo = {
  cursor: string | null;
  nextCursor: string | null;
  previousCursor: string | null;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type ProfessionalDirectoryResult = {
  items: readonly ProfessionalDirectoryItem[];
  total: number;
  pageInfo: ProfessionalDirectoryPageInfo;
};

export type LocalizedDirectoryLabel = Record<AppLocale, string>;

export type ProfessionalSpecialtyDefinition = {
  slug: string;
  name: LocalizedDirectoryLabel;
  pluralName: LocalizedDirectoryLabel;
  intro: LocalizedDirectoryLabel;
  popular: boolean;
};

export type ProfessionalCityDefinition = {
  slug: string;
  name: LocalizedDirectoryLabel;
  popular: boolean;
};

export type ProfessionalDirectoryIndexability = {
  status: IndexabilityStatus;
  reason: "hub" | "populated-specialty" | "quality-signals" | "thin-or-empty";
};
