import type { IndexabilityStatus } from "@annuaire-sante/seo/contracts";

import type {
  CompanyDirectoryFilters,
  CompanyDirectoryItem,
  CompanyDirectoryPageInfo,
} from "./company-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";

export const EQUIPMENT_DIRECTORY_SORTS = [
  "relevance",
  "newest",
  "name",
] as const;

export type EquipmentDirectorySort = (typeof EQUIPMENT_DIRECTORY_SORTS)[number];

export const EQUIPMENT_GROUPS = [
  "mobility",
  "rest",
  "respiratory",
  "facility",
] as const;

export type EquipmentGroup = (typeof EQUIPMENT_GROUPS)[number];

export type EquipmentDirectoryFilters = Pick<
  CompanyDirectoryFilters,
  "verified" | "sale" | "rental" | "delivery" | "installation" | "maintenance"
>;

export const EMPTY_EQUIPMENT_DIRECTORY_FILTERS: EquipmentDirectoryFilters = {
  verified: false,
  sale: false,
  rental: false,
  delivery: false,
  installation: false,
  maintenance: false,
};

export type EquipmentDirectoryQuery = {
  locale: AppLocale;
  productSlug?: string;
  citySlug?: string;
  filters: EquipmentDirectoryFilters;
  sort: EquipmentDirectorySort;
  cursor?: string;
  limit: number;
};

export type EquipmentDirectoryItem = CompanyDirectoryItem;

export type EquipmentDirectoryPageInfo = CompanyDirectoryPageInfo;

export type EquipmentDirectoryResult = {
  items: readonly EquipmentDirectoryItem[];
  total: number;
  pageInfo: EquipmentDirectoryPageInfo;
};

export type LocalizedEquipmentLabel = Record<AppLocale, string>;

export type EquipmentTypeDefinition = {
  slug: string;
  name: LocalizedEquipmentLabel;
  intro: LocalizedEquipmentLabel;
  group: EquipmentGroup;
  relatedSlugs: readonly string[];
  popular: boolean;
  guideSlug?: string;
};

export type EquipmentCityDefinition = {
  slug: string;
  name: LocalizedEquipmentLabel;
  popular: boolean;
};

export type EquipmentDirectoryIndexability = {
  status: IndexabilityStatus;
  reason: "hub" | "populated-product" | "quality-signals" | "thin-or-empty";
};
