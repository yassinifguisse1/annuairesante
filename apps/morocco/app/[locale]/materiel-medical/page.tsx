import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EquipmentDirectoryPage } from "@/components/equipment/equipment-directory-page";
import { queryEquipmentDirectory } from "@/config/equipment-directory";
import {
  parseEquipmentDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildEquipmentHubMetadata } from "@/seo/builders";
import { buildEquipmentDirectoryJsonLd } from "@/seo/equipment-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type EquipmentHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export async function generateMetadata({
  params,
  searchParams,
}: EquipmentHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildEquipmentHubMetadata(locale), searchParams);
}

export default async function EquipmentHubPage({
  params,
  searchParams,
}: EquipmentHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const query = parseEquipmentDirectoryParams(await searchParams);
  const result = queryEquipmentDirectory({
    locale,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const document = buildEquipmentHubMetadata(locale);
  const t = await getTranslations("equipmentDirectory");
  const jsonLd = buildEquipmentDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <EquipmentDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        context="hub"
        filters={query.filters}
        guideSlug="comment-choisir-lit-medicalise"
        intro={t("hubIntro")}
        locale={locale}
        result={result}
        sort={query.sort}
        title={t("hubTitle")}
      />
    </>
  );
}
