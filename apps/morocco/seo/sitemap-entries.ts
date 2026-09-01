import {
  listIndexableAuthors,
  listPublishedArticles,
} from "@/config/editorial";
import {
  EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
  type EquipmentDirectoryQuery,
} from "@/domain/equipment-directory";
import {
  EMPTY_HOME_CARE_DIRECTORY_FILTERS,
  type HomeCareDirectoryQuery,
} from "@/domain/home-care-directory";
import {
  EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
  type ProfessionalDirectoryQuery,
} from "@/domain/professional-directory";

import {
  EQUIPMENT_CITIES,
  EQUIPMENT_TYPES,
  getEquipmentDirectoryIndexability,
  localizeEquipmentCity,
  localizeEquipmentType,
  queryEquipmentDirectory,
} from "@/config/equipment-directory";
import {
  CITY_DIRECTORY,
  getCityDirectoryIndexability,
  localizeCityDirectoryEntry,
  queryCityDirectoryPreview,
} from "@/config/city-directory";
import {
  getHomeCareDirectoryIndexability,
  HOME_CARE_CITIES,
  HOME_CARE_SERVICES,
  localizeHomeCareCity,
  localizeHomeCareService,
  queryHomeCareDirectory,
} from "@/config/home-care-directory";
import {
  getDirectoryIndexability,
  localizeCity,
  localizeSpecialty,
  PROFESSIONAL_CITIES,
  PROFESSIONAL_SPECIALTIES,
  queryProfessionalDirectory,
} from "@/config/professional-directory";
import { moroccoPublishedLocales } from "@/routing/locales";
import { getSiteOrigin } from "@/routing/site";
import {
  buildEquipmentCityMetadata,
  buildAuthorMetadata,
  buildCitiesHubMetadata,
  buildCityMetadata,
  buildEquipmentHubMetadata,
  buildEquipmentMetadata,
  buildHomeCareHubMetadata,
  buildHomeMetadata,
  buildGuideMetadata,
  buildGuidesHubMetadata,
  buildProfessionalsHubMetadata,
  buildServiceCityMetadata,
  buildServiceMetadata,
  buildSpecialtyCityMetadata,
  buildSpecialtyMetadata,
} from "@/seo/builders";
import { interpolate } from "@/seo/messages";

export type SitemapEntry = {
  readonly url: string;
  readonly path: `/${string}`;
};

