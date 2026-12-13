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
import { buildCompanyCategoryMetadata } from "@/seo/builders";
import { buildCompaniesDirectoryJsonLd } from "@/seo/companies-directory-json-ld";
import { serializeJsonLd } from "@/seo/json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CompanyCategoryPageProps = {
  params: Promise<{ locale: string; categorie: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: CompanyCategoryPageProps): Promise<Metadata> {
  const { locale: localeParam, categorie } = await params;
  const locale = requireAppLocale(localeParam);
  const category = await getPublicCompanyCategory(categorie, locale);
  if (!category) notFound();
  const indexable = await hasPublishedCompaniesInCategory({
    locale,
    categorySlug: category.slug,
    minimum: 1,
  });
  return metadataWithFilters(
    buildCompanyCategoryMetadata({
      locale,
      name: category.name ?? category.slug,
      slug: category.slug,
      indexability: indexable ? "indexable" : "noindex",
    }),
    searchParams,
  );
}

export default async function CompanyCategoryPage({
  params,
  searchParams,
}: CompanyCategoryPageProps) {
  const { locale: localeParam, categorie } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  // Settle the HTTP status before streaming starts.
  const category = await getPublicCompanyCategory(categorie, locale);
  if (!category) notFound();
  const query = parsePublicCompanyDirectoryParams(await searchParams, {
    categorySlug: category.slug,
  });
  return (
    <Suspense fallback={<DirectorySkeleton page="company-category" />}>
      <CompanyCategoryContent
        category={category}
        locale={locale}
        query={query}
      />
    </Suspense>
  );
}

async function CompanyCategoryContent({
  locale,
  category,
  query,
}: {
  locale: ReturnType<typeof requireAppLocale>;
  category: NonNullable<Awaited<ReturnType<typeof getPublicCompanyCategory>>>;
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
  const name = category.name ?? category.slug;
  const document = buildCompanyCategoryMetadata({
    locale,
    name,
    slug: category.slug,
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
            currentSlug={category.slug}
          />
        }
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        catalogs={catalogs}
        emptyAction={{
          href: getPathname({ href: pathnames.companiesHub, locale }),
          label: t("category.allCompanies"),
        }}
        filters={query.filters}
        heroLinks={
          <LandingCityLinks
            cities={catalogs.cities}
            cityHref={(citySlug) =>
              pathnames.companyCategoryCity(category.slug, citySlug)
            }
            countryHref={pathnames.companyCategory(category.slug)}
          />
        }
        intro={t("category.intro", { category: name })}
        lockedCategory
        result={result}
        title={t("category.title", { category: name })}
      />
    </>
  );
}
