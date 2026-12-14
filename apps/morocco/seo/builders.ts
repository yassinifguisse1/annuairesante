import type {
  BreadcrumbItem,
  IndexabilityStatus,
  SeoDocument,
} from "@annuaire-sante/seo/contracts";

import { createRoutes } from "@/routing/routes";
import { createSeoDocument, homeCrumbs } from "@/seo/document";
import { getSeoCopy, interpolate } from "@/seo/messages";
import { buildDataAwareProfileDescription } from "@/seo/profile-description";
export { withFilterRobots } from "./filter-robots.ts";

function crumbs(
  locale: string,
  items: readonly BreadcrumbItem[],
): BreadcrumbItem[] {
  return [homeCrumbs(locale), ...items];
}

export function buildHomeMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.home.title,
    description: seo.home.description,
    path: routes.home(),
    breadcrumbs: [homeCrumbs(locale)],
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildProfessionalsHubMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.professionalsHub.title,
    description: seo.professionalsHub.description,
    path: routes.professionalsHub(),
    breadcrumbs: crumbs(locale, [
      {
        name: seo.professionalsHub.breadcrumb,
        path: routes.professionalsHub(),
      },
    ]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildSpecialtyMetadata(options: {
  locale: string;
  name: string;
  breadcrumbName?: string;
  slug: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.specialty.title, { name: options.name }),
    description: interpolate(seo.specialty.description, { name: options.name }),
    path: routes.specialty(options.slug),
    breadcrumbs: crumbs(options.locale, [
      {
        name: seo.professionalsHub.breadcrumb,
        path: routes.professionalsHub(),
      },
      {
        name: options.breadcrumbName ?? options.name,
        path: routes.specialty(options.slug),
      },
    ]),
    entityType: "specialty",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildSpecialtyCityMetadata(options: {
  locale: string;
  specialtyName: string;
  specialtyBreadcrumbName?: string;
  specialtySlug: string;
  cityName: string;
  citySlug: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.specialtyCity.title, {
      specialty: options.specialtyName,
      city: options.cityName,
    }),
    description: interpolate(seo.specialtyCity.description, {
      specialty: options.specialtyName,
      city: options.cityName,
    }),
    path: routes.specialtyCity(options.specialtySlug, options.citySlug),
    breadcrumbs: crumbs(options.locale, [
      {
        name: seo.professionalsHub.breadcrumb,
        path: routes.professionalsHub(),
      },
      {
        name: options.specialtyBreadcrumbName ?? options.specialtyName,
        path: routes.specialty(options.specialtySlug),
      },
      {
        name: options.cityName,
        path: routes.specialtyCity(options.specialtySlug, options.citySlug),
      },
    ]),
    entityType: "specialty",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildProfessionalMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  profession: string;
  /** Left out when the listing has no city: the copy then names the country. */
  city?: string;
  specialtySlug?: string;
  description?: string;
  hasServices: boolean;
  hasServiceAreas: boolean;
  hasPublicContact: boolean;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);
  const professionPath = options.specialtySlug
    ? routes.specialty(options.specialtySlug)
    : routes.professionalsHub();

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(options.city ? seo.professional.title : seo.professional.countryTitle, {
      name: options.name,
      profession: options.profession,
      city: options.city ?? "",
    }),
    description:
      options.description ??
      buildDataAwareProfileDescription({
        locale: options.locale,
        template: options.city ? seo.professional.description : seo.professional.countryDescription,
        values: {
          name: options.name,
          profession: options.profession,
          city: options.city ?? "",
        },
        details: seo.professional.descriptionDetails,
        features: [
          {
            available: options.hasServices,
            label: seo.professional.descriptionDetails.services,
          },
          {
            available: options.hasServiceAreas,
            label: seo.professional.descriptionDetails.serviceAreas,
          },
          {
            available: options.hasPublicContact,
            label: seo.professional.descriptionDetails.contactInformation,
          },
        ],
      }),
    path: routes.professional(options.slug),
    breadcrumbs: crumbs(options.locale, [
      {
        name: seo.professionalsHub.breadcrumb,
        path: routes.professionalsHub(),
      },
      { name: options.profession, path: professionPath },
      { name: options.name, path: routes.professional(options.slug) },
    ]),
    entityType: "professional",
    openGraphType: "profile",
    indexability: options.indexability ?? "indexable",
  });
}

