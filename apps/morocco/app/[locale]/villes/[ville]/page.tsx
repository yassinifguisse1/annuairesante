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
  const [professionals, companies] = await cityResults(locale, city.slug, 3, {});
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

async function CityDiscoveryContent({ locale, city, cursors }: {
  locale: ReturnType<typeof requireAppLocale>;
  city: NonNullable<Awaited<ReturnType<typeof getPublicCity>>>;
  cursors: ReturnType<typeof parseDiscoveryPaginationParams>;
}) {
  const [[professionals, companies], t] = await Promise.all([
    cityResults(locale, city.slug, 12, cursors),
    getTranslations("citiesDirectory"),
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
  const jsonLd = buildCitiesDirectoryJsonLd({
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
        eyebrow={t("hub.eyebrow")}
        intro={t("hub.intro")}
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
        title={cityName}
      />
    </>
  );
}
