import {
  COMPANY_DIRECTORY_SORTS,
  type CompanyDirectoryFilters,
  type CompanyDirectorySort,
} from "../domain/company-directory.ts";
import {
  EQUIPMENT_DIRECTORY_SORTS,
  type EquipmentDirectoryFilters,
  type EquipmentDirectorySort,
} from "../domain/equipment-directory.ts";
import {
  HOME_CARE_DIRECTORY_SORTS,
  HOME_CARE_PROVIDER_TYPES,
  type HomeCareDirectoryFilters,
  type HomeCareDirectorySort,
  type HomeCareProviderType,
} from "../domain/home-care-directory.ts";
import {
  PROFESSIONAL_DIRECTORY_SORTS,
  PROFESSIONAL_LANGUAGE_CODES,
  type ProfessionalDirectoryFilters,
  type ProfessionalDirectorySort,
} from "../domain/professional-directory.ts";

export const SEO_FILTER_KEYS = [
  "activity",
  "city",
  "verified",
  "homeVisit",
  "cabinet",
  "available",
  "availableToday",
  "language",
  "delivery",
  "rental",
  "sale",
  "installation",
  "maintenance",
  "homeIntervention",
  "type",
  "openNow",
  "zone",
  "distance",
  "sort",
  "cursor",
] as const;

export type SeoFilterKey = (typeof SEO_FILTER_KEYS)[number];

type SearchValue = string | string[] | undefined;

export type DirectorySearchParams = Record<string, SearchValue>;

