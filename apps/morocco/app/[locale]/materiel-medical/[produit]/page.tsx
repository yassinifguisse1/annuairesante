import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EquipmentDirectoryPage } from "@/components/equipment/equipment-directory-page";
import {
  EQUIPMENT_TYPES,
  findEquipmentType,
  getEquipmentDirectoryIndexability,
  localizeEquipmentType,
  queryEquipmentDirectory,
} from "@/config/equipment-directory";
import { EMPTY_EQUIPMENT_DIRECTORY_FILTERS } from "@/domain/equipment-directory";
import type { AppLocale } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import {
  parseEquipmentDirectoryParams,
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

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    EQUIPMENT_TYPES.map((product) => ({
      locale,
      produit: product.slug,
    })),
  );
}

function requireProduct(slug: string) {
  const product = findEquipmentType(slug);
  if (!product) notFound();
  return product;
}

function getBaseResultCount(locale: AppLocale, productSlug: string) {
  return queryEquipmentDirectory({
    locale,
    productSlug,
    filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 1,
  }).total;
}

export async function generateMetadata({
  params,
  searchParams,
}: EquipmentProductPageProps): Promise<Metadata> {
  const { locale: localeParam, produit } = await params;
  const locale = requireAppLocale(localeParam);
  const product = localizeEquipmentType(requireProduct(produit), locale);
  const indexability = getEquipmentDirectoryIndexability({
    kind: "product",
    resultCount: getBaseResultCount(locale, product.slug),
  });

  return metadataWithFilters(
    buildEquipmentMetadata({
      locale,
      name: product.name,
      slug: product.slug,
      indexability: indexability.status,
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
  const product = localizeEquipmentType(requireProduct(produit), locale);
  const query = parseEquipmentDirectoryParams(await searchParams);
  const result = queryEquipmentDirectory({
    locale,
    productSlug: product.slug,
    filters: query.filters,
    sort: query.sort,
    ...(query.cursor ? { cursor: query.cursor } : {}),
    limit: 3,
  });
  const indexability = getEquipmentDirectoryIndexability({
    kind: "product",
    resultCount: getBaseResultCount(locale, product.slug),
  });
  const document = buildEquipmentMetadata({
    locale,
    name: product.name,
    slug: product.slug,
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
        context="product"
        filters={query.filters}
        intro={product.intro}
        locale={locale}
        productName={product.name}
        productSlug={product.slug}
        result={result}
        sort={query.sort}
        title={t("productTitle", { product: product.name })}
        {...(product.guideSlug ? { guideSlug: product.guideSlug } : {})}
      />
    </>
  );
}
