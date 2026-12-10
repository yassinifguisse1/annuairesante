import { evaluateIndexability } from "@annuaire-sante/seo/indexability";
import { serializeJsonLd } from "@/seo/json-ld";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverySkeleton } from "@/components/loading/public-skeletons";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { CityDiscoveryPage } from "@/components/public-directory/city-discovery-page";
import {
  findCityDirectoryEntry,
  listRelatedCities,
  localizeCityDirectoryEntry,
} from "@/config/city-directory";
import {
  getPublicCity,
  getPublicDirectoryCatalogs,
  getPublishedCompanyCards,
  getPublishedProfessionalCards,
} from "@/lib/public-directory";
import type { DirectorySearchParams } from "@/routing/filters";
import {
  parseDiscoveryPaginationParams,
  serializeDiscoveryPaginationParams,
} from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import { redirectCityIfNeeded, requireAppLocale } from "@/routing/resolve";
import { withSearchParams } from "@/routing/routes";
import { buildCityMetadata } from "@/seo/builders";
import { buildCitiesDirectoryJsonLd } from "@/seo/cities-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CityPageProps = {
  params: Promise<{ locale: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

async function cityResults(
  locale: ReturnType<typeof requireAppLocale>,
  citySlug: string,
  pageSize: number,
  cursors: { professionalCursor?: string; companyCursor?: string },
) {
  return await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: { physicalCitySlug: citySlug, verified: false },
      pageSize,
      ...(cursors.professionalCursor
        ? { cursor: cursors.professionalCursor }
        : {}),
    }),
    getPublishedCompanyCards({
      locale,
      filters: {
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

/** Providers based elsewhere that list the city as a service area. */
const SERVING_LIMIT = 6;

async function servingResults(
  locale: ReturnType<typeof requireAppLocale>,
  citySlug: string,
) {
  // One extra row each, so a provider already shown above can be dropped.
  return await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: { serviceAreaCitySlug: citySlug, verified: false },
      pageSize: SERVING_LIMIT + 6,
    }),
    getPublishedCompanyCards({
      locale,
      filters: {
        serviceAreaCitySlug: citySlug,
        verified: false,
        sale: false,
        rental: false,
        delivery: false,
        installation: false,
        maintenance: false,
      },
      pageSize: SERVING_LIMIT + 6,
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
}: CityPageProps): Promise<Metadata> {
  const { locale: localeParam, ville } = await params;
  const locale = requireAppLocale(localeParam);
  redirectCityIfNeeded(locale, ville);
  const city = await getPublicCity(ville, locale);
  if (!city) notFound();
  const [professionals, companies] = await cityResults(
    locale,
    city.slug,
    3,
    {},
  );
  return metadataWithFilters(
    buildCityMetadata({
      locale,
      name: city.name ?? city.slug,
      slug: city.slug,
      indexability: indexability(
        professionals.items.length + companies.items.length,
      ),
    }),
    searchParams,
  );
}

export default async function CityRoutePage({
  params,
  searchParams,
}: CityPageProps) {
  const { locale: localeParam, ville } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  redirectCityIfNeeded(locale, ville);
  const city = await getPublicCity(ville, locale);
  if (!city) notFound();
  const resolvedSearchParams = await searchParams;
  const cursors = parseDiscoveryPaginationParams(resolvedSearchParams);
  return (
    <Suspense fallback={<DiscoverySkeleton page="city" />}>
      <CityDiscoveryContent locale={locale} city={city} cursors={cursors} />
    </Suspense>
  );
}

async function CityDiscoveryContent({
  locale,
  city,
  cursors,
}: {
  locale: ReturnType<typeof requireAppLocale>;
  city: NonNullable<Awaited<ReturnType<typeof getPublicCity>>>;
  cursors: ReturnType<typeof parseDiscoveryPaginationParams>;
}) {
  const [
    [professionals, companies],
    [servingProfessionals, servingCompanies],
    catalogs,
    context,
  ] = await Promise.all([
    cityResults(locale, city.slug, 12, cursors),
    servingResults(locale, city.slug),
    getPublicDirectoryCatalogs(locale),
    getTranslations("cities.context"),
  ]);
  const cityName = city.name ?? city.slug;
  const path = pathnames.city(city.slug) as `/${string}`;
  const document = buildCityMetadata({
    locale,
    name: cityName,
    slug: city.slug,
    indexability: indexability(
      professionals.items.length + companies.items.length,
    ),
  });
  const entry = findCityDirectoryEntry(city.slug);
  const editorial = entry ? localizeCityDirectoryEntry(entry, locale) : null;
  const shownProfessionals = new Set(
    professionals.items.map((item) => item.slug),
  );
  const shownCompanies = new Set(companies.items.map((item) => item.slug));
  const relatedCities = listRelatedCities(city.slug, locale).map((item) => ({
    slug: item.slug,
    name: item.name,
    href: pathnames.city(item.slug),
    featured: false,
    image: item.image,
    contextKey: item.contextKey,
  }));
  const jsonLd = buildCitiesDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <CityDiscoveryPage
        breadcrumbs={document.breadcrumbs}
        catalogs={catalogs}
        city={{
          slug: city.slug,
          name: cityName,
          editorial: editorial
            ? {
                // Editorial copy names the city statically; show the reviewed
                // City name so an administrator's rename reaches the page.
                eyebrow: editorial.eyebrow.replaceAll(editorial.name, cityName),
                h1: editorial.h1.replaceAll(editorial.name, cityName),
                intro: editorial.intro.replaceAll(editorial.name, cityName),
                region: editorial.region,
                image: editorial.image,
              }
            : null,
        }}
        cityContext={{
          professionalsAndCompanies: context("professionalsAndCompanies"),
          nearbyHealth: context("nearbyHealth"),
        }}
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
        relatedCities={relatedCities}
        servingCompanies={servingCompanies.items
          .filter((item) => !shownCompanies.has(item.slug))
          .slice(0, SERVING_LIMIT)}
        servingProfessionals={servingProfessionals.items
          .filter((item) => !shownProfessionals.has(item.slug))
          .slice(0, SERVING_LIMIT)}
      />
    </>
  );
}
