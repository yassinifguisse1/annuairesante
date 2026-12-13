import { DEFAULT_MIN_RESULTS_FOR_INDEX } from "@annuaire-sante/seo/indexability";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { DirectorySkeleton } from "@/components/loading/public-skeletons";
import { RelatedCompanyCategories } from "@/components/public-directory/company-category-discovery";
import { RealCompaniesDirectoryPage } from "@/components/public-directory/public-directory-pages";
import { LandingCityLinks } from "@/components/public-directory/specialty-discovery";
import { getPathname } from "@/i18n/navigation";
import {
  getLandingCompanyCards,
  getPublicCity,
  getPublicCompanyCategory,
  getPublicDirectoryCatalogs,
  hasPublishedCompaniesInCategory,
} from "@/lib/public-directory";
import {
  parsePublicCompanyDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";
import { buildCompanyCategoryCityMetadata } from "@/seo/builders";
import { buildCompaniesDirectoryJsonLd } from "@/seo/companies-directory-json-ld";
import { serializeJsonLd } from "@/seo/json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CompanyCategoryCityPageProps = {
  params: Promise<{ locale: string; categorie: string; ville: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

async function context(
  locale: ReturnType<typeof requireAppLocale>,
  categorySlug: string,
  citySlug: string,
) {
  const [category, city] = await Promise.all([
    getPublicCompanyCategory(categorySlug, locale),
    getPublicCity(citySlug, locale),
  ]);
  if (!category || !city) notFound();
  return { category, city };
}

export async function generateMetadata({
  params,
  searchParams,
}: CompanyCategoryCityPageProps): Promise<Metadata> {
  const { locale: localeParam, categorie, ville } = await params;
  const locale = requireAppLocale(localeParam);
  const { category, city } = await context(locale, categorie, ville);
  const indexable = await hasPublishedCompaniesInCategory({
    locale,
    categorySlug: category.slug,
    citySlug: city.slug,
    minimum: DEFAULT_MIN_RESULTS_FOR_INDEX,
  });
  return metadataWithFilters(
    buildCompanyCategoryCityMetadata({
      locale,
      categoryName: category.name ?? category.slug,
      categorySlug: category.slug,
      cityName: city.name ?? city.slug,
      citySlug: city.slug,
      indexability: indexable ? "indexable" : "noindex",
    }),
    searchParams,
  );
}

export default async function CompanyCategoryCityPage({
  params,
  searchParams,
}: CompanyCategoryCityPageProps) {
  const { locale: localeParam, categorie, ville } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  // Settle the HTTP status before streaming starts.
  const { category, city } = await context(locale, categorie, ville);
  const query = parsePublicCompanyDirectoryParams(await searchParams, {
    categorySlug: category.slug,
    physicalCitySlug: city.slug,
  });
  return (
    <Suspense fallback={<DirectorySkeleton page="company-category-city" />}>
      <CompanyCategoryCityContent
        category={category}
        city={city}
        locale={locale}
        query={query}
      />
    </Suspense>
  );
}

async function CompanyCategoryCityContent({
  locale,
  category,
  city,
  query,
}: {
  locale: ReturnType<typeof requireAppLocale>;
  category: NonNullable<Awaited<ReturnType<typeof getPublicCompanyCategory>>>;
  city: NonNullable<Awaited<ReturnType<typeof getPublicCity>>>;
  query: ReturnType<typeof parsePublicCompanyDirectoryParams>;
}) {
  const [result, catalogs, t] = await Promise.all([
    getLandingCompanyCards({
      locale,
      filters: query.filters,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    }),
    getPublicDirectoryCatalogs(locale),
    getTranslations("companyDirectory"),
  ]);
  const categoryName = category.name ?? category.slug;
  const cityName = city.name ?? city.slug;
  const values = { category: categoryName, city: cityName };
  const document = buildCompanyCategoryCityMetadata({
    locale,
    categoryName,
    categorySlug: category.slug,
    cityName,
    citySlug: city.slug,
  });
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
          <RelatedCompanyCategories
            categories={catalogs.companyCategories}
            citySlug={city.slug}
            currentSlug={category.slug}
          />
        }
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        catalogs={catalogs}
        emptyAction={{
          href: getPathname({
            href: pathnames.companyCategory(category.slug),
            locale,
          }),
          label: t("category.seeNationwide"),
        }}
        filters={query.filters}
        heroLinks={
          <LandingCityLinks
            cities={catalogs.cities}
            cityHref={(citySlug) =>
              pathnames.companyCategoryCity(category.slug, citySlug)
            }
            countryHref={pathnames.companyCategory(category.slug)}
            currentCitySlug={city.slug}
          />
        }
        intro={t("category.cityIntro", values)}
        lockedCategory
        lockedPhysicalCity
        result={result}
        support={t("category.localSupport", { city: cityName })}
        title={t("category.cityTitle", values)}
      />
    </>
  );
}
