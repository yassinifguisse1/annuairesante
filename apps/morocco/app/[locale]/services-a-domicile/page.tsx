import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  CATALOG_LANDING_FAQ_KEYS,
  CatalogLandingPage,
} from "@/components/public-directory/catalog-landing-page";
import { CatalogSkeleton } from "@/components/loading/public-skeletons";
import { getPublicServiceCatalog } from "@/lib/public-directory";
import type { DirectorySearchParams } from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";
import { createRoutes } from "@/routing/routes";
import { buildHomeCareHubMetadata } from "@/seo/builders";
import { buildCatalogLandingJsonLd } from "@/seo/catalog-landing-json-ld";
import { serializeJsonLd } from "@/seo/json-ld";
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
  const [catalog, t] = await Promise.all([
    getPublicServiceCatalog(locale),
    getTranslations("catalogLanding.homeCare"),
  ]);
  const document = buildHomeCareHubMetadata(locale);
  const routes = createRoutes(locale);
  const jsonLd = buildCatalogLandingJsonLd({
    breadcrumbs: document.breadcrumbs,
    canonicalPath: document.canonicalPath,
    name: t("title"),
    description: document.description,
    inLanguage: locale,
    catalog,
    itemPath: routes.homeCareService,
    faq: CATALOG_LANDING_FAQ_KEYS.map((key) => ({
      question: t(`faq.${key}.question`),
      answer: t(`faq.${key}.answer`),
    })),
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <CatalogLandingPage
        breadcrumbs={document.breadcrumbs}
        catalog={catalog}
        hrefFor={pathnames.homeCareService}
        variant="homeCare"
      />
    </>
  );
}
