import { localePath } from "@annuaire-sante/seo/locale-path";

import { countryConfig } from "@/config/country";
import { pathnames } from "@/routing/pathnames";

export type MoroccoLocale = (typeof countryConfig.supportedLocales)[number];

export type RouteQuery = Record<string, string | undefined>;

function withQuery(path: `/${string}`, query?: RouteQuery): string {
  if (!query) {
    return path;
  }

  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value) {
      search.set(key, value);
    }
  }

  const encoded = search.toString();
  return encoded ? `${path}?${encoded}` : path;
}

export function withSearchParams(
  path: `/${string}`,
  searchParams: URLSearchParams,
): string {
  const encoded = searchParams.toString();
  return encoded ? `${path}?${encoded}` : path;
}

export function createRoutes(locale: string = countryConfig.defaultLocale) {
  return {
    home: () => localePath(locale, pathnames.home),
    professionalsHub: () => localePath(locale, pathnames.professionalsHub),
    specialty: (specialtySlug: string) =>
      localePath(locale, pathnames.specialty(specialtySlug)),
    specialtyCity: (specialtySlug: string, citySlug: string) =>
      localePath(locale, pathnames.specialtyCity(specialtySlug, citySlug)),
    professional: (slug: string) =>
      localePath(locale, pathnames.professional(slug)),
    companiesHub: () => localePath(locale, pathnames.companiesHub),
    companyCategory: (categorySlug: string) =>
      localePath(locale, pathnames.companyCategory(categorySlug)),
    companyCategoryCity: (categorySlug: string, citySlug: string) =>
      localePath(locale, pathnames.companyCategoryCity(categorySlug, citySlug)),
    company: (slug: string) => localePath(locale, pathnames.company(slug)),
    companyProduct: (slug: string, productSlug: string) =>
      localePath(locale, pathnames.companyProduct(slug, productSlug)),
    equipmentHub: () => localePath(locale, pathnames.equipmentHub),
    equipment: (productSlug: string) =>
      localePath(locale, pathnames.equipment(productSlug)),
    equipmentCity: (productSlug: string, citySlug: string) =>
      localePath(locale, pathnames.equipmentCity(productSlug, citySlug)),
    homeCareHub: () => localePath(locale, pathnames.homeCareHub),
    homeCareService: (serviceSlug: string) =>
      localePath(locale, pathnames.homeCareService(serviceSlug)),
    homeCareServiceCity: (serviceSlug: string, citySlug: string) =>
      localePath(locale, pathnames.homeCareServiceCity(serviceSlug, citySlug)),
    citiesHub: () => localePath(locale, pathnames.citiesHub),
    city: (citySlug: string) => localePath(locale, pathnames.city(citySlug)),
    guidesHub: () => localePath(locale, pathnames.guidesHub),
    guide: (slug: string) => localePath(locale, pathnames.guide(slug)),
    author: (slug: string) => localePath(locale, pathnames.author(slug)),
    about: () => localePath(locale, pathnames.about),
    contact: () => localePath(locale, pathnames.contact),
    legalNotice: () => localePath(locale, pathnames.legalNotice),
    privacyNotice: () => localePath(locale, pathnames.privacyNotice),
    termsOfUse: () => localePath(locale, pathnames.termsOfUse),
    cookiePolicy: () => localePath(locale, pathnames.cookiePolicy),
    search: ((query?: RouteQuery) => {
      const path = localePath(locale, pathnames.search);
      return query ? withQuery(path, query) : path;
    }) as {
      (): `/${string}`;
      (query: RouteQuery): string;
    },
  };
}

export const routes = createRoutes(countryConfig.defaultLocale);
