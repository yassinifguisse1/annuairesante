import type { Metadata } from "next";
import { Suspense } from "react";
import { DirectorySkeleton } from "@/components/loading/public-skeletons";
import { serializeJsonLd } from "@/seo/json-ld";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { RealCompaniesDirectoryPage } from "@/components/public-directory/public-directory-pages";
import {
  getPublicDirectoryCatalogs,
  getPublicEquipmentType,
  getPublishedCompanyCards,
  listPublishedProductsOfType,
} from "@/lib/public-directory";
import {
  parsePublicCompanyDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildEquipmentMetadata } from "@/seo/builders";
import { buildEquipmentDirectoryJsonLd } from "@/seo/equipment-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type EquipmentProductPageProps = {
  params: Promise<{ locale: string; produit: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: EquipmentProductPageProps): Promise<Metadata> {
  const { locale: localeParam, produit } = await params;
  const locale = requireAppLocale(localeParam);
  const equipment = await getPublicEquipmentType(produit, locale);
  if (!equipment) notFound();
  const result = await getPublishedCompanyCards({
    locale,
    filters: {
      equipmentTypeSlug: equipment.slug,
      verified: false,
      sale: false,
      rental: false,
      delivery: false,
      installation: false,
      maintenance: false,
    },
    pageSize: 1,
  });
  return metadataWithFilters(
    buildEquipmentMetadata({
      locale,
      name: equipment.name ?? equipment.slug,
      slug: equipment.slug,
      indexability: result.items.length > 0 ? "indexable" : "noindex",
    }),
    searchParams,
  );
}

export default async function EquipmentProductPage({
  params,
  searchParams,
}: EquipmentProductPageProps) {
  const { locale: localeParam, produit } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  const equipment = await getPublicEquipmentType(produit, locale);
  if (!equipment) notFound();
  const query = parsePublicCompanyDirectoryParams(await searchParams, {
    equipmentTypeSlug: equipment.slug,
  });
  return (
    <Suspense fallback={<DirectorySkeleton page="equipment" />}>
      <EquipmentDirectoryContent locale={locale} equipment={equipment} query={query} />
    </Suspense>
  );
}

async function EquipmentDirectoryContent({ locale, equipment, query }: {
  locale: ReturnType<typeof requireAppLocale>;
  equipment: NonNullable<Awaited<ReturnType<typeof getPublicEquipmentType>>>;
  query: ReturnType<typeof parsePublicCompanyDirectoryParams>;
}) {
  const [result, catalogs, t, products] = await Promise.all([
    getPublishedCompanyCards({
      locale,
      filters: query.filters,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    }),
    getPublicDirectoryCatalogs(locale),
    getTranslations("equipmentDirectory"),
    query.cursor ? [] : listPublishedProductsOfType(equipment.slug, locale),
  ]);
  const name = equipment.name ?? equipment.slug;
  const document = buildEquipmentMetadata({
    locale,
    name,
    slug: equipment.slug,
    indexability: result.items.length > 0 ? "indexable" : "noindex",
  });
  const jsonLd = buildEquipmentDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <RealCompaniesDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        catalogs={catalogs}
        filters={query.filters}
        intro={t("hubIntro")}
        lockedEquipment
        products={products}
        result={result}
        title={t("productTitle", { product: name })}
      />
    </>
  );
}