function countProfessionalResults(
  query: Omit<ProfessionalDirectoryQuery, "filters" | "sort" | "limit">,
): number {
  return queryProfessionalDirectory({
    ...query,
    filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

function countEquipmentResults(
  query: Omit<EquipmentDirectoryQuery, "filters" | "sort" | "limit">,
): number {
  return queryEquipmentDirectory({
    ...query,
    filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

function countHomeCareResults(
  query: Omit<HomeCareDirectoryQuery, "filters" | "sort" | "limit">,
): number {
  return queryHomeCareDirectory({
    ...query,
    filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

export function getIndexableSitemapEntries(): SitemapEntry[] {
  const origin = getSiteOrigin();

  return moroccoPublishedLocales.flatMap((locale) => {
    const documents = [
      buildHomeMetadata(locale),
      buildProfessionalsHubMetadata(locale),
      buildEquipmentHubMetadata(locale),
      buildHomeCareHubMetadata(locale),
      buildCitiesHubMetadata(locale),
      buildGuidesHubMetadata(locale),
    ];

    for (const article of listPublishedArticles(locale)) {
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

    for (const author of listIndexableAuthors(locale)) {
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

    for (const specialtyDefinition of PROFESSIONAL_SPECIALTIES) {
      const specialty = localizeSpecialty(specialtyDefinition, locale);
      const specialtyCount = countProfessionalResults({
        locale,
        specialtySlug: specialty.slug,
      });
      const specialtyIndexability = getDirectoryIndexability({
        kind: "specialty",
        resultCount: specialtyCount,
      });

      documents.push(
        buildSpecialtyMetadata({
          locale,
          name: specialty.pluralName,
          breadcrumbName: specialty.name,
          slug: specialty.slug,
          indexability: specialtyIndexability.status,
        }),
      );

      for (const cityDefinition of PROFESSIONAL_CITIES) {
        const city = localizeCity(cityDefinition, locale);
        const cityCount = countProfessionalResults({
          locale,
          specialtySlug: specialty.slug,
          citySlug: city.slug,
        });
        const cityIndexability = getDirectoryIndexability({
          kind: "specialty-city",
          resultCount: cityCount,
        });

        documents.push(
          buildSpecialtyCityMetadata({
            locale,
            specialtyName: specialty.pluralName,
            specialtyBreadcrumbName: specialty.name,
            specialtySlug: specialty.slug,
            cityName: city.name,
            citySlug: city.slug,
            indexability: cityIndexability.status,
          }),
        );
      }
    }

    for (const typeDefinition of EQUIPMENT_TYPES) {
      const product = localizeEquipmentType(typeDefinition, locale);
      const productCount = countEquipmentResults({
        locale,
        productSlug: product.slug,
      });
      const productIndexability = getEquipmentDirectoryIndexability({
        kind: "product",
        resultCount: productCount,
      });

      documents.push(
        buildEquipmentMetadata({
          locale,
          name: product.name,
          slug: product.slug,
          indexability: productIndexability.status,
        }),
      );

      for (const cityDefinition of EQUIPMENT_CITIES) {
        const city = localizeEquipmentCity(cityDefinition, locale);
        const cityCount = countEquipmentResults({
          locale,
          productSlug: product.slug,
          citySlug: city.slug,
        });
        const cityIndexability = getEquipmentDirectoryIndexability({
          kind: "product-city",
          resultCount: cityCount,
        });

        documents.push(
          buildEquipmentCityMetadata({
            locale,
            productName: product.name,
            productSlug: product.slug,
            cityName: city.name,
            citySlug: city.slug,
            indexability: cityIndexability.status,
          }),
        );
      }
    }

    for (const serviceDefinition of HOME_CARE_SERVICES) {
      const service = localizeHomeCareService(serviceDefinition, locale);
      const serviceCount = countHomeCareResults({
        locale,
        serviceSlug: service.slug,
      });
      const serviceIndexability = getHomeCareDirectoryIndexability({
        kind: "service",
        resultCount: serviceCount,
      });

      documents.push(
        buildServiceMetadata({
          locale,
          name: service.name,
          slug: service.slug,
          title: service.seoTitle,
          description: service.seoDescription,
          indexability: serviceIndexability.status,
        }),
      );

      for (const cityDefinition of HOME_CARE_CITIES) {
        const city = localizeHomeCareCity(cityDefinition, locale);
        const cityCount = countHomeCareResults({
          locale,
          serviceSlug: service.slug,
          citySlug: city.slug,
        });
        const cityIndexability = getHomeCareDirectoryIndexability({
          kind: "service-city",
          resultCount: cityCount,
        });

        documents.push(
          buildServiceCityMetadata({
            locale,
            serviceName: service.name,
            serviceSlug: service.slug,
            cityName: city.name,
            citySlug: city.slug,
            title: interpolate(service.seoTitleCity, { city: city.name }),
            description: interpolate(service.seoDescriptionCity, {
              city: city.name,
            }),
            indexability: cityIndexability.status,
          }),
        );
      }
    }

    for (const cityDefinition of CITY_DIRECTORY) {
      if (!cityDefinition.active) {
        continue;
      }

      const city = localizeCityDirectoryEntry(cityDefinition, locale);
      const preview = queryCityDirectoryPreview(locale, city.slug);

      documents.push(
        buildCityMetadata({
          locale,
          name: city.name,
          slug: city.slug,
          title: city.seoTitle,
          description: city.seoDescription,
          indexability: getCityDirectoryIndexability({
            kind: "city",
            providerTotal: preview.providerTotal,
          }).status,
        }),
      );
    }

    return documents.flatMap((document) =>
      document.robots.index
        ? [
            {
              path: document.canonicalPath,
              url: `${origin}${document.canonicalPath}`,
            },
          ]
        : [],
    );
  });
}
