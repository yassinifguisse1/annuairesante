import type { SeoDocument } from "@annuaire-sante/seo/contracts";
import { evaluateIndexability } from "@annuaire-sante/seo/indexability";

import {
  listIndexableAuthors,
  listPublishedArticles,
} from "@/lib/editorial";
import {
  getPublicDirectoryCatalogs,
  listPublishedCompanyEntriesForSitemap,
  listPublishedProfessionalEntriesForSitemap,
} from "@/lib/public-directory";
import type { AppLocale } from "@/i18n/locales";
import { moroccoPublishedLocales } from "@/routing/locales";
import { createRoutes } from "@/routing/routes";
import { getSiteOrigin } from "@/routing/site";
import {
  buildAuthorMetadata,
  buildCitiesHubMetadata,
  buildCityMetadata,
  buildCompaniesHubMetadata,
  buildCompanyCategoryCityMetadata,
  buildCompanyCategoryMetadata,
  buildEquipmentCityMetadata,
  buildEquipmentHubMetadata,
  buildEquipmentMetadata,
  buildGuideMetadata,
  buildGuidesHubMetadata,
  buildHomeCareHubMetadata,
  buildHomeMetadata,
  buildLegalPageMetadata,
  buildProfessionalsHubMetadata,
  buildServiceCityMetadata,
  buildServiceMetadata,
  buildSitePageMetadata,
  buildSpecialtyCityMetadata,
  buildSpecialtyMetadata,
  LEGAL_PAGE_KEYS,
  SITE_PAGE_KEYS,
} from "@/seo/builders";

export type SitemapEntry = {
  readonly url: string;
  readonly path: string;
};

type CountMap = Map<string, number>;

function increment(counts: CountMap, key: string) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function pairKey(left: string, right: string) {
  return left + "|" + right;
}

function localIndexability(count: number) {
  return evaluateIndexability({
    resultCount: count,
    hasUniqueMetadata: true,
    hasLocalRelevance: true,
    hasUsefulContent: count > 0,
  });
}

function buildEligibility(
  professionals: Awaited<
    ReturnType<typeof listPublishedProfessionalEntriesForSitemap>
  >,
  companies: Awaited<
    ReturnType<typeof listPublishedCompanyEntriesForSitemap>
  >,
) {
  const specialty = new Map<string, number>();
  const specialtyCity = new Map<string, number>();
  const companyCategory = new Map<string, number>();
  const companyCategoryCity = new Map<string, number>();
  const equipment = new Map<string, number>();
  const equipmentCity = new Map<string, number>();
  const service = new Map<string, number>();
  const serviceCity = new Map<string, number>();
  const city = new Map<string, number>();

  for (const provider of professionals) {
    for (const citySlug of provider.physicalCitySlugs) {
      increment(city, citySlug);
    }
    for (const specialtySlug of provider.specialtySlugs) {
      increment(specialty, specialtySlug);
      for (const citySlug of provider.physicalCitySlugs) {
        increment(specialtyCity, pairKey(specialtySlug, citySlug));
      }
    }
    for (const serviceSlug of provider.serviceSlugs) {
      increment(service, serviceSlug);
      for (const citySlug of provider.physicalCitySlugs) {
        increment(serviceCity, pairKey(serviceSlug, citySlug));
      }
    }
  }

  for (const provider of companies) {
    for (const citySlug of provider.physicalCitySlugs) {
      increment(city, citySlug);
    }
    for (const categorySlug of provider.categorySlugs) {
      increment(companyCategory, categorySlug);
      for (const citySlug of provider.physicalCitySlugs) {
        increment(companyCategoryCity, pairKey(categorySlug, citySlug));
      }
    }
    for (const equipmentSlug of provider.equipmentTypeSlugs) {
      increment(equipment, equipmentSlug);
      for (const citySlug of provider.physicalCitySlugs) {
        increment(equipmentCity, pairKey(equipmentSlug, citySlug));
      }
    }
    for (const serviceSlug of provider.serviceSlugs) {
      increment(service, serviceSlug);
      for (const citySlug of provider.physicalCitySlugs) {
        increment(serviceCity, pairKey(serviceSlug, citySlug));
      }
    }
  }

  return {
    specialty,
    specialtyCity,
    companyCategory,
    companyCategoryCity,
    equipment,
    equipmentCity,
    service,
    serviceCity,
    city,
  };
}

async function baseDocuments(locale: AppLocale): Promise<SeoDocument[]> {
  const documents = [
    buildHomeMetadata(locale),
    buildProfessionalsHubMetadata(locale),
    buildCompaniesHubMetadata(locale),
    buildEquipmentHubMetadata(locale),
    buildHomeCareHubMetadata(locale),
    buildCitiesHubMetadata(locale),
    buildGuidesHubMetadata(locale),
    ...SITE_PAGE_KEYS.map((page) => buildSitePageMetadata(locale, page)),
    ...LEGAL_PAGE_KEYS.map((page) => buildLegalPageMetadata(locale, page)),
  ];
  for (const article of (await listPublishedArticles(locale)).filter(
    (item) => item.searchVisibility === "index",
  )) {
    documents.push(
      buildGuideMetadata({
        locale,
        title: article.seoTitle,
        description: article.seoDescription,
        categoryName: article.category.name,
        slug: article.slug,
        indexability: "indexable",
      }),
    );
  }
  for (const author of await listIndexableAuthors(locale)) {
    documents.push(
      buildAuthorMetadata({
        locale,
        name: author.displayName,
        description: author.biography,
        slug: author.slug,
        indexability: "indexable",
      }),
    );
  }
  return documents;
}

