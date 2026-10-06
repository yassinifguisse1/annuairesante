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
import type {
  PublicCompanyDirectoryFilters,
  PublicProfessionalDirectoryFilters,
} from "../domain/public-directory.ts";
import { pathnameWithoutLocalePrefix } from "./pathnames.ts";

export const SEO_FILTER_KEYS = [
  "q",
  "profession",
  "specialty",
  "service",
  "equipment",
  "serviceArea",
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
  "proCursor",
  "companyCursor",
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

function cleanSearchValue(
  value: SearchValue,
  maximumLength = 120,
): string | undefined {
  const current = firstValue(value)?.trim();
  return current && current.length <= maximumLength ? current : undefined;
}

/** Treat undefined, null, and blank strings as absent query values. */
export function presentQueryValue(
  value: string | null | undefined,
): string | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Build directory search params from a GET form submission, omitting empty
 * fields that browsers otherwise serialize as `key=`.
 */
export function searchParamsFromDirectoryFormData(
  formData: FormData,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    const present = presentQueryValue(value);
    if (present === undefined) continue;
    params.set(key, present);
  }
  return params;
}

/**
 * Build a next-intl navigation href for public directory filters.
 *
 * SEO `canonicalPath` values are locale-prefixed (`/en/professionnels-de-sante`).
 * next-intl `useRouter().push` expects a locale-free pathname and adds the
 * current locale itself. Passing a prefixed path would produce `/en/en/...`.
 */
export function publicDirectoryFilterNavigationHref(
  path: string,
  searchParams: URLSearchParams,
): `/${string}` {
  const bare = pathnameWithoutLocalePrefix(path);
  const normalized = (
    bare.startsWith("/") ? bare : `/${bare}`
  ) as `/${string}`;
  const encoded = searchParams.toString();
  return (encoded ? `${normalized}?${encoded}` : normalized) as `/${string}`;
}

export function parsePublicProfessionalDirectoryParams(
  searchParams: DirectorySearchParams,
  fixed?: Partial<PublicProfessionalDirectoryFilters>,
): {
  filters: PublicProfessionalDirectoryFilters;
  cursor?: string;
} {
  const cursor = cleanSearchValue(searchParams.cursor, 2048);
  return {
    filters: {
      verified: isEnabled(searchParams.verified),
      ...(cleanSearchValue(searchParams.q) !== undefined
        ? { searchText: cleanSearchValue(searchParams.q) }
        : {}),
      ...(cleanSearchValue(searchParams.profession) !== undefined
        ? { professionSlug: cleanSearchValue(searchParams.profession) }
        : {}),
      ...(cleanSearchValue(searchParams.specialty) !== undefined
        ? { specialtySlug: cleanSearchValue(searchParams.specialty) }
        : {}),
      ...(cleanSearchValue(searchParams.service) !== undefined
        ? { serviceSlug: cleanSearchValue(searchParams.service) }
        : {}),
      ...(cleanSearchValue(searchParams.city) !== undefined
        ? { physicalCitySlug: cleanSearchValue(searchParams.city) }
        : {}),
      ...(cleanSearchValue(searchParams.serviceArea) !== undefined
        ? { serviceAreaCitySlug: cleanSearchValue(searchParams.serviceArea) }
        : {}),
      ...(cleanSearchValue(searchParams.language, 32) !== undefined
        ? { languageKey: cleanSearchValue(searchParams.language, 32) }
        : {}),
      ...fixed,
    },
    ...(cursor ? { cursor } : {}),
  };
}

export function serializePublicProfessionalDirectoryParams(options: {
  filters: PublicProfessionalDirectoryFilters;
  cursor?: string | null;
}): URLSearchParams {
  const { filters } = options;
  const params = new URLSearchParams();
  const searchText = presentQueryValue(filters.searchText);
  const professionSlug = presentQueryValue(filters.professionSlug);
  const specialtySlug = presentQueryValue(filters.specialtySlug);
  const serviceSlug = presentQueryValue(filters.serviceSlug);
  const physicalCitySlug = presentQueryValue(filters.physicalCitySlug);
  const serviceAreaCitySlug = presentQueryValue(filters.serviceAreaCitySlug);
  const languageKey = presentQueryValue(filters.languageKey);
  const cursor = presentQueryValue(options.cursor);

  if (searchText) params.set("q", searchText);
  if (professionSlug) params.set("profession", professionSlug);
  if (specialtySlug) params.set("specialty", specialtySlug);
  if (serviceSlug) params.set("service", serviceSlug);
  if (physicalCitySlug) params.set("city", physicalCitySlug);
  if (serviceAreaCitySlug) params.set("serviceArea", serviceAreaCitySlug);
  if (languageKey) params.set("language", languageKey);
  if (filters.verified) params.set("verified", "true");
  if (cursor) params.set("cursor", cursor);
  return params;
}

