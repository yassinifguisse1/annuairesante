import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { HomeCareDirectoryPage } from "@/components/home-care/home-care-directory-page";
import {
  findHomeCareCity,
  findHomeCareService,
  getHomeCareDirectoryIndexability,
  localizeHomeCareCity,
  localizeHomeCareService,
  queryHomeCareDirectory,
} from "@/config/home-care-directory";
import { EMPTY_HOME_CARE_DIRECTORY_FILTERS } from "@/domain/home-care-directory";
import {
  parseHomeCareDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { findCombinationOverride } from "@/routing/fixtures";
import type { AppLocale } from "@/i18n/locales";
import {
  redirectHomeCareServiceIfNeeded,
  requireAppLocale,
} from "@/routing/resolve";
import { buildServiceCityMetadata } from "@/seo/builders";
import { buildHomeCareDirectoryJsonLd } from "@/seo/home-care-directory-json-ld";
import { interpolate } from "@/seo/messages";
import { metadataWithFilters } from "@/seo/page-metadata";

type HomeCareServiceCityPageProps = {
  params: Promise<{ locale: string; service: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamicParams = true;

function requireDirectoryContext(serviceSlug: string, citySlug: string) {
  const service = findHomeCareService(serviceSlug);
  const city = findHomeCareCity(citySlug);
  if (!service || !city) notFound();
  return { service, city };
}

function getBaseResultCount(
  locale: AppLocale,
  serviceSlug: string,
  citySlug: string,
) {
  return queryHomeCareDirectory({
    locale,
    serviceSlug,
    citySlug,
    filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

function resolveIndexability(
  locale: AppLocale,
  serviceSlug: string,
  citySlug: string,
) {
  const override = findCombinationOverride(
    "home-care-city",
    serviceSlug,
    citySlug,
  );

  return getHomeCareDirectoryIndexability({
    kind: "service-city",
    resultCount: getBaseResultCount(locale, serviceSlug, citySlug),
    ...(override ? { explicitStatus: override.indexability } : {}),
  });
}

export async function generateMetadata({
  params,
  searchParams,
}: HomeCareServiceCityPageProps): Promise<Metadata> {
  const { locale: localeParam, service: serviceSlug, ville } = await params;
  const locale = requireAppLocale(localeParam);
  redirectHomeCareServiceIfNeeded(locale, serviceSlug);
  const context = requireDirectoryContext(serviceSlug, ville);
  const service = localizeHomeCareService(context.service, locale);
  const city = localizeHomeCareCity(context.city, locale);
  const indexability = resolveIndexability(locale, service.slug, city.slug);

  return metadataWithFilters(
    buildServiceCityMetadata({
      locale,
      serviceName: service.name,
      serviceSlug: service.slug,
      cityName: city.name,
      citySlug: city.slug,
      title: interpolate(service.seoTitleCity, { city: city.name }),
      description: interpolate(service.seoDescriptionCity, { city: city.name }),
      indexability: indexability.status,
    }),
    searchParams,
  );
}

export default async function HomeCareServiceCityPage({
  params,
  searchParams,
}: HomeCareServiceCityPageProps) {
  const { locale: localeParam, service: serviceSlug, ville } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  redirectHomeCareServiceIfNeeded(locale, serviceSlug);
  const context = requireDirectoryContext(serviceSlug, ville);
  const service = localizeHomeCareService(context.service, locale);
  const city = localizeHomeCareCity(context.city, locale);
  const query = parseHomeCareDirectoryParams(await searchParams);
  const result = queryHomeCareDirectory({
    locale,
    serviceSlug: service.slug,
    citySlug: city.slug,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const indexability = resolveIndexability(locale, service.slug, city.slug);
  const document = buildServiceCityMetadata({
    locale,
    serviceName: service.name,
    serviceSlug: service.slug,
    cityName: city.name,
    citySlug: city.slug,
    title: interpolate(service.seoTitleCity, { city: city.name }),
    description: interpolate(service.seoDescriptionCity, { city: city.name }),
    indexability: indexability.status,
  });
  const t = await getTranslations("homeCareDirectory");
  const jsonLd = buildHomeCareDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <HomeCareDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        cityName={city.name}
        citySlug={city.slug}
        context="city"
        filters={query.filters}
        intro={interpolate(service.introCity, { city: city.name })}
        locale={locale}
        localSupport={t("localSupport", { city: city.name })}
        result={result}
        serviceName={service.name}
        serviceSlug={service.slug}
        sort={query.sort}
        title={interpolate(service.h1City, { city: city.name })}
      />
    </>
  );
}
