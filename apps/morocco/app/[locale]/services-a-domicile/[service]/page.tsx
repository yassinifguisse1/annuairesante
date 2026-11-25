import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverySkeleton } from "@/components/loading/public-skeletons";
import { serializeJsonLd } from "@/seo/json-ld";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PublicProviderDiscoveryPage } from "@/components/public-directory/public-discovery-pages";
import {
  getPublicService,
  getPublishedCompanyCards,
  getPublishedProfessionalCards,
} from "@/lib/public-directory";
import type { DirectorySearchParams } from "@/routing/filters";
import {
  parseDiscoveryPaginationParams,
  serializeDiscoveryPaginationParams,
} from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import {
  redirectHomeCareServiceIfNeeded,
  requireAppLocale,
} from "@/routing/resolve";
import { withSearchParams } from "@/routing/routes";
import { buildServiceMetadata } from "@/seo/builders";
import { buildHomeCareDirectoryJsonLd } from "@/seo/home-care-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type HomeCareServicePageProps = {
  params: Promise<{ locale: string; service: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export const dynamic = "force-dynamic";

async function serviceResults(
  locale: ReturnType<typeof requireAppLocale>,
  serviceSlug: string,
  pageSize: number,
  cursors: { professionalCursor?: string; companyCursor?: string },
) {
  return await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: { serviceSlug, verified: false },
      pageSize,
      ...(cursors.professionalCursor
        ? { cursor: cursors.professionalCursor }
        : {}),
    }),
    getPublishedCompanyCards({
      locale,
      filters: {
        serviceSlug,
        verified: false,
        sale: false,
        rental: false,
        delivery: false,
        installation: false,
        maintenance: false,
      },
      pageSize,
      ...(cursors.companyCursor ? { cursor: cursors.companyCursor } : {}),
    }),
  ]);
}

export async function generateMetadata({
  params,
  searchParams,
}: HomeCareServicePageProps): Promise<Metadata> {
  const { locale: localeParam, service: slug } = await params;
  const locale = requireAppLocale(localeParam);
  redirectHomeCareServiceIfNeeded(locale, slug);
  const service = await getPublicService(slug, locale);
  if (!service) notFound();
  const [professionals, companies] = await serviceResults(
    locale,
    service.slug,
    1,
    {},
  );
  return metadataWithFilters(
    buildServiceMetadata({
      locale,
      name: service.name ?? service.slug,
      slug: service.slug,
      indexability:
        professionals.items.length + companies.items.length > 0
          ? "indexable"
          : "noindex",
    }),
    searchParams,
  );
}

export default async function HomeCareServicePage({
  params,
  searchParams,
}: HomeCareServicePageProps) {
  const { locale: localeParam, service: slug } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  redirectHomeCareServiceIfNeeded(locale, slug);
  const service = await getPublicService(slug, locale);
  if (!service) notFound();
  const resolvedSearchParams = await searchParams;
  const cursors = parseDiscoveryPaginationParams(resolvedSearchParams);
  return (
    <Suspense fallback={<DiscoverySkeleton page="home-care-service" />}>
      <HomeCareServiceContent locale={locale} service={service} cursors={cursors} />
    </Suspense>
  );
}

async function HomeCareServiceContent({ locale, service, cursors }: {
  locale: ReturnType<typeof requireAppLocale>;
  service: NonNullable<Awaited<ReturnType<typeof getPublicService>>>;
  cursors: ReturnType<typeof parseDiscoveryPaginationParams>;
}) {
  const [[professionals, companies], t] = await Promise.all([
    serviceResults(locale, service.slug, 12, cursors),
    getTranslations("homeCareDirectory"),
  ]);
  const name = service.name ?? service.slug;
  const path = pathnames.homeCareService(service.slug) as `/${string}`;
  const document = buildServiceMetadata({
    locale,
    name,
    slug: service.slug,
    indexability:
      professionals.items.length + companies.items.length > 0
        ? "indexable"
        : "noindex",
  });
  const jsonLd = buildHomeCareDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <PublicProviderDiscoveryPage
        breadcrumbs={document.breadcrumbs}
        companies={companies}
        companiesNextHref={
          companies.isDone
            ? undefined
            : withSearchParams(
                path,
                serializeDiscoveryPaginationParams({
                  professionalCursor: cursors.professionalCursor,
                  companyCursor: companies.continueCursor,
                }),
              )
        }
        eyebrow={t("eyebrow")}
        intro={t("context.serviceBody")}
        professionals={professionals}
        professionalsNextHref={
          professionals.isDone
            ? undefined
            : withSearchParams(
                path,
                serializeDiscoveryPaginationParams({
                  professionalCursor: professionals.continueCursor,
                  companyCursor: cursors.companyCursor,
                }),
              )
        }
        title={name}
      />
    </>
  );
}