export async function getIndexableSitemapEntries(): Promise<SitemapEntry[]> {
  const origin = getSiteOrigin();
  const [professionals, companies] = await Promise.all([
    listPublishedProfessionalEntriesForSitemap(),
    listPublishedCompanyEntriesForSitemap(),
  ]);
  const eligibility = buildEligibility(professionals, companies);
  const entries: SitemapEntry[] = [];

  for (const locale of moroccoPublishedLocales) {
    const routes = createRoutes(locale);
    const catalogs = await getPublicDirectoryCatalogs(locale);
    const documents = await baseDocuments(locale);

    for (const specialty of catalogs.specialties) {
      const name = specialty.name ?? specialty.slug;
      documents.push(
        buildSpecialtyMetadata({
          locale,
          name,
          breadcrumbName: name,
          slug: specialty.slug,
          indexability:
            (eligibility.specialty.get(specialty.slug) ?? 0) > 0
              ? "indexable"
              : "noindex",
        }),
      );
      for (const city of catalogs.cities) {
        const count =
          eligibility.specialtyCity.get(
            pairKey(specialty.slug, city.slug),
          ) ?? 0;
        if (count < 3) continue;
        documents.push(
          buildSpecialtyCityMetadata({
            locale,
            specialtyName: name,
            specialtyBreadcrumbName: name,
            specialtySlug: specialty.slug,
            cityName: city.name ?? city.slug,
            citySlug: city.slug,
            indexability: localIndexability(count),
          }),
        );
      }
    }

    for (const item of catalogs.companyCategories) {
      const name = item.name ?? item.slug;
      documents.push(
        buildCompanyCategoryMetadata({
          locale,
          name,
          slug: item.slug,
          indexability:
            (eligibility.companyCategory.get(item.slug) ?? 0) > 0
              ? "indexable"
              : "noindex",
        }),
      );
      for (const city of catalogs.cities) {
        const count =
          eligibility.companyCategoryCity.get(pairKey(item.slug, city.slug)) ??
          0;
        if (count < 3) continue;
        documents.push(
          buildCompanyCategoryCityMetadata({
            locale,
            categoryName: name,
            categorySlug: item.slug,
            cityName: city.name ?? city.slug,
            citySlug: city.slug,
            indexability: localIndexability(count),
          }),
        );
      }
    }

    for (const item of catalogs.equipmentTypes) {
      const name = item.name ?? item.slug;
      documents.push(
        buildEquipmentMetadata({
          locale,
          name,
          slug: item.slug,
          indexability:
            (eligibility.equipment.get(item.slug) ?? 0) > 0
              ? "indexable"
              : "noindex",
        }),
      );
      for (const city of catalogs.cities) {
        const count =
          eligibility.equipmentCity.get(pairKey(item.slug, city.slug)) ?? 0;
        if (count < 3) continue;
        documents.push(
          buildEquipmentCityMetadata({
            locale,
            productName: name,
            productSlug: item.slug,
            cityName: city.name ?? city.slug,
            citySlug: city.slug,
            indexability: localIndexability(count),
          }),
        );
      }
    }

    for (const item of catalogs.services) {
      const name = item.name ?? item.slug;
      documents.push(
        buildServiceMetadata({
          locale,
          name,
          slug: item.slug,
          indexability:
            (eligibility.service.get(item.slug) ?? 0) > 0
              ? "indexable"
              : "noindex",
        }),
      );
      for (const city of catalogs.cities) {
        const count =
          eligibility.serviceCity.get(pairKey(item.slug, city.slug)) ?? 0;
        if (count < 3) continue;
        documents.push(
          buildServiceCityMetadata({
            locale,
            serviceName: name,
            serviceSlug: item.slug,
            cityName: city.name ?? city.slug,
            citySlug: city.slug,
            indexability: localIndexability(count),
          }),
        );
      }
    }

    for (const item of catalogs.cities) {
      const count = eligibility.city.get(item.slug) ?? 0;
      documents.push(
        buildCityMetadata({
          locale,
          name: item.name ?? item.slug,
          slug: item.slug,
          indexability: localIndexability(count),
        }),
      );
    }

    for (const document of documents) {
      if (document.robots.index) {
        entries.push({
          path: document.canonicalPath,
          url: origin + document.canonicalPath,
        });
      }
    }
    for (const provider of professionals) {
      const path = routes.professional(provider.slug);
      entries.push({ path, url: origin + path });
    }
    for (const provider of companies) {
      const path = routes.company(provider.slug);
      entries.push({ path, url: origin + path });
      for (const productSlug of provider.productSlugs) {
        const productPath = routes.companyProduct(provider.slug, productSlug);
        entries.push({ path: productPath, url: origin + productPath });
      }
    }
  }

  return entries;
}
