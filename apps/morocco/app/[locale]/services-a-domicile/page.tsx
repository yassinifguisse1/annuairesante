import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { HomeCareDirectoryPage } from "@/components/home-care/home-care-directory-page";
import { queryHomeCareDirectory } from "@/config/home-care-directory";

import {
  parseHomeCareDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";

import { requireAppLocale } from "@/routing/resolve";
import { buildHomeCareHubMetadata } from "@/seo/builders";
import { buildHomeCareDirectoryJsonLd } from "@/seo/home-care-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type HomeCareHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export async function generateMetadata({
  params,
  searchParams,
}: HomeCareHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildHomeCareHubMetadata(locale), searchParams);
}

export default async function HomeCareHubPage({
  params,
  searchParams,
}: HomeCareHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const query = parseHomeCareDirectoryParams(await searchParams);
  const result = queryHomeCareDirectory({
    locale,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const document = buildHomeCareHubMetadata(locale);
  const t = await getTranslations("homeCareDirectory");
  const jsonLd = buildHomeCareDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <HomeCareDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        context="hub"
        filters={query.filters}
        intro={t("hubIntro")}
        locale={locale}
        result={result}
        sort={query.sort}
        title={t("hubTitle")}
      />
    </>
  );
}
