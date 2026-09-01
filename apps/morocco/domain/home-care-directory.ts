import type { IndexabilityStatus } from "@annuaire-sante/seo/contracts";

import type {
  CompanyDirectoryItem,
  CompanyDirectoryPageInfo,
} from "./company-directory.ts";
import type {
  ProfessionalDirectoryItem,
  ProfessionalLanguageCode,
} from "./professional-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";

export const HOME_CARE_DIRECTORY_SORTS = [
  "relevance",
  "newest",
  "name",
] as const;

export type HomeCareDirectorySort = (typeof HOME_CARE_DIRECTORY_SORTS)[number];

export const HOME_CARE_PROVIDER_TYPES = [
  "all",
  "professional",
  "company",
] as const;

export type HomeCareProviderType = (typeof HOME_CARE_PROVIDER_TYPES)[number];

export const HOME_CARE_GROUPS = [
  "care",
  "rehab",
  "assistance",
  "accompaniment",
  "transport",
] as const;

export type HomeCareGroup = (typeof HOME_CARE_GROUPS)[number];

export type HomeCareDirectoryFilters = {
  verified: boolean;
  homeVisit: boolean;
  available: boolean;
  homeIntervention: boolean;
  language?: ProfessionalLanguageCode;
  zone?: string;
  providerType: HomeCareProviderType;
};

export const EMPTY_HOME_CARE_DIRECTORY_FILTERS: HomeCareDirectoryFilters = {
  verified: false,
  homeVisit: false,
  available: false,
  homeIntervention: false,
  providerType: "all",
};

export type HomeCareDirectoryQuery = {
  locale: AppLocale;
  serviceSlug?: string;
  citySlug?: string;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  cursor?: string;
  limit: number;
};

export type HomeCareProfessionalResult = {
  kind: "professional";
  item: ProfessionalDirectoryItem;
  lastUpdated: string;
};

export type HomeCareCompanyResult = {
  kind: "company";
  item: CompanyDirectoryItem;
  lastUpdated: string;
};

export type HomeCareProviderResult =
  | HomeCareProfessionalResult
  | HomeCareCompanyResult;

export type HomeCareDirectoryPageInfo = CompanyDirectoryPageInfo;

export type HomeCareDirectoryResult = {
  items: readonly HomeCareProviderResult[];
  total: number;
  professionalCount: number;
  companyCount: number;
  pageInfo: HomeCareDirectoryPageInfo;
};

export type LocalizedHomeCareLabel = Record<AppLocale, string>;

export type HomeCareServiceDefinition = {
  slug: string;
  name: LocalizedHomeCareLabel;
  pluralName: LocalizedHomeCareLabel;
  h1: LocalizedHomeCareLabel;
  h1City: LocalizedHomeCareLabel;
  intro: LocalizedHomeCareLabel;
  introCity: LocalizedHomeCareLabel;
  seoTitle: LocalizedHomeCareLabel;
  seoDescription: LocalizedHomeCareLabel;
  seoTitleCity: LocalizedHomeCareLabel;
  seoDescriptionCity: LocalizedHomeCareLabel;
  group: HomeCareGroup;
  relatedSlugs: readonly string[];
  popular: boolean;
};

export type HomeCareCityDefinition = {
  slug: string;
  name: LocalizedHomeCareLabel;
  popular: boolean;
};

export type HomeCareDirectoryIndexability = {
  status: IndexabilityStatus;
  reason: "hub" | "populated-service" | "quality-signals" | "thin-or-empty";
};
