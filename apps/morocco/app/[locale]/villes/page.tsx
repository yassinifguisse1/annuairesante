import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogSkeleton } from "@/components/loading/public-skeletons";
import { serializeJsonLd } from "@/seo/json-ld";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PublicCatalogHub } from "@/components/public-directory/public-discovery-pages";
import { getPublicDirectoryCatalogs } from "@/lib/public-directory";
import type { DirectorySearchParams } from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";
import { buildCitiesHubMetadata } from "@/seo/builders";
import { buildCitiesDirectoryJsonLd } from "@/seo/cities-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CitiesHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: CitiesHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildCitiesHubMetadata(locale), searchParams);
}

export default async function CitiesHubPage({ params }: CitiesHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <Suspense fallback={<CatalogSkeleton page="cities-catalog" />}>
      <CitiesCatalogContent locale={locale} />
    </Suspense>
  );
}

async function CitiesCatalogContent({ locale }: {
  locale: ReturnType<typeof requireAppLocale>;
}) {
  const [catalogs, t] = await Promise.all([
    getPublicDirectoryCatalogs(locale),
    getTranslations("citiesDirectory"),
  ]);
  const document = buildCitiesHubMetadata(locale);
  const jsonLd = buildCitiesDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <PublicCatalogHub
        breadcrumbs={document.breadcrumbs}
        eyebrow={t("hub.eyebrow")}
        hrefFor={pathnames.city}
        intro={t("hub.intro")}
        options={catalogs.cities}
        title={t("hub.title")}
      />
    </>
  );
}
