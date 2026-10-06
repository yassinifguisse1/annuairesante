import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { getTranslations } from "next-intl/server";

import { CityCompaniesSection } from "@/components/cities/city-companies-section";
import { CityEquipmentSection } from "@/components/cities/city-equipment-section";
import { CityGuidesSection } from "@/components/cities/city-guides-section";
import { CityHomeServicesSection } from "@/components/cities/city-home-services-section";
import { CityPageHeader } from "@/components/cities/city-page-header";
import { CityProfessionalsSection } from "@/components/cities/city-professionals-section";
import { CitySpecialtiesSection } from "@/components/cities/city-specialties-section";
import { RelatedCities } from "@/components/cities/related-cities";
import {
  cityCompaniesDirectoryHref,
  cityProfessionalsDirectoryHref,
  listCityDiscoveryOptions,
  listCityEquipmentLinks,
  listCityHomeServiceLinks,
  listCitySpecialtyLinks,
  listRelatedCities,
} from "@/config/city-directory";
import type { CityDirectoryPreview } from "@/domain/city-directory";
import type { AppLocale } from "@/i18n/locales";
import { getPublishedArticleBySlug } from "@/lib/editorial";
import { pathnames } from "@/routing/pathnames";

export type LocalizedCityPage = {
  slug: string;
  name: string;
  eyebrow: string;
  h1: string;
  intro: string;
};

export type CityPageProps = {
  locale: AppLocale;
  city: LocalizedCityPage;
  breadcrumbs: readonly BreadcrumbItem[];
  preview: CityDirectoryPreview;
};

export async function CityPage({
  locale,
  city,
  breadcrumbs,
  preview,
}: CityPageProps) {
  const t = await getTranslations("citiesDirectory");
  const professionalCopy = await getTranslations(
    "professionalDirectory.results",
  );
  const companyCopy = await getTranslations("companyDirectory.results");
  const context = await getTranslations("cities.context");
  const intents = listCityDiscoveryOptions(locale, {
    equipmentHub: t("search.equipmentHub"),
  });
  const specialtyLinks = listCitySpecialtyLinks(city.slug, locale).map(
    (link) => ({
      ...link,
      name: t("linkWithCity", { label: link.name, city: city.name }),
    }),
  );
  const equipmentLinks = listCityEquipmentLinks(city.slug, locale).map(
    (link) => ({
      ...link,
      name: t("linkWithCity", { label: link.name, city: city.name }),
    }),
  );
  const homeServiceLinks = listCityHomeServiceLinks(city.slug, locale).map(
    (link) => ({
      ...link,
      name: t("linkWithCity", { label: link.name, city: city.name }),
    }),
  );
  const relatedCities = listRelatedCities(city.slug, locale).map((item) => ({
    slug: item.slug,
    name: item.name,
    href: pathnames.city(item.slug),
    featured: false,
    image: item.image,
    contextKey: item.contextKey,
  }));
  const cityGuide = await getPublishedArticleBySlug(
    "comment-choisir-lit-medicalise",
    locale,
  );
  const cityGuides = cityGuide
    ? [
        {
          slug: cityGuide.slug,
          title: cityGuide.title,
          category: cityGuide.category.name,
          excerpt: cityGuide.excerpt,
          readingTime: `${cityGuide.readingTimeMinutes} min`,
          href: pathnames.guide(cityGuide.slug),
          image: cityGuide.image,
        },
      ]
    : [];

  return (
    <main className="grid gap-[clamp(2rem,4.5vw,3.5rem)]" id="contenu-principal">
      <CityPageHeader
        breadcrumbs={breadcrumbs}
        cityName={city.name}
        citySlug={city.slug}
        eyebrow={city.eyebrow}
        intents={intents}
        intro={city.intro}
        title={city.h1}
      />

      <CityProfessionalsSection
        copy={{
          verified: professionalCopy("verified"),
          homeVisit: professionalCopy("homeVisit"),
          cabinet: professionalCopy("cabinet"),
          viewProfile: professionalCopy("viewProfile"),
        }}
        ctaHref={cityProfessionalsDirectoryHref(city.slug)}
        ctaLabel={t("professionals.cta", { city: city.name })}
        empty={t("professionals.empty")}
        professionals={preview.professionals}
        title={t("professionals.title", { city: city.name })}
      />

      <CitySpecialtiesSection
        label={t("specialties.label", { city: city.name })}
        links={specialtyLinks}
        title={t("specialties.title", { city: city.name })}
      />

      <CityCompaniesSection
        companies={preview.companies}
        copyFor={(company) => ({
          verified: companyCopy("verified"),
          viewProfile: companyCopy("viewProfile"),
          call: companyCopy("call", { name: company.name }),
          capabilitiesLabel: companyCopy("capabilitiesLabel"),
          capabilities: {
            sale: companyCopy("capabilities.sale"),
            rental: companyCopy("capabilities.rental"),
            delivery: companyCopy("capabilities.delivery"),
            installation: companyCopy("capabilities.installation"),
            maintenance: companyCopy("capabilities.maintenance"),
            homeIntervention: companyCopy("capabilities.homeIntervention"),
          },
        })}
        ctaHref={cityCompaniesDirectoryHref(city.slug)}
        ctaLabel={t("companies.cta")}
        empty={t("companies.empty")}
        title={t("companies.title", { city: city.name })}
      />

      <CityEquipmentSection
        label={t("equipment.label", { city: city.name })}
        links={equipmentLinks}
        title={t("equipment.title", { city: city.name })}
      />

      <CityHomeServicesSection
        label={t("homeCare.label", { city: city.name })}
        links={homeServiceLinks}
        title={t("homeCare.title", { city: city.name })}
      />

      <CityGuidesSection
        guides={cityGuides}
        readGuideLabel={t("guides.readGuide")}
        title={t("guides.title")}
      />

      <RelatedCities
        cities={relatedCities}
        contextByKey={{
          professionalsAndCompanies: context("professionalsAndCompanies"),
          nearbyHealth: context("nearbyHealth"),
        }}
        title={t("related.title")}
      />
    </main>
  );
}