function firstValue(value: SearchValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isEnabled(value: SearchValue): boolean {
  const current = firstValue(value);
  return current === "true" || current === "1" || current === "on";
}

export function parseCompanyDirectoryParams(
  searchParams: DirectorySearchParams,
): {
  filters: CompanyDirectoryFilters;
  sort: CompanyDirectorySort;
  cursor?: string;
} {
  const sortValue = firstValue(searchParams.sort);
  const sort =
    COMPANY_DIRECTORY_SORTS.find((item) => item === sortValue) ?? "relevance";
  const activity = firstValue(searchParams.activity)?.trim();
  const city = firstValue(searchParams.city)?.trim();
  const zone = firstValue(searchParams.zone)?.trim();
  const cursor = firstValue(searchParams.cursor)?.trim();

  return {
    filters: {
      verified: isEnabled(searchParams.verified),
      sale: isEnabled(searchParams.sale),
      rental: isEnabled(searchParams.rental),
      delivery: isEnabled(searchParams.delivery),
      installation: isEnabled(searchParams.installation),
      maintenance: isEnabled(searchParams.maintenance),
      homeIntervention: isEnabled(searchParams.homeIntervention),
      ...(activity ? { activity } : {}),
      ...(city ? { city } : {}),
      ...(zone ? { zone } : {}),
    },
    sort,
    ...(cursor ? { cursor } : {}),
  };
}

export function serializeCompanyDirectoryParams(options: {
  filters: CompanyDirectoryFilters;
  sort: CompanyDirectorySort;
  cursor?: string | null;
}): URLSearchParams {
  const params = new URLSearchParams();

  if (options.filters.activity)
    params.set("activity", options.filters.activity);
  if (options.filters.city) params.set("city", options.filters.city);
  if (options.filters.verified) params.set("verified", "true");
  if (options.filters.sale) params.set("sale", "true");
  if (options.filters.rental) params.set("rental", "true");
  if (options.filters.delivery) params.set("delivery", "true");
  if (options.filters.installation) params.set("installation", "true");
  if (options.filters.maintenance) params.set("maintenance", "true");
  if (options.filters.homeIntervention) {
    params.set("homeIntervention", "true");
  }
  if (options.filters.zone) params.set("zone", options.filters.zone);
  if (options.sort !== "relevance") params.set("sort", options.sort);
  if (options.cursor) params.set("cursor", options.cursor);

  return params;
}

export function countActiveCompanyFilters(
  filters: CompanyDirectoryFilters,
): number {
  return [
    Boolean(filters.activity),
    Boolean(filters.city),
    filters.verified,
    filters.sale,
    filters.rental,
    filters.delivery,
    filters.installation,
    filters.maintenance,
    filters.homeIntervention,
    Boolean(filters.zone),
  ].filter(Boolean).length;
}

export function parseOptionalCitySlug(
  searchParams: DirectorySearchParams,
  allowed: readonly { slug: string }[],
): string | undefined {
  const city = firstValue(searchParams.city)?.trim();
  if (!city) return undefined;
  return allowed.some((item) => item.slug === city) ? city : undefined;
}

export function parseProfessionalDirectoryParams(
  searchParams: DirectorySearchParams,
): {
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  cursor?: string;
} {
  const languageValue = firstValue(searchParams.language);
  const language = PROFESSIONAL_LANGUAGE_CODES.find(
    (item) => item === languageValue,
  );
  const sortValue = firstValue(searchParams.sort);
  const sort =
    PROFESSIONAL_DIRECTORY_SORTS.find((item) => item === sortValue) ??
    "relevance";
  const zone = firstValue(searchParams.zone)?.trim();
  const cursor = firstValue(searchParams.cursor)?.trim();

  return {
    filters: {
      verified: isEnabled(searchParams.verified),
      homeVisit: isEnabled(searchParams.homeVisit),
      cabinet: isEnabled(searchParams.cabinet),
      available: isEnabled(searchParams.available),
      ...(language ? { language } : {}),
      ...(zone ? { zone } : {}),
    },
    sort,
    ...(cursor ? { cursor } : {}),
  };
}

export function serializeProfessionalDirectoryParams(options: {
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  cursor?: string | null;
  city?: string;
}): URLSearchParams {
  const params = new URLSearchParams();

  if (options.filters.verified) params.set("verified", "true");
  if (options.filters.homeVisit) params.set("homeVisit", "true");
  if (options.filters.cabinet) params.set("cabinet", "true");
  if (options.filters.available) params.set("available", "true");
  if (options.filters.language) {
    params.set("language", options.filters.language);
  }
  if (options.filters.zone) params.set("zone", options.filters.zone);
  if (options.city) params.set("city", options.city);
  if (options.sort !== "relevance") params.set("sort", options.sort);
  if (options.cursor) params.set("cursor", options.cursor);

  return params;
}

export function countActiveProfessionalFilters(
  filters: ProfessionalDirectoryFilters,
): number {
  return [
    filters.verified,
    filters.homeVisit,
    filters.cabinet,
    filters.available,
    Boolean(filters.language),
    Boolean(filters.zone),
  ].filter(Boolean).length;
}

export function parseEquipmentDirectoryParams(
  searchParams: DirectorySearchParams,
): {
  filters: EquipmentDirectoryFilters;
  sort: EquipmentDirectorySort;
  cursor?: string;
} {
  const sortValue = firstValue(searchParams.sort);
  const sort =
    EQUIPMENT_DIRECTORY_SORTS.find((item) => item === sortValue) ?? "relevance";
  const cursor = firstValue(searchParams.cursor)?.trim();

  return {
    filters: {
      verified: isEnabled(searchParams.verified),
      sale: isEnabled(searchParams.sale),
      rental: isEnabled(searchParams.rental),
      delivery: isEnabled(searchParams.delivery),
      installation: isEnabled(searchParams.installation),
      maintenance: isEnabled(searchParams.maintenance),
    },
    sort,
    ...(cursor ? { cursor } : {}),
  };
}

export function serializeEquipmentDirectoryParams(options: {
  filters: EquipmentDirectoryFilters;
  sort: EquipmentDirectorySort;
  cursor?: string | null;
}): URLSearchParams {
  const params = new URLSearchParams();

  if (options.filters.verified) params.set("verified", "true");
  if (options.filters.sale) params.set("sale", "true");
  if (options.filters.rental) params.set("rental", "true");
  if (options.filters.delivery) params.set("delivery", "true");
  if (options.filters.installation) params.set("installation", "true");
  if (options.filters.maintenance) params.set("maintenance", "true");
  if (options.sort !== "relevance") params.set("sort", options.sort);
  if (options.cursor) params.set("cursor", options.cursor);

  return params;
}

export function countActiveEquipmentFilters(
  filters: EquipmentDirectoryFilters,
): number {
  return [
    filters.verified,
    filters.sale,
    filters.rental,
    filters.delivery,
    filters.installation,
    filters.maintenance,
  ].filter(Boolean).length;
}

export function parseHomeCareDirectoryParams(
  searchParams: DirectorySearchParams,
): {
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  cursor?: string;
} {
  const sortValue = firstValue(searchParams.sort);
  const sort =
    HOME_CARE_DIRECTORY_SORTS.find((item) => item === sortValue) ?? "relevance";
  const typeValue = firstValue(searchParams.type);
  const providerType: HomeCareProviderType =
    HOME_CARE_PROVIDER_TYPES.find((item) => item === typeValue) ?? "all";
  const languageValue = firstValue(searchParams.language);
  const language = PROFESSIONAL_LANGUAGE_CODES.find(
    (item) => item === languageValue,
  );
  const zone = firstValue(searchParams.zone)?.trim();
  const cursor = firstValue(searchParams.cursor)?.trim();

  return {
    filters: {
      verified: isEnabled(searchParams.verified),
      homeVisit: isEnabled(searchParams.homeVisit),
      available: isEnabled(searchParams.available),
      homeIntervention: isEnabled(searchParams.homeIntervention),
      providerType,
      ...(language ? { language } : {}),
      ...(zone ? { zone } : {}),
    },
    sort,
    ...(cursor ? { cursor } : {}),
  };
}

export function serializeHomeCareDirectoryParams(options: {
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  cursor?: string | null;
}): URLSearchParams {
  const params = new URLSearchParams();

  if (options.filters.verified) params.set("verified", "true");
  if (options.filters.homeVisit) params.set("homeVisit", "true");
  if (options.filters.available) params.set("available", "true");
  if (options.filters.homeIntervention) {
    params.set("homeIntervention", "true");
  }
  if (options.filters.providerType !== "all") {
    params.set("type", options.filters.providerType);
  }
  if (options.filters.language) {
    params.set("language", options.filters.language);
  }
  if (options.filters.zone) params.set("zone", options.filters.zone);
  if (options.sort !== "relevance") params.set("sort", options.sort);
  if (options.cursor) params.set("cursor", options.cursor);

  return params;
}

export function countActiveHomeCareFilters(
  filters: HomeCareDirectoryFilters,
): number {
  return [
    filters.verified,
    filters.homeVisit,
    filters.available,
    filters.homeIntervention,
    filters.providerType !== "all",
    Boolean(filters.language),
    Boolean(filters.zone),
  ].filter(Boolean).length;
}

export function hasSeoFilters(
  searchParams: Record<string, SearchValue> | undefined,
): boolean {
  if (!searchParams) {
    return false;
  }

  return SEO_FILTER_KEYS.some((key) => {
    const value = searchParams[key];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  });
}

export function isSearchResultRequest(
  searchParams: Record<string, SearchValue> | undefined,
): boolean {
  if (!searchParams) {
    return false;
  }

  return Boolean(searchParams.q) || hasSeoFilters(searchParams);
}
