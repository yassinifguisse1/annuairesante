import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CompaniesDirectoryPage } from "@/components/companies/companies-directory-page";
import { queryCompanyDirectory } from "@/config/company-directory";
import {
  parseCompanyDirectoryParams,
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
  const query = parseCompanyDirectoryParams(await searchParams);
  const result = queryCompanyDirectory({
    locale,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const document = buildCompaniesHubMetadata(locale);
  const jsonLd = buildCompaniesDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <CompaniesDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        filters={query.filters}
        locale={locale}
        result={result}
        sort={query.sort}
      />
    </>
  );
}
