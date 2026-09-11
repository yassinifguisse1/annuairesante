import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ProfessionalsDirectoryPage } from "@/components/professionals/professionals-directory-page";
import {
  findProfessionalCity,
  findProfessionalSpecialty,
  getDirectoryIndexability,
  localizeCity,
  localizeSpecialty,
  PROFESSIONAL_CITIES,
  PROFESSIONAL_SPECIALTIES,
  queryProfessionalDirectory,
} from "@/config/professional-directory";
import { EMPTY_PROFESSIONAL_DIRECTORY_FILTERS } from "@/domain/professional-directory";
import type { AppLocale } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import {
  parseProfessionalDirectoryParams,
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

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    PROFESSIONAL_SPECIALTIES.flatMap((specialty) =>
      PROFESSIONAL_CITIES.map((city) => ({
        locale,
        specialite: specialty.slug,
        ville: city.slug,
      })),
    ),
  );
}

function requireDirectoryContext(specialtySlug: string, citySlug: string) {
  const specialty = findProfessionalSpecialty(specialtySlug);
  const city = findProfessionalCity(citySlug);
  if (!specialty || !city) notFound();
  return { specialty, city };
}

function getBaseResultCount(
  locale: AppLocale,
  specialtySlug: string,
  citySlug: string,
) {
  return queryProfessionalDirectory({
    locale,
    specialtySlug,
    citySlug,
    filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

export async function generateMetadata({
  params,
  searchParams,
}: SpecialtyCityPageProps): Promise<Metadata> {
  const { locale: localeParam, specialite, ville } = await params;
  const locale = requireAppLocale(localeParam);
  const context = requireDirectoryContext(specialite, ville);
  const specialty = localizeSpecialty(context.specialty, locale);
  const city = localizeCity(context.city, locale);
  const indexability = getDirectoryIndexability({
    kind: "specialty-city",
    resultCount: getBaseResultCount(locale, specialty.slug, city.slug),
  });

  return metadataWithFilters(
    buildSpecialtyCityMetadata({
      locale,
      specialtyName: specialty.pluralName,
      specialtyBreadcrumbName: specialty.name,
      specialtySlug: specialty.slug,
      cityName: city.name,
      citySlug: city.slug,
      indexability: indexability.status,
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
  const context = requireDirectoryContext(specialite, ville);
  const specialty = localizeSpecialty(context.specialty, locale);
  const city = localizeCity(context.city, locale);
  const query = parseProfessionalDirectoryParams(await searchParams);
  const result = queryProfessionalDirectory({
    locale,
    specialtySlug: specialty.slug,
    citySlug: city.slug,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const indexability = getDirectoryIndexability({
    kind: "specialty-city",
    resultCount: getBaseResultCount(locale, specialty.slug, city.slug),
  });
  const document = buildSpecialtyCityMetadata({
    locale,
    specialtyName: specialty.pluralName,
    specialtyBreadcrumbName: specialty.name,
    specialtySlug: specialty.slug,
    cityName: city.name,
    citySlug: city.slug,
    indexability: indexability.status,
  });
  const t = await getTranslations("professionalDirectory");
  const title = t("specialtyCityTitle", {
    specialty: specialty.pluralName,
    city: city.name,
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <ProfessionalsDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        citySlug={city.slug}
        context="city"
        filters={query.filters}
        intro={specialty.intro}
        localSupport={t("localSupport", { city: city.name })}
        locale={locale}
        result={result}
        sort={query.sort}
        specialtySlug={specialty.slug}
        title={title}
      />
    </>
  );
}
