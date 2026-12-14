import { fetchQuery } from "convex/nextjs";
import { cache } from "react";

import { api } from "@/convex/_generated/api";
import type {
  PublicCompanyDirectoryFilters,
  PublicCompanyDirectoryPage,
  PublicDirectoryCatalogs,
  PublicDirectoryOption,
  PublicProfessionalDirectoryFilters,
  PublicProfessionalDirectoryPage,
} from "@/domain/public-directory";
import type { AppLocale } from "@/i18n/locales";

const PUBLIC_DIRECTORY_PAGE_SIZE = 12;

type LocalizedCatalogDocument = {
  key?: string;
  slug: string;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};

function localizedName(
  item: LocalizedCatalogDocument,
  locale: AppLocale,
): string | null {
  if (locale === "fr") return item.nameFr;
  if (locale === "ar") return item.nameAr;
  return item.nameEn?.trim() || null;
}

function publicOption(
  item: LocalizedCatalogDocument,
  locale: AppLocale,
): PublicDirectoryOption {
  return {
    key: item.key ?? item.slug,
    slug: item.slug,
    name: localizedName(item, locale),
  };
}

export const getPublishedProfessional = cache(
  async (slug: string, locale: AppLocale) =>
    await fetchQuery(
      api.professionals.queries.getPublishedProfessionalBySlug,
      { slug, locale },
    ),
);

export const getPublishedCompany = cache(
  async (slug: string, locale: AppLocale) =>
    await fetchQuery(api.companies.queries.getPublishedCompanyBySlug, {
      slug,
      locale,
    }),
);

export const getPublishedProduct = cache(
  async (companySlug: string, productSlug: string, locale: AppLocale) =>
    await fetchQuery(api.publicDirectory.queries.getPublishedProduct, {
      companySlug,
      productSlug,
      locale,
    }),
);

export async function listPublishedProductsOfType(
  equipmentTypeSlug: string,
  locale: AppLocale,
) {
  return await fetchQuery(api.publicDirectory.queries.listPublishedProductsOfType, {
    equipmentTypeSlug,
    locale,
  });
}

/** Cached per request: the search page reads it to choose a page, then to show it. */
export const searchPublishedProducts = cache(
  async (
    searchText: string,
    physicalCitySlug: string | undefined,
    locale: AppLocale,
  ) =>
    await fetchQuery(api.publicDirectory.queries.searchPublishedProducts, {
      searchText,
      locale,
      ...(physicalCitySlug ? { physicalCitySlug } : {}),
    }),
);

export async function getPublicDirectoryCatalogs(
  locale: AppLocale,
): Promise<PublicDirectoryCatalogs> {
  const [
    professions,
    specialties,
    services,
    companyCategories,
    equipmentTypes,
    cities,
    languages,
  ] = await Promise.all([
    fetchQuery(api.taxonomies.queries.listActiveProfessions, {}),
    fetchQuery(api.taxonomies.queries.listActiveSpecialties, {}),
    fetchQuery(api.taxonomies.queries.listActiveServices, {}),
    fetchQuery(api.taxonomies.queries.listActiveCompanyCategories, {}),
    fetchQuery(api.taxonomies.queries.listActiveEquipmentTypes, {}),
    fetchQuery(api.geography.queries.listActiveCities, {}),
    fetchQuery(api.professionals.queries.listSpokenLanguages, {}),
  ]);

  return {
    professions: professions.map((item) => publicOption(item, locale)),
    specialties: specialties.map((item) => publicOption(item, locale)),
    services: services.map((item) => publicOption(item, locale)),
    companyCategories: companyCategories.map((item) =>
      publicOption(item, locale),
    ),
    equipmentTypes: equipmentTypes.map((item) => publicOption(item, locale)),
    cities: cities.map((item) => publicOption(item, locale)),
    languages: languages.map((item) => publicOption(item, locale)),
  };
}

export type PublicCatalogGroup = {
  key: string;
  slug: string;
  name: string | null;
  items: readonly (PublicDirectoryOption & { name: string })[];
};

export type PublicGroupedCatalog = {
  groups: readonly PublicCatalogGroup[];
  cities: readonly (PublicDirectoryOption & { name: string })[];
};

