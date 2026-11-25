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
import { buildEquipmentHubMetadata } from "@/seo/builders";
import { buildEquipmentDirectoryJsonLd } from "@/seo/equipment-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type EquipmentHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: EquipmentHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildEquipmentHubMetadata(locale), searchParams);
}

export default async function EquipmentHubPage({
  params,
}: EquipmentHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <Suspense fallback={<CatalogSkeleton page="equipment-catalog" />}>
      <EquipmentCatalogContent locale={locale} />
    </Suspense>
  );
}

async function EquipmentCatalogContent({ locale }: {
  locale: ReturnType<typeof requireAppLocale>;
}) {
  const [catalogs, t] = await Promise.all([
    getPublicDirectoryCatalogs(locale),
    getTranslations("equipmentDirectory"),
  ]);
  const document = buildEquipmentHubMetadata(locale);
  const jsonLd = buildEquipmentDirectoryJsonLd({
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
        hrefFor={pathnames.equipment}
        intro={t("hubIntro")}
        options={catalogs.equipmentTypes}
        title={t("hubTitle")}
      />
    </>
  );
}
