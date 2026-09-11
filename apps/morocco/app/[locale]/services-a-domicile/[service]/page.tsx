import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { HomeCareDirectoryPage } from "@/components/home-care/home-care-directory-page";
import {
  findHomeCareService,
  getHomeCareDirectoryIndexability,
  HOME_CARE_SERVICES,
  localizeHomeCareService,
  queryHomeCareDirectory,
} from "@/config/home-care-directory";
import { EMPTY_HOME_CARE_DIRECTORY_FILTERS } from "@/domain/home-care-directory";
import type { AppLocale } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import {
  parseHomeCareDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import {
  redirectHomeCareServiceIfNeeded,
  requireAppLocale,
} from "@/routing/resolve";
import { buildServiceMetadata } from "@/seo/builders";
import { buildHomeCareDirectoryJsonLd } from "@/seo/home-care-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type HomeCareServicePageProps = {
  params: Promise<{ locale: string; service: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    HOME_CARE_SERVICES.map((service) => ({
      locale,
      service: service.slug,
    })),
  );
}

function requireService(slug: string) {
  const service = findHomeCareService(slug);
  if (!service) notFound();
  return service;
}

function getBaseResultCount(locale: AppLocale, serviceSlug: string) {
  return queryHomeCareDirectory({
    locale,
    serviceSlug,
    filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

export async function generateMetadata({
  params,
  searchParams,
}: HomeCareServicePageProps): Promise<Metadata> {
  const { locale: localeParam, service: serviceSlug } = await params;
  const locale = requireAppLocale(localeParam);
  redirectHomeCareServiceIfNeeded(locale, serviceSlug);
  const service = localizeHomeCareService(requireService(serviceSlug), locale);
  const indexability = getHomeCareDirectoryIndexability({
    kind: "service",
    resultCount: getBaseResultCount(locale, service.slug),
  });

  return metadataWithFilters(
    buildServiceMetadata({
      locale,
      name: service.name,
      slug: service.slug,
      title: service.seoTitle,
      description: service.seoDescription,
      indexability: indexability.status,
    }),
    searchParams,
  );
}

export default async function HomeCareServicePage({
  params,
  searchParams,
}: HomeCareServicePageProps) {
  const { locale: localeParam, service: serviceSlug } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  redirectHomeCareServiceIfNeeded(locale, serviceSlug);
  const service = localizeHomeCareService(requireService(serviceSlug), locale);
  const query = parseHomeCareDirectoryParams(await searchParams);
  const result = queryHomeCareDirectory({
    locale,
    serviceSlug: service.slug,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const indexability = getHomeCareDirectoryIndexability({
    kind: "service",
    resultCount: getBaseResultCount(locale, service.slug),
  });
  const document = buildServiceMetadata({
    locale,
    name: service.name,
    slug: service.slug,
    title: service.seoTitle,
    description: service.seoDescription,
    indexability: indexability.status,
  });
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
        context="service"
        filters={query.filters}
        intro={service.intro}
        locale={locale}
        result={result}
        serviceName={service.name}
        serviceSlug={service.slug}
        sort={query.sort}
        title={service.h1}
      />
    </>
  );
}