export function buildCompaniesHubMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.companiesHub.title,
    description: seo.companiesHub.description,
    path: routes.companiesHub(),
    breadcrumbs: crumbs(locale, [
      { name: seo.companiesHub.breadcrumb, path: routes.companiesHub() },
    ]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildCompanyCategoryMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);
  const path = routes.companyCategory(options.slug);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.companyCategory.title, { name: options.name }),
    description: interpolate(seo.companyCategory.description, {
      name: options.name,
    }),
    path,
    breadcrumbs: crumbs(options.locale, [
      { name: seo.companiesHub.breadcrumb, path: routes.companiesHub() },
      { name: options.name, path },
    ]),
    entityType: "hub",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildCompanyCategoryCityMetadata(options: {
  locale: string;
  categoryName: string;
  categorySlug: string;
  cityName: string;
  citySlug: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);
  const values = { category: options.categoryName, city: options.cityName };
  const path = routes.companyCategoryCity(
    options.categorySlug,
    options.citySlug,
  );

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.companyCategoryCity.title, values),
    description: interpolate(seo.companyCategoryCity.description, values),
    path,
    breadcrumbs: crumbs(options.locale, [
      { name: seo.companiesHub.breadcrumb, path: routes.companiesHub() },
      {
        name: options.categoryName,
        path: routes.companyCategory(options.categorySlug),
      },
      { name: options.cityName, path },
    ]),
    entityType: "hub",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildCompanyMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  /** Left out when the listing has no city: the copy then names the country. */
  city?: string;
  category: string;
  categoryPath?: `/${string}`;
  description?: string;
  hasServices: boolean;
  hasEquipment: boolean;
  hasPublicContact: boolean;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);
  const categoryPath = options.categoryPath ?? routes.companiesHub();

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(options.city ? seo.company.title : seo.company.countryTitle, {
      name: options.name,
      city: options.city ?? "",
      category: options.category,
    }),
    description:
      options.description ??
      buildDataAwareProfileDescription({
        locale: options.locale,
        template: options.city ? seo.company.description : seo.company.countryDescription,
        values: {
          name: options.name,
          city: options.city ?? "",
          category: options.category,
        },
        details: seo.company.descriptionDetails,
        features: [
          {
            available: options.hasServices,
            label: seo.company.descriptionDetails.services,
          },
          {
            available: options.hasEquipment,
            label: seo.company.descriptionDetails.medicalEquipment,
          },
          {
            available: options.hasPublicContact,
            label: seo.company.descriptionDetails.contactInformation,
          },
        ],
      }),
    path: routes.company(options.slug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.companiesHub.breadcrumb, path: routes.companiesHub() },
      { name: options.category, path: categoryPath },
      { name: options.name, path: routes.company(options.slug) },
    ]),
    entityType: "company",
    openGraphType: "profile",
    indexability: options.indexability ?? "indexable",
  });
}

const PRODUCT_DESCRIPTION_LENGTH = 160;

/** The company's own text, cut on a word for search results. */
function searchDescription(text: string) {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= PRODUCT_DESCRIPTION_LENGTH) return flat;
  return `${flat.slice(0, PRODUCT_DESCRIPTION_LENGTH).replace(/\s+\S*$/, "")}…`;
}

