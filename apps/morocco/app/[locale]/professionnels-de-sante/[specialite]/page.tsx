import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ProfessionalsDirectoryPage } from "@/components/professionals/professionals-directory-page";
import {
  findProfessionalSpecialty,
  getDirectoryIndexability,
  localizeSpecialty,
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
import { buildSpecialtyMetadata } from "@/seo/builders";
import { metadataWithFilters } from "@/seo/page-metadata";
import { buildProfessionalsDirectoryJsonLd } from "@/seo/professionals-directory-json-ld";

type SpecialtyPageProps = {
  params: Promise<{ locale: string; specialite: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    PROFESSIONAL_SPECIALTIES.map((specialty) => ({
      locale,
      specialite: specialty.slug,
    })),
  );
}

function requireSpecialty(slug: string) {
  const specialty = findProfessionalSpecialty(slug);
  if (!specialty) notFound();
  return specialty;
}

function getBaseResultCount(locale: AppLocale, specialtySlug: string) {
  return queryProfessionalDirectory({
    locale,
    specialtySlug,
    filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

export async function generateMetadata({
  params,
  searchParams,
}: SpecialtyPageProps): Promise<Metadata> {
  const { locale: localeParam, specialite } = await params;
  const locale = requireAppLocale(localeParam);
  const specialty = localizeSpecialty(requireSpecialty(specialite), locale);
  const indexability = getDirectoryIndexability({
    kind: "specialty",
    resultCount: getBaseResultCount(locale, specialty.slug),
  });

  return metadataWithFilters(
    buildSpecialtyMetadata({
      locale,
      name: specialty.pluralName,
      breadcrumbName: specialty.name,
      slug: specialty.slug,
      indexability: indexability.status,
    }),
    searchParams,
  );
}

export default async function SpecialtyPage({
  params,
  searchParams,
}: SpecialtyPageProps) {
  const { locale: localeParam, specialite } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  const specialty = localizeSpecialty(requireSpecialty(specialite), locale);
  const query = parseProfessionalDirectoryParams(await searchParams);
  const result = queryProfessionalDirectory({
    locale,
    specialtySlug: specialty.slug,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const indexability = getDirectoryIndexability({
    kind: "specialty",
    resultCount: getBaseResultCount(locale, specialty.slug),
  });
  const document = buildSpecialtyMetadata({
    locale,
    name: specialty.pluralName,
    breadcrumbName: specialty.name,
    slug: specialty.slug,
    indexability: indexability.status,
  });
  const t = await getTranslations("professionalDirectory");
  const title = t("specialtyTitle", { specialty: specialty.pluralName });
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
        context="specialty"
        filters={query.filters}
        intro={specialty.intro}
        locale={locale}
        result={result}
        sort={query.sort}
        specialtySlug={specialty.slug}
        title={title}
      />
    </>
  );
}
