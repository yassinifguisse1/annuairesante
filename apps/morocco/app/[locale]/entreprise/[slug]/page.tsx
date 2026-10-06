import { localePath } from "@annuaire-sante/seo/locale-path";
import { isValidSlug } from "@annuaire-sante/seo/slug";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { CompanyProfile } from "@/components/company/company-profile";
import {
  companyCategoryPath,
  getCompanyBySlug,
  getLocalizedCompany,
  listCompanyProfiles,
} from "@/config/companies";
import { isSupportedLocale } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import { COMPANIES } from "@/routing/fixtures";
import { SLUG_REDIRECTS } from "@/routing/redirects";
import { createRoutes } from "@/routing/routes";
import { requireCatalogEntry, requirePublishedLocale } from "@/routing/resolve";
import { buildCompanyMetadata } from "@/seo/builders";
import { buildCompanyJsonLd } from "@/seo/company-json-ld";
import { toNextMetadata } from "@/seo/to-next-metadata";

function listCompanyRouteSlugs() {
  const published = listCompanyProfiles().map((company) => company.slug);
  const redirected = SLUG_REDIRECTS.filter(
    (redirect) => redirect.entityType === "company",
  ).map((redirect) => redirect.fromSlug);

  return [...new Set([...published, ...redirected])];
}

function companyMetadataInput(
  locale: string,
  company: NonNullable<ReturnType<typeof getCompanyBySlug>>,
  copy: ReturnType<typeof getLocalizedCompany>,
) {
  return {
    locale,
    name: company.name,
    slug: company.slug,
    city: copy.city,
    category: copy.primaryCategory,
    categoryPath: localePath(
      locale,
      companyCategoryPath(company.primaryCategorySlug),
    ),
    ...(copy.seoDescription ? { description: copy.seoDescription } : {}),
    indexability: "indexable" as const,
  };
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    listCompanyRouteSlugs().map((slug) => ({
      locale,
      slug,
    })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const resolvedLocale = requirePublishedLocale(locale);
  requireCatalogEntry(COMPANIES, slug, "company", (nextSlug) =>
    createRoutes(resolvedLocale).company(nextSlug),
  );
  const company = getCompanyBySlug(slug);

  if (!isSupportedLocale(resolvedLocale) || !company) {
    notFound();
  }

  const copy = getLocalizedCompany(company, resolvedLocale);

  return toNextMetadata(
    buildCompanyMetadata(companyMetadataInput(resolvedLocale, company, copy)),
  );
}

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const resolvedLocale = requirePublishedLocale(locale);

  if (!isValidSlug(slug)) {
    notFound();
  }

  requireCatalogEntry(COMPANIES, slug, "company", (nextSlug) =>
    createRoutes(resolvedLocale).company(nextSlug),
  );

  const company = getCompanyBySlug(slug);

  if (!isSupportedLocale(resolvedLocale) || !company) {
    notFound();
  }

  setRequestLocale(resolvedLocale);

  const copy = getLocalizedCompany(company, resolvedLocale);
  const document = buildCompanyMetadata(
    companyMetadataInput(resolvedLocale, company, copy),
  );
  const jsonLd = buildCompanyJsonLd({
    company,
    copy,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <main
      className="mx-auto max-w-[1800px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id="contenu-principal"
    >
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <CompanyProfile
        breadcrumbs={document.breadcrumbs}
        company={company}
        copy={copy}
        locale={resolvedLocale}
      />
    </main>
  );
}
