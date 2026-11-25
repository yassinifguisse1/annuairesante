import { evaluateIndexability } from "@annuaire-sante/seo/indexability";
import { serializeJsonLd } from "@/seo/json-ld";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DirectorySkeleton } from "@/components/loading/public-skeletons";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { RealCompaniesDirectoryPage } from "@/components/public-directory/public-directory-pages";
import {
  getPublicCity,
  getPublicDirectoryCatalogs,
  getPublicEquipmentType,
  getPublishedCompanyCards,
} from "@/lib/public-directory";
import {
  parsePublicCompanyDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildEquipmentCityMetadata } from "@/seo/builders";
import { buildEquipmentDirectoryJsonLd } from "@/seo/equipment-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type EquipmentCityPageProps = {
  params: Promise<{ locale: string; produit: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

async function context(
  locale: ReturnType<typeof requireAppLocale>,
  productSlug: string,
  citySlug: string,
) {
  const [equipment, city] = await Promise.all([
    getPublicEquipmentType(productSlug, locale),
    getPublicCity(citySlug, locale),
  ]);
  if (!equipment || !city) notFound();
  return { equipment, city };
}

function indexability(count: number) {
  return evaluateIndexability({
    resultCount: count,
    hasUniqueMetadata: true,
    hasLocalRelevance: true,
    hasUsefulContent: count > 0,
  });
}

export async function generateMetadata({
  params,
  searchParams,
}: EquipmentCityPageProps): Promise<Metadata> {
  const { locale: localeParam, produit, ville } = await params;
  const locale = requireAppLocale(localeParam);
  const { equipment, city } = await context(locale, produit, ville);
  const result = await getPublishedCompanyCards({
    locale,
    filters: {
      equipmentTypeSlug: equipment.slug,
      physicalCitySlug: city.slug,
      verified: false,
      sale: false,
      rental: false,
      delivery: false,
      installation: false,
      maintenance: false,
    },
    pageSize: 3,
  });
  return metadataWithFilters(
    buildEquipmentCityMetadata({
      locale,
      productName: equipment.name ?? equipment.slug,
      productSlug: equipment.slug,
      cityName: city.name ?? city.slug,
      citySlug: city.slug,
      indexability: indexability(result.items.length),
    }),
    searchParams,
  );
}

export default async function EquipmentCityPage({
  params,
  searchParams,
}: EquipmentCityPageProps) {
  const { locale: localeParam, produit, ville } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  const { equipment, city } = await context(locale, produit, ville);
  const query = parsePublicCompanyDirectoryParams(await searchParams, {
    equipmentTypeSlug: equipment.slug,
    physicalCitySlug: city.slug,
  });
  return (
    <Suspense fallback={<DirectorySkeleton page="equipment-city" />}>
      <EquipmentCityDirectoryContent locale={locale} equipment={equipment} city={city} query={query} />
    </Suspense>
  );
}

async function EquipmentCityDirectoryContent({ locale, equipment, city, query }: {
  locale: ReturnType<typeof requireAppLocale>;
  equipment: NonNullable<Awaited<ReturnType<typeof getPublicEquipmentType>>>;
  city: NonNullable<Awaited<ReturnType<typeof getPublicCity>>>;
  query: ReturnType<typeof parsePublicCompanyDirectoryParams>;
}) {
  const [result, catalogs, t] = await Promise.all([
    getPublishedCompanyCards({
      locale,
      filters: query.filters,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    }),
    getPublicDirectoryCatalogs(locale),
    getTranslations("equipmentDirectory"),
  ]);
  const productName = equipment.name ?? equipment.slug;
  const cityName = city.name ?? city.slug;
  const document = buildEquipmentCityMetadata({
    locale,
    productName,
    productSlug: equipment.slug,
    cityName,
    citySlug: city.slug,
    indexability: indexability(result.items.length),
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
        lockedPhysicalCity
        result={result}
        support={t("localSupport", { city: cityName })}
        title={t("productCityTitle", {
          product: productName,
          city: cityName,
        })}
      />
    </>
  );
}