/** One product of a Company. */
export function buildProductMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  companyName: string;
  companySlug: string;
  description?: string;
  indexability: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);
  const values = { name: options.name, company: options.companyName };
  const path = routes.companyProduct(options.companySlug, options.slug);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.product.title, values),
    description: options.description
      ? searchDescription(options.description)
      : interpolate(seo.product.description, values),
    path,
    breadcrumbs: crumbs(options.locale, [
      { name: seo.companiesHub.breadcrumb, path: routes.companiesHub() },
      { name: options.companyName, path: routes.company(options.companySlug) },
      { name: options.name, path },
    ]),
    entityType: "equipment",
    indexability: options.indexability,
  });
}

export function buildEquipmentHubMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.equipmentHub.title,
    description: seo.equipmentHub.description,
    path: routes.equipmentHub(),
    breadcrumbs: crumbs(locale, [
      { name: seo.equipmentHub.breadcrumb, path: routes.equipmentHub() },
    ]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildEquipmentMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.equipment.title, { name: options.name }),
    description: interpolate(seo.equipment.description, { name: options.name }),
    path: routes.equipment(options.slug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.equipmentHub.breadcrumb, path: routes.equipmentHub() },
      { name: options.name, path: routes.equipment(options.slug) },
    ]),
    entityType: "equipment",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildEquipmentCityMetadata(options: {
  locale: string;
  productName: string;
  productSlug: string;
  cityName: string;
  citySlug: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.equipmentCity.title, {
      product: options.productName,
      city: options.cityName,
    }),
    description: interpolate(seo.equipmentCity.description, {
      product: options.productName,
      city: options.cityName,
    }),
    path: routes.equipmentCity(options.productSlug, options.citySlug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.equipmentHub.breadcrumb, path: routes.equipmentHub() },
      {
        name: options.productName,
        path: routes.equipment(options.productSlug),
      },
      {
        name: options.cityName,
        path: routes.equipmentCity(options.productSlug, options.citySlug),
      },
    ]),
    entityType: "equipment",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildHomeCareHubMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.homeCareHub.title,
    description: seo.homeCareHub.description,
    path: routes.homeCareHub(),
    breadcrumbs: crumbs(locale, [
      { name: seo.homeCareHub.breadcrumb, path: routes.homeCareHub() },
    ]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildServiceMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  title?: string;
  description?: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title:
      options.title ?? interpolate(seo.service.title, { name: options.name }),
    description:
      options.description ??
      interpolate(seo.service.description, { name: options.name }),
    path: routes.homeCareService(options.slug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.homeCareHub.breadcrumb, path: routes.homeCareHub() },
      { name: options.name, path: routes.homeCareService(options.slug) },
    ]),
    entityType: "home-care-service",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildServiceCityMetadata(options: {
  locale: string;
  serviceName: string;
  serviceSlug: string;
  cityName: string;
  citySlug: string;
  title?: string;
  description?: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title:
      options.title ??
      interpolate(seo.serviceCity.title, {
        service: options.serviceName,
        city: options.cityName,
      }),
    description:
      options.description ??
      interpolate(seo.serviceCity.description, {
        service: options.serviceName,
        city: options.cityName,
      }),
    path: routes.homeCareServiceCity(options.serviceSlug, options.citySlug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.homeCareHub.breadcrumb, path: routes.homeCareHub() },
      {
        name: options.serviceName,
        path: routes.homeCareService(options.serviceSlug),
      },
      {
        name: options.cityName,
        path: routes.homeCareServiceCity(options.serviceSlug, options.citySlug),
      },
    ]),
    entityType: "home-care-service",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildCitiesHubMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.citiesHub.title,
    description: seo.citiesHub.description,
    path: routes.citiesHub(),
    breadcrumbs: crumbs(locale, [
      { name: seo.citiesHub.breadcrumb, path: routes.citiesHub() },
    ]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildCityMetadata(options: {
  locale: string;
  name: string;
  slug: string;
  title?: string;
  description?: string;
  indexability?: IndexabilityStatus;
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: options.title ?? interpolate(seo.city.title, { name: options.name }),
    description:
      options.description ??
      interpolate(seo.city.description, { name: options.name }),
    path: routes.city(options.slug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.citiesHub.breadcrumb, path: routes.citiesHub() },
      { name: options.name, path: routes.city(options.slug) },
    ]),
    entityType: "city",
    indexability: options.indexability ?? "noindex",
  });
}

