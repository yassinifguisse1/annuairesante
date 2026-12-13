import type { Metadata } from "next";
import { serializeJsonLd } from "@/seo/json-ld";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { RelatedCompanyCategories } from "@/components/public-directory/company-category-discovery";
import { RealCompaniesDirectoryPage } from "@/components/public-directory/public-directory-pages";
import {
  getPublicDirectoryCatalogs,
  getPublishedCompanyCards,
} from "@/lib/public-directory";
import {
  parsePublicCompanyDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildCompaniesHubMetadata } from "@/seo/builders";
import { buildCompaniesDirectoryJsonLd } from "@/seo/companies-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CompaniesHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export async function generateMetadata({
  params,
  searchParams,
}: CompaniesHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildCompaniesHubMetadata(locale), searchParams);
}

export default async function CompaniesHubPage({
  params,
  searchParams,
}: CompaniesHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const query = parsePublicCompanyDirectoryParams(await searchParams);
  const [result, catalogs] = await Promise.all([
    getPublishedCompanyCards({
      locale,
      filters: query.filters,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    }),
    getPublicDirectoryCatalogs(locale),
  ]);
  const document = buildCompaniesHubMetadata(locale);
  const t = await getTranslations("companyDirectory");
  const jsonLd = buildCompaniesDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <RealCompaniesDirectoryPage
        afterResults={
          <RelatedCompanyCategories categories={catalogs.companyCategories} />
        }
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        catalogs={catalogs}
        filters={query.filters}
        intro={t("intro")}
        result={result}
        support={t("support")}
        title={t("title")}
      />
    </>
  );
}
