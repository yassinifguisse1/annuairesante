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
import { buildHomeCareHubMetadata } from "@/seo/builders";
import { buildHomeCareDirectoryJsonLd } from "@/seo/home-care-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type HomeCareHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: HomeCareHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildHomeCareHubMetadata(locale), searchParams);
}

export default async function HomeCareHubPage({
  params,
}: HomeCareHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <Suspense fallback={<CatalogSkeleton page="home-care-catalog" />}>
      <HomeCareCatalogContent locale={locale} />
    </Suspense>
  );
}

async function HomeCareCatalogContent({ locale }: {
  locale: ReturnType<typeof requireAppLocale>;
}) {
  const [catalogs, t] = await Promise.all([
    getPublicDirectoryCatalogs(locale),
    getTranslations("homeCareDirectory"),
  ]);
  const document = buildHomeCareHubMetadata(locale);
  const jsonLd = buildHomeCareDirectoryJsonLd({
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
        eyebrow={t("eyebrow")}
        hrefFor={pathnames.homeCareService}
        intro={t("hubIntro")}
        options={catalogs.services}
        title={t("hubTitle")}
      />
    </>
  );
}