export function buildGuidesHubMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.guidesHub.title,
    description: seo.guidesHub.description,
    path: routes.guidesHub(),
    breadcrumbs: crumbs(locale, [
      { name: seo.guidesHub.breadcrumb, path: routes.guidesHub() },
    ]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export function buildGuideMetadata(options: {
  locale: string;
  title: string;
  description: string;
  categoryName: string;
  slug: string;
  indexability?: IndexabilityStatus;
  hreflangLocales?: readonly string[];
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: options.title,
    description: options.description,
    path: routes.guide(options.slug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.guidesHub.breadcrumb, path: routes.guidesHub() },
      { name: options.categoryName, path: routes.guidesHub() },
      { name: options.title, path: routes.guide(options.slug) },
    ]),
    entityType: "guide",
    openGraphType: "article",
    indexability: options.indexability ?? "indexable",
    ...(options.hreflangLocales
      ? { hreflangLocales: options.hreflangLocales }
      : {}),
  });
}

export function buildAuthorMetadata(options: {
  locale: string;
  name: string;
  description?: string;
  slug: string;
  indexability?: IndexabilityStatus;
  hreflangLocales?: readonly string[];
}): SeoDocument {
  const routes = createRoutes(options.locale);
  const seo = getSeoCopy(options.locale);

  return createSeoDocument({
    locale: options.locale,
    title: interpolate(seo.author.title, { name: options.name }),
    description:
      options.description ??
      interpolate(seo.author.description, { name: options.name }),
    path: routes.author(options.slug),
    breadcrumbs: crumbs(options.locale, [
      { name: seo.guidesHub.breadcrumb, path: routes.guidesHub() },
      { name: options.name, path: routes.author(options.slug) },
    ]),
    entityType: "author",
    openGraphType: "profile",
    indexability: options.indexability ?? "indexable",
    ...(options.hreflangLocales
      ? { hreflangLocales: options.hreflangLocales }
      : {}),
  });
}

export function buildSearchMetadata(locale: string): SeoDocument {
  const routes = createRoutes(locale);
  const seo = getSeoCopy(locale);

  return createSeoDocument({
    locale,
    title: seo.search.title,
    description: seo.search.description,
    path: routes.search(),
    breadcrumbs: crumbs(locale, [
      { name: seo.search.breadcrumb, path: routes.search() },
    ]),
    entityType: "search",
    treatAsSearch: true,
  });
}

export type LegalPageKey =
  | "legalNotice"
  | "privacyNotice"
  | "termsOfUse"
  | "cookiePolicy";

export const LEGAL_PAGE_KEYS: readonly LegalPageKey[] = [
  "legalNotice",
  "privacyNotice",
  "termsOfUse",
  "cookiePolicy",
];

export function buildLegalPageMetadata(
  locale: string,
  page: LegalPageKey,
): SeoDocument {
  const routes = createRoutes(locale);
  const copy = getSeoCopy(locale).legal[page];
  const path = routes[page]();

  return createSeoDocument({
    locale,
    title: copy.title,
    description: copy.description,
    path,
    breadcrumbs: crumbs(locale, [{ name: copy.breadcrumb, path }]),
    entityType: "hub",
    indexability: "indexable",
  });
}

export const SITE_PAGE_KEYS = ["about", "contact"] as const;

export type SitePageKey = (typeof SITE_PAGE_KEYS)[number];

export function buildSitePageMetadata(
  locale: string,
  page: SitePageKey,
): SeoDocument {
  const copy = getSeoCopy(locale)[page];
  const path = createRoutes(locale)[page]();

  return createSeoDocument({
    locale,
    title: copy.title,
    description: copy.description,
    path,
    breadcrumbs: crumbs(locale, [{ name: copy.breadcrumb, path }]),
    entityType: "hub",
    indexability: "indexable",
  });
}
