import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ProfessionalsDirectoryPage } from "@/components/professionals/professionals-directory-page";
import {
  PROFESSIONAL_CITIES,
  queryProfessionalDirectory,
} from "@/config/professional-directory";
import {
  parseOptionalCitySlug,
  parseProfessionalDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildProfessionalsHubMetadata } from "@/seo/builders";
import { metadataWithFilters } from "@/seo/page-metadata";
import { buildProfessionalsDirectoryJsonLd } from "@/seo/professionals-directory-json-ld";

type ProfessionalsHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export async function generateMetadata({
  params,
  searchParams,
}: ProfessionalsHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(
    buildProfessionalsHubMetadata(locale),
    searchParams,
  );
}

export default async function ProfessionalsHubPage({
  params,
  searchParams,
}: ProfessionalsHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const resolvedSearchParams = await searchParams;
  const query = parseProfessionalDirectoryParams(resolvedSearchParams);
  const citySlug = parseOptionalCitySlug(
    resolvedSearchParams,
    PROFESSIONAL_CITIES,
  );
  const result = queryProfessionalDirectory({
    locale,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    ...(citySlug ? { citySlug } : {}),
    limit: 3,
  });
  const document = buildProfessionalsHubMetadata(locale);
  const t = await getTranslations("professionalDirectory");
  const title = t("hubTitle");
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
        context="hub"
        {...(citySlug ? { citySlug } : {})}
        filters={query.filters}
        intro={t("hubIntro")}
        locale={locale}
        result={result}
        sort={query.sort}
        title={title}
      />
    </>
  );
}
