import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EquipmentDirectoryPage } from "@/components/equipment/equipment-directory-page";
import {
  findEquipmentCity,
  findEquipmentType,
  getEquipmentDirectoryIndexability,
  localizeEquipmentCity,
  localizeEquipmentType,
  queryEquipmentDirectory,
} from "@/config/equipment-directory";
import { EMPTY_EQUIPMENT_DIRECTORY_FILTERS } from "@/domain/equipment-directory";
import {
  parseEquipmentDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { findCombinationOverride } from "@/routing/fixtures";
import type { AppLocale } from "@/i18n/locales";
import { requireAppLocale } from "@/routing/resolve";
import { buildEquipmentCityMetadata } from "@/seo/builders";
import { buildEquipmentDirectoryJsonLd } from "@/seo/equipment-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type EquipmentCityPageProps = {
  params: Promise<{ locale: string; produit: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamicParams = true;

function requireDirectoryContext(productSlug: string, citySlug: string) {
  const product = findEquipmentType(productSlug);
  const city = findEquipmentCity(citySlug);
  if (!product || !city) notFound();
  return { product, city };
}

function getBaseResultCount(
  locale: AppLocale,
  productSlug: string,
  citySlug: string,
) {
  return queryEquipmentDirectory({
    locale,
    productSlug,
    citySlug,
    filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

function resolveIndexability(
  locale: AppLocale,
  productSlug: string,
  citySlug: string,
) {
  const override = findCombinationOverride(
    "equipment-city",
    productSlug,
    citySlug,
  );

  return getEquipmentDirectoryIndexability({
    kind: "product-city",
    resultCount: getBaseResultCount(locale, productSlug, citySlug),
    ...(override ? { explicitStatus: override.indexability } : {}),
  });
}

export async function generateMetadata({
  params,
  searchParams,
}: EquipmentCityPageProps): Promise<Metadata> {
  const { locale: localeParam, produit, ville } = await params;
  const locale = requireAppLocale(localeParam);
  const context = requireDirectoryContext(produit, ville);
  const product = localizeEquipmentType(context.product, locale);
  const city = localizeEquipmentCity(context.city, locale);
  const indexability = resolveIndexability(locale, product.slug, city.slug);

  return metadataWithFilters(
    buildEquipmentCityMetadata({
      locale,
      productName: product.name,
      productSlug: product.slug,
      cityName: city.name,
      citySlug: city.slug,
      indexability: indexability.status,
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
  const context = requireDirectoryContext(produit, ville);
  const product = localizeEquipmentType(context.product, locale);
  const city = localizeEquipmentCity(context.city, locale);
  const query = parseEquipmentDirectoryParams(await searchParams);
  const result = queryEquipmentDirectory({
    locale,
    productSlug: product.slug,
    citySlug: city.slug,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const indexability = resolveIndexability(locale, product.slug, city.slug);
  const document = buildEquipmentCityMetadata({
    locale,
    productName: product.name,
    productSlug: product.slug,
    cityName: city.name,
    citySlug: city.slug,
    indexability: indexability.status,
  });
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
        cityName={city.name}
        citySlug={city.slug}
        context="city"
        filters={query.filters}
        intro={product.intro}
        locale={locale}
        localSupport={t("localSupport", { city: city.name })}
        productName={product.name}
        productSlug={product.slug}
        result={result}
        sort={query.sort}
        title={t("productCityTitle", {
          product: product.name,
          city: city.name,
        })}
        {...(product.guideSlug ? { guideSlug: product.guideSlug } : {})}
      />
    </>
  );
}