function groupCatalog<
  Category extends LocalizedCatalogDocument & { _id: string },
  Item extends LocalizedCatalogDocument,
>(
  categories: readonly Category[],
  items: readonly Item[],
  categoryIdOf: (item: Item) => string,
  locale: AppLocale,
): PublicCatalogGroup[] {
  const byCategory = new Map<string, (PublicDirectoryOption & { name: string })[]>();
  for (const item of items) {
    const option = publicOption(item, locale);
    if (option.name === null) continue;
    const categoryId = categoryIdOf(item);
    const bucket = byCategory.get(categoryId) ?? [];
    bucket.push({ ...option, name: option.name });
    byCategory.set(categoryId, bucket);
  }
  return categories.flatMap((category) => {
    const groupItems = byCategory.get(category._id);
    if (!groupItems || groupItems.length === 0) return [];
    return [{ ...publicOption(category, locale), items: groupItems }];
  });
}

function namedOptions(
  items: readonly LocalizedCatalogDocument[],
  locale: AppLocale,
) {
  return items.flatMap((item) => {
    const option = publicOption(item, locale);
    return option.name === null ? [] : [{ ...option, name: option.name }];
  });
}

/**
 * Home-care hub read model: active services grouped by their active service
 * category, in catalog sort order. Services whose category is inactive are
 * intentionally hidden so the hub never shows an unlabelled bucket.
 */
export const getPublicServiceCatalog = cache(
  async (locale: AppLocale): Promise<PublicGroupedCatalog> => {
    const [categories, services, cities] = await Promise.all([
      fetchQuery(api.taxonomies.queries.listActiveServiceCategories, {}),
      fetchQuery(api.taxonomies.queries.listActiveServices, {}),
      fetchQuery(api.geography.queries.listActiveCities, {}),
    ]);
    return {
      groups: groupCatalog(
        categories,
        services,
        (service) => service.serviceCategoryId,
        locale,
      ),
      cities: namedOptions(cities, locale),
    };
  },
);

/** Medical-equipment hub read model: active equipment types per category. */
export const getPublicEquipmentCatalog = cache(
  async (locale: AppLocale): Promise<PublicGroupedCatalog> => {
    const [categories, equipmentTypes, cities] = await Promise.all([
      fetchQuery(api.taxonomies.queries.listActiveEquipmentCategories, {}),
      fetchQuery(api.taxonomies.queries.listActiveEquipmentTypes, {}),
      fetchQuery(api.geography.queries.listActiveCities, {}),
    ]);
    return {
      groups: groupCatalog(
        categories,
        equipmentTypes,
        (equipment) => equipment.equipmentCategoryId,
        locale,
      ),
      cities: namedOptions(cities, locale),
    };
  },
);

export const getPublicSpecialty = cache(
  async (slug: string, locale: AppLocale): Promise<PublicDirectoryOption | null> => {
    const specialty = await fetchQuery(
      api.taxonomies.queries.getSpecialtyBySlug,
      { slug },
    );
    return specialty ? publicOption(specialty, locale) : null;
  },
);

export const getPublicCity = cache(
  async (slug: string, locale: AppLocale): Promise<PublicDirectoryOption | null> => {
    const city = await fetchQuery(api.geography.queries.getCityBySlug, { slug });
    return city ? publicOption(city, locale) : null;
  },
);

export const getPublicService = cache(
  async (slug: string, locale: AppLocale): Promise<PublicDirectoryOption | null> => {
    const service = await fetchQuery(api.taxonomies.queries.getServiceBySlug, {
      slug,
    });
    return service ? publicOption(service, locale) : null;
  },
);

export const getPublicCompanyCategory = cache(
  async (slug: string, locale: AppLocale): Promise<PublicDirectoryOption | null> => {
    const category = await fetchQuery(
      api.taxonomies.queries.getCompanyCategoryBySlug,
      { slug },
    );
    return category ? publicOption(category, locale) : null;
  },
);

export const getPublicEquipmentType = cache(
  async (slug: string, locale: AppLocale): Promise<PublicDirectoryOption | null> => {
    const equipment = await fetchQuery(
      api.taxonomies.queries.getEquipmentTypeBySlug,
      { slug },
    );
    return equipment ? publicOption(equipment, locale) : null;
  },
);

