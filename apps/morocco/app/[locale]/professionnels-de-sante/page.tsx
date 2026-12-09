import type { Metadata } from "next";
import { Suspense } from "react";
import { DirectorySkeleton } from "@/components/loading/public-skeletons";
import { serializeJsonLd } from "@/seo/json-ld";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { RealProfessionalsDirectoryPage } from "@/components/public-directory/public-directory-pages";
import {
  getPublicDirectoryCatalogs,
  getPublishedProfessionalCards,
} from "@/lib/public-directory";
import {
  parsePublicProfessionalDirectoryParams,
  type DirectorySearchParams,
} from "@/routing/filters";
import { requireAppLocale } from "@/routing/resolve";
import { buildProfessionalsHubMetadata } from "@/seo/builders";
import { metadataWithFilters } from "@/seo/page-metadata";
import { buildProfessionalsDirectoryJsonLd } from "@/seo/professionals-directory-json-ld";

type ProfessionalsHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<DirectorySearchParams>;
};

export async function generateMetadata({
  params,
  searchParams,
}: ProfessionalsHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(
    buildProfessionalsHubMetadata(locale),
    searchParams,
  );
}

export default async function ProfessionalsHubPage({
  params,
  searchParams,
}: ProfessionalsHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const resolvedSearchParams = await searchParams;
  const query = parsePublicProfessionalDirectoryParams(resolvedSearchParams);
  return (
    <Suspense fallback={<DirectorySkeleton page="professionals" />}>
      <ProfessionalsDirectoryContent locale={locale} query={query} />
    </Suspense>
  );
}

async function ProfessionalsDirectoryContent({ locale, query }: {
  locale: ReturnType<typeof requireAppLocale>;
  query: ReturnType<typeof parsePublicProfessionalDirectoryParams>;
}) {
  const [result, catalogs] = await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: query.filters,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    }),
    getPublicDirectoryCatalogs(locale),
  ]);
  const document = buildProfessionalsHubMetadata(locale);
  const t = await getTranslations("professionalDirectory");
  const title = t("hubTitle");
  const jsonLd = buildProfessionalsDirectoryJsonLd({
    locale,
    canonicalPath: document.canonicalPath,
    name: title,
    breadcrumbs: document.breadcrumbs,
    professionals: result.items,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <RealProfessionalsDirectoryPage
        breadcrumbs={document.breadcrumbs}
        canonicalPath={document.canonicalPath}
        catalogs={catalogs}
        filters={query.filters}
        intro={t("hubIntro")}
        result={result}
        title={title}
      />
    </>
  );
}
