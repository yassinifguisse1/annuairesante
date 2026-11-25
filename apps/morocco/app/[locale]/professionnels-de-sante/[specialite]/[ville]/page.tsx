import { evaluateIndexability } from "@annuaire-sante/seo/indexability";
import { serializeJsonLd } from "@/seo/json-ld";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DirectorySkeleton } from "@/components/loading/public-skeletons";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { RealProfessionalsDirectoryPage } from "@/components/public-directory/public-directory-pages";
import {
  getPublicCity,
  getPublicDirectoryCatalogs,
  getPublishedProfessionalCards,
  getPublicSpecialty,
} from "@/lib/public-directory";
import {
  parsePublicProfessionalDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildSpecialtyCityMetadata } from "@/seo/builders";
import { metadataWithFilters } from "@/seo/page-metadata";
import { buildProfessionalsDirectoryJsonLd } from "@/seo/professionals-directory-json-ld";

type SpecialtyCityPageProps = {
  params: Promise<{ locale: string; specialite: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

async function resolveContext(
  locale: ReturnType<typeof requireAppLocale>,
  specialtySlug: string,
  citySlug: string,
) {
  const [specialty, city] = await Promise.all([
    getPublicSpecialty(specialtySlug, locale),
    getPublicCity(citySlug, locale),
  ]);
  if (!specialty || !city) notFound();
  return { specialty, city };
}

function indexability(resultCount: number) {
  return evaluateIndexability({
    resultCount,
    hasUniqueMetadata: true,
    hasLocalRelevance: true,
    hasUsefulContent: resultCount > 0,
  });
}

export async function generateMetadata({
  params,
  searchParams,
}: SpecialtyCityPageProps): Promise<Metadata> {
  const { locale: localeParam, specialite, ville } = await params;
  const locale = requireAppLocale(localeParam);
  const { specialty, city } = await resolveContext(locale, specialite, ville);
  const result = await getPublishedProfessionalCards({
    locale,
    filters: {
      specialtySlug: specialty.slug,
      physicalCitySlug: city.slug,
      verified: false,
    },
    pageSize: 3,
  });
  const specialtyName = specialty.name ?? specialty.slug;
  const cityName = city.name ?? city.slug;
  return metadataWithFilters(
    buildSpecialtyCityMetadata({
      locale,
      specialtyName,
      specialtyBreadcrumbName: specialtyName,
      specialtySlug: specialty.slug,
      cityName,
      citySlug: city.slug,
      indexability: indexability(result.items.length),
    }),
    searchParams,
  );
}

export default async function SpecialtyCityPage({
  params,
  searchParams,
}: SpecialtyCityPageProps) {
  const { locale: localeParam, specialite, ville } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  const { specialty, city } = await resolveContext(locale, specialite, ville);
  const query = parsePublicProfessionalDirectoryParams(await searchParams, {
    specialtySlug: specialty.slug,
    physicalCitySlug: city.slug,
  });
  return (
    <Suspense fallback={<DirectorySkeleton page="specialty-city" />}>
      <SpecialtyCityDirectoryContent locale={locale} specialty={specialty} city={city} query={query} />
    </Suspense>
  );
}

async function SpecialtyCityDirectoryContent({ locale, specialty, city, query }: {
  locale: ReturnType<typeof requireAppLocale>;
  specialty: NonNullable<Awaited<ReturnType<typeof getPublicSpecialty>>>;
  city: NonNullable<Awaited<ReturnType<typeof getPublicCity>>>;
  query: ReturnType<typeof parsePublicProfessionalDirectoryParams>;
}) {
  const [result, catalogs, t] = await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: query.filters,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    }),
    getPublicDirectoryCatalogs(locale),
    getTranslations("professionalDirectory"),
  ]);
  const specialtyName = specialty.name ?? specialty.slug;
  const cityName = city.name ?? city.slug;
  const document = buildSpecialtyCityMetadata({
    locale,
    specialtyName,
    specialtyBreadcrumbName: specialtyName,
    specialtySlug: specialty.slug,
    cityName,
    citySlug: city.slug,
    indexability: indexability(result.items.length),
  });
  const title = t("specialtyCityTitle", {
    specialty: specialtyName,
    city: cityName,
  });
  const jsonLd = buildProfessionalsDirectoryJsonLd({
    locale,
    canonicalPath: document.canonicalPath,
    name: title,
    breadcrumbs: document.breadcrumbs,
    professionals: result.items,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <RealProfessionalsDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        catalogs={catalogs}
        filters={query.filters}
        intro={t("hubIntro")}
        lockedPhysicalCity
        lockedSpecialty
        result={result}
        support={t("localSupport", { city: cityName })}
        title={title}
      />
    </>
  );
}
