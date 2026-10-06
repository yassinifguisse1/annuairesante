import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CitiesHub } from "@/components/cities/cities-hub";
import { requireAppLocale } from "@/routing/resolve";
import { buildCitiesHubMetadata } from "@/seo/builders";
import { buildCitiesDirectoryJsonLd } from "@/seo/cities-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CitiesHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
  searchParams,
}: CitiesHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return metadataWithFilters(buildCitiesHubMetadata(locale), searchParams);
}

export default async function CitiesHubPage({ params }: CitiesHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const document = buildCitiesHubMetadata(locale);
  const jsonLd = buildCitiesDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <CitiesHub breadcrumbs={document.breadcrumbs} locale={locale} />
    </>
  );
}
