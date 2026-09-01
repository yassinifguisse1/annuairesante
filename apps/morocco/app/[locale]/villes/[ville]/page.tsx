import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { CityPage } from "@/components/cities/city-page";
import {
  CITY_DIRECTORY,
  findCityDirectoryEntry,
  getCityDirectoryIndexability,
  localizeCityDirectoryEntry,
  queryCityDirectoryPreview,
} from "@/config/city-directory";
import { routing } from "@/i18n/routing";
import { redirectCityIfNeeded, requireAppLocale } from "@/routing/resolve";
import { buildCityMetadata } from "@/seo/builders";
import { buildCitiesDirectoryJsonLd } from "@/seo/cities-directory-json-ld";
import { metadataWithFilters } from "@/seo/page-metadata";

type CityPageProps = {
  params: Promise<{ locale: string; ville: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    CITY_DIRECTORY.filter((city) => city.active).map((city) => ({
      locale,
      ville: city.slug,
    })),
  );
}

function requireCity(slug: string) {
  const city = findCityDirectoryEntry(slug);
  if (!city) notFound();
  return city;
}

export async function generateMetadata({
  params,
  searchParams,
}: CityPageProps): Promise<Metadata> {
  const { locale: localeParam, ville } = await params;
  const locale = requireAppLocale(localeParam);
  redirectCityIfNeeded(locale, ville);
  const city = localizeCityDirectoryEntry(requireCity(ville), locale);
  const preview = queryCityDirectoryPreview(locale, city.slug);

  return metadataWithFilters(
    buildCityMetadata({
      locale,
      name: city.name,
      slug: city.slug,
      title: city.seoTitle,
      description: city.seoDescription,
      indexability: getCityDirectoryIndexability({
        kind: "city",
        providerTotal: preview.providerTotal,
      }).status,
    }),
    searchParams,
  );
}

export default async function CityRoutePage({ params }: CityPageProps) {
  const { locale: localeParam, ville } = await params;
  const locale = requireAppLocale(localeParam);
  setRequestLocale(locale);
  redirectCityIfNeeded(locale, ville);
  const city = localizeCityDirectoryEntry(requireCity(ville), locale);
  const preview = queryCityDirectoryPreview(locale, city.slug);
  const document = buildCityMetadata({
    locale,
    name: city.name,
    slug: city.slug,
    title: city.seoTitle,
    description: city.seoDescription,
    indexability: getCityDirectoryIndexability({
      kind: "city",
      providerTotal: preview.providerTotal,
    }).status,
  });
  const jsonLd = buildCitiesDirectoryJsonLd({
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <CityPage
        breadcrumbs={document.breadcrumbs}
        city={city}
        locale={locale}
        preview={preview}
      />
    </>
  );
}
