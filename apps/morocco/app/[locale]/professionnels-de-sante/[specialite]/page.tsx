import type { Metadata } from "next";
import { Suspense } from "react";
import { DirectorySkeleton } from "@/components/loading/public-skeletons";
import { serializeJsonLd } from "@/seo/json-ld";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { RealProfessionalsDirectoryPage } from "@/components/public-directory/public-directory-pages";
import {
  RelatedSpecialties,
  SpecialtyCityLinks,
} from "@/components/public-directory/specialty-discovery";
import {
  getPublicDirectoryCatalogs,
  getPublishedProfessionalCards,
  getPublicSpecialty,
} from "@/lib/public-directory";
import {
  parsePublicProfessionalDirectoryParams,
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

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: SpecialtyPageProps): Promise<Metadata> {
  const { locale: localeParam, specialite } = await params;
  const locale = requireAppLocale(localeParam);
  const specialty = await getPublicSpecialty(specialite, locale);
  if (!specialty) notFound();
  const baseResult = await getPublishedProfessionalCards({
    locale,
    filters: { specialtySlug: specialty.slug, verified: false },
    pageSize: 1,
  });
  const name = specialty.name ?? specialty.slug;
  return metadataWithFilters(
    buildSpecialtyMetadata({
      locale,
      name,
      breadcrumbName: name,
      slug: specialty.slug,
      indexability: baseResult.items.length > 0 ? "indexable" : "noindex",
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
  const specialty = await getPublicSpecialty(specialite, locale);
  if (!specialty) notFound();
  const query = parsePublicProfessionalDirectoryParams(await searchParams, {
    specialtySlug: specialty.slug,
  });
  return (
    <Suspense fallback={<DirectorySkeleton page="specialty" />}>
      <SpecialtyDirectoryContent
        locale={locale}
        specialty={specialty}
        query={query}
      />
    </Suspense>
  );
}

async function SpecialtyDirectoryContent({
  locale,
  specialty,
  query,
}: {
  locale: ReturnType<typeof requireAppLocale>;
  specialty: NonNullable<Awaited<ReturnType<typeof getPublicSpecialty>>>;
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
  const name = specialty.name ?? specialty.slug;
  const document = buildSpecialtyMetadata({
    locale,
    name,
    breadcrumbName: name,
    slug: specialty.slug,
    indexability: result.items.length > 0 ? "indexable" : "noindex",
  });
  const title = t("specialtyTitle", { specialty: name });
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
        afterResults={
          <RelatedSpecialties
            currentSlug={specialty.slug}
            specialties={catalogs.specialties}
          />
        }
        eyebrow={t("specialtyEyebrow")}
        heroLinks={
          <SpecialtyCityLinks
            cities={catalogs.cities}
            specialtySlug={specialty.slug}
          />
        }
        intro={t("specialtyIntro", { specialty: name })}
        lockedSpecialty
        result={result}
        title={title}
      />
    </>
  );
}
