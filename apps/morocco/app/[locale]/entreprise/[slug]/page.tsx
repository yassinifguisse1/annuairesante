import { isValidSlug } from "@annuaire-sante/seo/slug";
import { serializeJsonLd } from "@/seo/json-ld";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { CompanyProfile } from "@/components/company/company-profile";
import { PublicProfileSkeleton } from "@/components/loading/public-skeletons";
import { getPublishedCompany } from "@/lib/public-directory";
import { redirectCompanyIfNeeded, requireAppLocale } from "@/routing/resolve";
import { createRoutes } from "@/routing/routes";
import { buildCompanyMetadata } from "@/seo/builders";
import { buildCompanyJsonLd } from "@/seo/company-json-ld";
import { hasCompanyPublicContact } from "@/seo/profile-description";
import { toNextMetadata } from "@/seo/to-next-metadata";

export const dynamic = "force-dynamic";

async function loadPageCompany(locale: string, slug: string) {
  const resolvedLocale = requireAppLocale(locale);
  if (!isValidSlug(slug)) notFound();
  redirectCompanyIfNeeded(resolvedLocale, slug);
  const company = await getPublishedCompany(slug, resolvedLocale);
  if (company === null) notFound();
  return { company, resolvedLocale };
}

async function companyDocument({ company, resolvedLocale }: Awaited<ReturnType<typeof loadPageCompany>>) {
  const t = await getTranslations({
    locale: resolvedLocale,
    namespace: "companyProfile",
  });
  const categoryItem =
    company.categories.find((item) => item.isPrimary && item.name !== null) ??
    company.categories.find((item) => item.name !== null);
  const category = categoryItem?.name ?? t("fallbackCategory");
  const city =
    company.branches.find((item) => item.isPrimary)?.location.city.name ??
    company.branches.find((item) => item.location.city.name !== null)?.location
      .city.name ??
    company.serviceAreas.find((item) => item.city?.name)?.city?.name ??
    t("fallbackLocation");
  return {
    locale: resolvedLocale,
    company,
    document: buildCompanyMetadata({
      locale: resolvedLocale,
      name: company.displayName,
      slug: company.slug,
      city,
      category,
      ...(categoryItem
        ? {
            categoryPath: createRoutes(resolvedLocale).companyCategory(
              categoryItem.slug,
            ),
          }
        : {}),
      hasServices: company.services.length > 0 || company.customServices.length > 0,
      hasEquipment: company.equipment.length > 0,
      hasPublicContact: hasCompanyPublicContact(company),
      ...(company.description ? { description: company.description } : {}),
      indexability: "indexable",
    }),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  return toNextMetadata((await companyDocument(await loadPageCompany(locale, slug))).document);
}

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  // Establish the HTTP status before a valid listing can start streaming.
  const listing = await loadPageCompany(locale, slug);
  setRequestLocale(listing.resolvedLocale);
  return (
    <Suspense fallback={<PublicProfileSkeleton company />}>
      <CompanyContent listing={listing} />
    </Suspense>
  );
}

async function CompanyContent({ listing }: { listing: Awaited<ReturnType<typeof loadPageCompany>> }) {
  const { company, document } = await companyDocument(listing);
  const jsonLd = buildCompanyJsonLd({
    company,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <main
      className="mx-auto max-w-[1800px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id="contenu-principal"
    >
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <CompanyProfile
        breadcrumbs={document.breadcrumbs}
        company={company}
      />
    </main>
  );
}
