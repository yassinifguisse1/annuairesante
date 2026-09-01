import type { CompanyVerificationStatus } from "./company.ts";
import type { AppLocale } from "../i18n/locales.ts";

export const COMPANY_DIRECTORY_SORTS = ["relevance", "newest", "name"] as const;

export type CompanyDirectorySort = (typeof COMPANY_DIRECTORY_SORTS)[number];

export const COMPANY_DIRECTORY_CAPABILITIES = [
  "sale",
  "rental",
  "delivery",
  "installation",
  "maintenance",
  "homeIntervention",
] as const;

export type CompanyDirectoryCapability =
  (typeof COMPANY_DIRECTORY_CAPABILITIES)[number];

export type CompanyDirectoryFilters = {
  verified: boolean;
  sale: boolean;
  rental: boolean;
  delivery: boolean;
  installation: boolean;
  maintenance: boolean;
  homeIntervention: boolean;
  activity?: string;
  city?: string;
  zone?: string;
};

export const EMPTY_COMPANY_DIRECTORY_FILTERS: CompanyDirectoryFilters = {
  verified: false,
  sale: false,
  rental: false,
  delivery: false,
  installation: false,
  maintenance: false,
  homeIntervention: false,
};

export type CompanyDirectoryQuery = {
  locale: AppLocale;
  filters: CompanyDirectoryFilters;
  sort: CompanyDirectorySort;
  cursor?: string;
  limit: number;
};

export type CompanyDirectoryItem = {
  id: string;
  slug: string;
  name: string;
  logo: {
    initials: string;
    alt: string;
    src?: string;
  };
  coverImage: {
    src: string;
    alt: string;
  };
  verificationStatus: CompanyVerificationStatus;
  activity: {
    slug: string;
    name: string;
  };
  city: {
    slug: string;
    name: string;
  };
  shortDescription: string;
  services: readonly string[];
  capabilities: readonly CompanyDirectoryCapability[];
  phone?: string;
  lastUpdated: string;
};

export type CompanyDirectoryPageInfo = {
  cursor: string | null;
  nextCursor: string | null;
  previousCursor: string | null;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type CompanyDirectoryResult = {
  items: readonly CompanyDirectoryItem[];
  total: number;
  pageInfo: CompanyDirectoryPageInfo;
};

export type LocalizedCompanyDirectoryLabel = Record<AppLocale, string>;

export type CompanyActivityDefinition = {
  slug: string;
  name: LocalizedCompanyDirectoryLabel;
};

export type CompanyCityDefinition = {
  slug: string;
  name: LocalizedCompanyDirectoryLabel;
};