export async function getPublishedProfessionalCards(options: {
  locale: AppLocale;
  filters: PublicProfessionalDirectoryFilters;
  cursor?: string;
  pageSize?: number;
}): Promise<PublicProfessionalDirectoryPage> {
  const { filters } = options;
  const result = await fetchQuery(
    api.publicDirectory.queries.listPublishedProfessionalCards,
    {
      locale: options.locale,
      paginationOpts: {
        cursor: options.cursor ?? null,
        numItems: options.pageSize ?? PUBLIC_DIRECTORY_PAGE_SIZE,
      },
      ...(filters.searchText ? { searchText: filters.searchText } : {}),
      ...(filters.professionSlug
        ? { professionSlug: filters.professionSlug }
        : {}),
      ...(filters.specialtySlug
        ? { specialtySlug: filters.specialtySlug }
        : {}),
      ...(filters.serviceSlug ? { serviceSlug: filters.serviceSlug } : {}),
      ...(filters.physicalCitySlug
        ? { physicalCitySlug: filters.physicalCitySlug }
        : {}),
      ...(filters.serviceAreaCitySlug
        ? { serviceAreaCitySlug: filters.serviceAreaCitySlug }
        : {}),
      ...(filters.languageKey ? { languageKey: filters.languageKey } : {}),
      ...(filters.verified ? { verified: true } : {}),
    },
  );
  return {
    items: result.page,
    continueCursor: result.continueCursor,
    isDone: result.isDone,
  };
}

export async function getPublishedCompanyCards(options: {
  locale: AppLocale;
  filters: PublicCompanyDirectoryFilters;
  cursor?: string;
  pageSize?: number;
}): Promise<PublicCompanyDirectoryPage> {
  const { filters } = options;
  const result = await fetchQuery(
    api.publicDirectory.queries.listPublishedCompanyCards,
    {
      locale: options.locale,
      paginationOpts: {
        cursor: options.cursor ?? null,
        numItems: options.pageSize ?? PUBLIC_DIRECTORY_PAGE_SIZE,
      },
      capabilities: {
        sale: filters.sale,
        rental: filters.rental,
        delivery: filters.delivery,
        installation: filters.installation,
        maintenance: filters.maintenance,
      },
      ...(filters.searchText ? { searchText: filters.searchText } : {}),
      ...(filters.categorySlug
        ? { categorySlug: filters.categorySlug }
        : {}),
      ...(filters.serviceSlug ? { serviceSlug: filters.serviceSlug } : {}),
      ...(filters.equipmentTypeSlug
        ? { equipmentTypeSlug: filters.equipmentTypeSlug }
        : {}),
      ...(filters.physicalCitySlug
        ? { physicalCitySlug: filters.physicalCitySlug }
        : {}),
      ...(filters.serviceAreaCitySlug
        ? { serviceAreaCitySlug: filters.serviceAreaCitySlug }
        : {}),
      ...(filters.verified ? { verified: true } : {}),
    },
  );
  return {
    items: result.page,
    continueCursor: result.continueCursor,
    isDone: result.isDone,
  };
}

const MAXIMUM_SITEMAP_PROVIDERS = 50_000;
const MAXIMUM_REFILL_READS = 10;
const INDEXABILITY_PAGE_SIZE = 24;
/** A public page view must stay cheap: past about 950 candidates it stays out of search engines. */
const MAXIMUM_INDEXABILITY_READS = 40;

/**
 * One indexed read can be underfilled, even empty, when its candidates are
 * drafts or Companies of another city. Read on until `minimum` Companies are
 * found, the results end, or `maximumReads` is reached.
 */
async function refillPublishedCompanyCards(
  options: Parameters<typeof getPublishedCompanyCards>[0] & {
    minimum: number;
    refillSize: number;
    maximumReads: number;
  },
): Promise<PublicCompanyDirectoryPage> {
  let result = await getPublishedCompanyCards(options);
  const items = [...result.items];
  for (
    let reads = 1;
    reads < options.maximumReads &&
    items.length < options.minimum &&
    !result.isDone;
    reads += 1
  ) {
    result = await getPublishedCompanyCards({
      ...options,
      pageSize: options.refillSize,
      cursor: result.continueCursor,
    });
    items.push(...result.items);
  }
  return { ...result, items };
}

