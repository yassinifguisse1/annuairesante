import { evaluateIndexability } from "@annuaire-sante/seo/indexability";
import { serializeJsonLd } from "@/seo/json-ld";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverySkeleton } from "@/components/loading/public-skeletons";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PublicProviderDiscoveryPage } from "@/components/public-directory/public-discovery-pages";
import {
  getPublicCity,
  getPublicService,
  getPublishedCompanyCards,
  getPublishedProfessionalCards,
} from "@/lib/public-directory";
import type { DirectorySearchParams } from "@/routing/filters";
import {
  parseDiscoveryPaginationParams,
  serializeDiscoveryPaginationParams,
} from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import {
  redirectHomeCareServiceIfNeeded,
  requireAppLocale,
} from "@/routing/resolve";
import { withSearchParams } from "@/routing/routes";
import { buildServiceCityMetadata } from "@/seo/builders";
import { buildHomeCareDirectoryJsonLd } from "@/seo/home-care-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type HomeCareServiceCityPageProps = {
  params: Promise<{ locale: string; service: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

async function resolveContext(
  locale: ReturnType<typeof requireAppLocale>,
  serviceSlug: string,
  citySlug: string,
) {
  redirectHomeCareServiceIfNeeded(locale, serviceSlug);
  const [service, city] = await Promise.all([
    getPublicService(serviceSlug, locale),
    getPublicCity(citySlug, locale),
  ]);
  if (!service || !city) notFound();
  return { service, city };
}

async function results(
  locale: ReturnType<typeof requireAppLocale>,
  serviceSlug: string,
  citySlug: string,
  pageSize: number,
  cursors: { professionalCursor?: string; companyCursor?: string },
) {
  return await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: {
        serviceSlug,
        physicalCitySlug: citySlug,
        verified: false,
      },
      pageSize,
      ...(cursors.professionalCursor
        ? { cursor: cursors.professionalCursor }
        : {}),
    }),
    getPublishedCompanyCards({
      locale,
      filters: {
        serviceSlug,
        physicalCitySlug: citySlug,
        verified: false,
        sale: false,
        rental: false,
        delivery: false,
        installation: false,
        maintenance: false,
      },
      pageSize,
      ...(cursors.companyCursor ? { cursor: cursors.companyCursor } : {}),
    }),
  ]);
}

function indexability(count: number) {
  return evaluateIndexability({
    resultCount: count,
    hasUniqueMetadata: true,
    hasLocalRelevance: true,
    hasUsefulContent: count > 0,
  });
}

export async function generateMetadata({
  params,
  searchParams,
}: HomeCareServiceCityPageProps): Promise<Metadata> {
  const { locale: localeParam, service: serviceSlug, ville } = await params;
  const locale = requireAppLocale(localeParam);
  const { service, city } = await resolveContext(locale, serviceSlug, ville);
  const [professionals, companies] = await results(
    locale,
    service.slug,
    city.slug,
    3,
    {},
  );
  return metadataWithFilters(
    buildServiceCityMetadata({
      locale,
      serviceName: service.name ?? service.slug,
      serviceSlug: service.slug,
      cityName: city.name ?? city.slug,
      citySlug: city.slug,
      indexability: indexability(
        professionals.items.length + companies.items.length,
      ),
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
  const { service, city } = await resolveContext(locale, serviceSlug, ville);
  const resolvedSearchParams = await searchParams;
  const cursors = parseDiscoveryPaginationParams(resolvedSearchParams);
  return (
    <Suspense fallback={<DiscoverySkeleton page="home-care-service-city" />}>
      <HomeCareCityContent locale={locale} service={service} city={city} cursors={cursors} />
    </Suspense>
  );
}

async function HomeCareCityContent({ locale, service, city, cursors }: {
  locale: ReturnType<typeof requireAppLocale>;
  service: NonNullable<Awaited<ReturnType<typeof getPublicService>>>;
  city: NonNullable<Awaited<ReturnType<typeof getPublicCity>>>;
  cursors: ReturnType<typeof parseDiscoveryPaginationParams>;
}) {
  const [[professionals, companies], t] = await Promise.all([
    results(locale, service.slug, city.slug, 12, cursors),
    getTranslations("homeCareDirectory"),
  ]);
  const serviceName = service.name ?? service.slug;
  const cityName = city.name ?? city.slug;
  const path = pathnames.homeCareServiceCity(
    service.slug,
    city.slug,
  ) as `/${string}`;
  const document = buildServiceCityMetadata({
    locale,
    serviceName,
    serviceSlug: service.slug,
    cityName,
    citySlug: city.slug,
    indexability: indexability(
      professionals.items.length + companies.items.length,
    ),
  });
  const jsonLd = buildHomeCareDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <PublicProviderDiscoveryPage
        breadcrumbs={document.breadcrumbs}
        companies={companies}
        companiesNextHref={
          companies.isDone
            ? undefined
            : withSearchParams(
                path,
                serializeDiscoveryPaginationParams({
                  professionalCursor: cursors.professionalCursor,
                  companyCursor: companies.continueCursor,
                }),
              )
        }
        eyebrow={t("eyebrow")}
        intro={t("localSupport", { city: cityName })}
        professionals={professionals}
        professionalsNextHref={
          professionals.isDone
            ? undefined
            : withSearchParams(
                path,
                serializeDiscoveryPaginationParams({
                  professionalCursor: professionals.continueCursor,
                  companyCursor: cursors.companyCursor,
                }),
              )
        }
        title={serviceName + " — " + cityName}
      />
    </>
  );
}