export function countActivePublicProfessionalFilters(
  filters: PublicProfessionalDirectoryFilters,
) {
  return [
    filters.searchText,
    filters.professionSlug,
    filters.specialtySlug,
    filters.serviceSlug,
    filters.physicalCitySlug,
    filters.serviceAreaCitySlug,
    filters.languageKey,
    filters.verified,
  ].filter(Boolean).length;
}

export function parseDiscoveryPaginationParams(
  searchParams: DirectorySearchParams,
): {
  professionalCursor?: string;
  companyCursor?: string;
} {
  const professionalCursor = cleanSearchValue(searchParams.proCursor, 2048);
  const companyCursor = cleanSearchValue(searchParams.companyCursor, 2048);
  return {
    ...(professionalCursor ? { professionalCursor } : {}),
    ...(companyCursor ? { companyCursor } : {}),
  };
}

export function serializeDiscoveryPaginationParams(options: {
  professionalCursor?: string | null | undefined;
  companyCursor?: string | null | undefined;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (options.professionalCursor) {
    params.set("proCursor", options.professionalCursor);
  }
  if (options.companyCursor) {
    params.set("companyCursor", options.companyCursor);
  }
  return params;
}

export function parsePublicCompanyDirectoryParams(
  searchParams: DirectorySearchParams,
  fixed?: Partial<PublicCompanyDirectoryFilters>,
): { filters: PublicCompanyDirectoryFilters; cursor?: string } {
  const cursor = cleanSearchValue(searchParams.cursor, 2048);
  return {
    filters: {
      verified: isEnabled(searchParams.verified),
      sale: isEnabled(searchParams.sale),
      rental: isEnabled(searchParams.rental),
      delivery: isEnabled(searchParams.delivery),
      installation: isEnabled(searchParams.installation),
      maintenance: isEnabled(searchParams.maintenance),
      ...(cleanSearchValue(searchParams.q) !== undefined
        ? { searchText: cleanSearchValue(searchParams.q) }
        : {}),
      ...(cleanSearchValue(searchParams.activity) !== undefined
        ? { categorySlug: cleanSearchValue(searchParams.activity) }
        : {}),
      ...(cleanSearchValue(searchParams.service) !== undefined
        ? { serviceSlug: cleanSearchValue(searchParams.service) }
        : {}),
      ...(cleanSearchValue(searchParams.equipment) !== undefined
        ? { equipmentTypeSlug: cleanSearchValue(searchParams.equipment) }
        : {}),
      ...(cleanSearchValue(searchParams.city) !== undefined
        ? { physicalCitySlug: cleanSearchValue(searchParams.city) }
        : {}),
      ...(cleanSearchValue(searchParams.serviceArea) !== undefined
        ? { serviceAreaCitySlug: cleanSearchValue(searchParams.serviceArea) }
        : {}),
      ...fixed,
    },
    ...(cursor ? { cursor } : {}),
  };
}

export function serializePublicCompanyDirectoryParams(options: {
  filters: PublicCompanyDirectoryFilters;
  cursor?: string | null;
}): URLSearchParams {
  const { filters } = options;
  const params = new URLSearchParams();
  const searchText = presentQueryValue(filters.searchText);
  const categorySlug = presentQueryValue(filters.categorySlug);
  const serviceSlug = presentQueryValue(filters.serviceSlug);
  const equipmentTypeSlug = presentQueryValue(filters.equipmentTypeSlug);
  const physicalCitySlug = presentQueryValue(filters.physicalCitySlug);
  const serviceAreaCitySlug = presentQueryValue(filters.serviceAreaCitySlug);
  const cursor = presentQueryValue(options.cursor);

  if (searchText) params.set("q", searchText);
  if (categorySlug) params.set("activity", categorySlug);
  if (serviceSlug) params.set("service", serviceSlug);
  if (equipmentTypeSlug) params.set("equipment", equipmentTypeSlug);
  if (physicalCitySlug) params.set("city", physicalCitySlug);
  if (serviceAreaCitySlug) params.set("serviceArea", serviceAreaCitySlug);
  if (filters.verified) params.set("verified", "true");
  if (filters.sale) params.set("sale", "true");
  if (filters.rental) params.set("rental", "true");
  if (filters.delivery) params.set("delivery", "true");
  if (filters.installation) params.set("installation", "true");
  if (filters.maintenance) params.set("maintenance", "true");
  if (cursor) params.set("cursor", cursor);
  return params;
}

export function countActivePublicCompanyFilters(
  filters: PublicCompanyDirectoryFilters,
) {
  return [
    filters.searchText,
    filters.categorySlug,
    filters.serviceSlug,
    filters.equipmentTypeSlug,
    filters.physicalCitySlug,
    filters.serviceAreaCitySlug,
    filters.verified,
    filters.sale,
    filters.rental,
    filters.delivery,
    filters.installation,
    filters.maintenance,
  ].filter(Boolean).length;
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