/** A page of Company results for a landing page, never empty while a near one is not. */
export async function getLandingCompanyCards(options: {
  locale: AppLocale;
  filters: PublicCompanyDirectoryFilters;
  cursor?: string;
}): Promise<PublicCompanyDirectoryPage> {
  return await refillPublishedCompanyCards({
    ...options,
    minimum: PUBLIC_DIRECTORY_PAGE_SIZE,
    refillSize: PUBLIC_DIRECTORY_PAGE_SIZE,
    maximumReads: MAXIMUM_REFILL_READS,
  });
}

/**
 * Whether a Company Category (in one city, if given) has `minimum` published
 * Companies. It reads far enough for page robots to agree with the sitemap,
 * up to MAXIMUM_INDEXABILITY_READS.
 */
export async function hasPublishedCompaniesInCategory(options: {
  locale: AppLocale;
  categorySlug: string;
  citySlug?: string;
  minimum: number;
}): Promise<boolean> {
  const { items } = await refillPublishedCompanyCards({
    locale: options.locale,
    filters: {
      categorySlug: options.categorySlug,
      ...(options.citySlug ? { physicalCitySlug: options.citySlug } : {}),
      verified: false,
      sale: false,
      rental: false,
      delivery: false,
      installation: false,
      maintenance: false,
    },
    pageSize: options.minimum,
    minimum: options.minimum,
    refillSize: INDEXABILITY_PAGE_SIZE,
    maximumReads: MAXIMUM_INDEXABILITY_READS,
  });
  return items.length >= options.minimum;
}

export async function listPublishedProfessionalEntriesForSitemap(): Promise<
  Array<{
    slug: string;
    specialtySlugs: string[];
    serviceSlugs: string[];
    physicalCitySlugs: string[];
  }>
> {
  const entries: Array<{
    slug: string;
    specialtySlugs: string[];
    serviceSlugs: string[];
    physicalCitySlugs: string[];
  }> = [];
  let cursor: string | null = null;
  let isDone = false;
  while (!isDone && entries.length < MAXIMUM_SITEMAP_PROVIDERS) {
    const result: {
      page: Array<{
        slug: string;
        specialtySlugs: string[];
        serviceSlugs: string[];
        physicalCitySlugs: string[];
      }>;
      continueCursor: string;
      isDone: boolean;
    } = await fetchQuery(
      api.publicDirectory.queries.listPublishedProfessionalSitemapEntries,
      { paginationOpts: { cursor, numItems: 24 } },
    );
    entries.push(...result.page);
    cursor = result.continueCursor;
    isDone = result.isDone;
  }
  return entries;
}

export async function listPublishedCompanyEntriesForSitemap(): Promise<
  Array<{
    slug: string;
    categorySlugs: string[];
    serviceSlugs: string[];
    equipmentTypeSlugs: string[];
    productSlugs: string[];
    physicalCitySlugs: string[];
  }>
> {
  const entries: Array<{
    slug: string;
    categorySlugs: string[];
    serviceSlugs: string[];
    equipmentTypeSlugs: string[];
    productSlugs: string[];
    physicalCitySlugs: string[];
  }> = [];
  let cursor: string | null = null;
  let isDone = false;
  while (!isDone && entries.length < MAXIMUM_SITEMAP_PROVIDERS) {
    const result: {
      page: Array<{
        slug: string;
        categorySlugs: string[];
        serviceSlugs: string[];
        equipmentTypeSlugs: string[];
    productSlugs: string[];
        physicalCitySlugs: string[];
      }>;
      continueCursor: string;
      isDone: boolean;
    } = await fetchQuery(
      api.publicDirectory.queries.listPublishedCompanySitemapEntries,
      { paginationOpts: { cursor, numItems: 24 } },
    );
    entries.push(...result.page);
    cursor = result.continueCursor;
    isDone = result.isDone;
  }
  return entries;
}
