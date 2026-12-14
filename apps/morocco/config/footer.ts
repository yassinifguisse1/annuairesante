import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

export type FooterLink = {
  label: string;
  href: string;
};

export type FooterLinkGroupId =
  "professionals" | "services" | "cities" | "directory";

export type FooterLinkGroupData = {
  id: FooterLinkGroupId;
  title: string;
  links: readonly FooterLink[];
};

export const FOOTER_CITY_LINKS = [
  {
    slug: "casablanca",
    name: { fr: "Casablanca", ar: "الدار البيضاء", en: "Casablanca" },
  },
  { slug: "rabat", name: { fr: "Rabat", ar: "الرباط", en: "Rabat" } },
  {
    slug: "marrakech",
    name: { fr: "Marrakech", ar: "مراكش", en: "Marrakech" },
  },
  { slug: "agadir", name: { fr: "Agadir", ar: "أكادير", en: "Agadir" } },
  { slug: "tanger", name: { fr: "Tanger", ar: "طنجة", en: "Tangier" } },
  { slug: "fes", name: { fr: "Fès", ar: "فاس", en: "Fez" } },
] as const;

export function getFooterCityLinks(locale: AppLocale) {
  return FOOTER_CITY_LINKS.map((city) => ({
    slug: city.slug,
    name: city.name[locale],
  }));
}

export function getFooterPathnames() {
  return {
    doctors: pathnames.specialty("medecin-generaliste"),
    nurses: pathnames.profession("infirmier"),
    physiotherapists: pathnames.profession("kinesitherapeute"),
    professionalsHub: pathnames.professionalsHub,
    homeCareHub: pathnames.homeCareHub,
    equipmentHub: pathnames.equipmentHub,
    equipmentRental: pathnames.companyCategory("location-materiel"),
    oxygen: pathnames.equipment("concentrateur-oxygene"),
    elderlyCare: pathnames.homeCareService("aide-personnes-agees"),
    ambulance: pathnames.homeCareService("ambulance-privee"),
    companiesHub: pathnames.companiesHub,
    citiesHub: pathnames.citiesHub,
    city: pathnames.city,
    guidesHub: pathnames.guidesHub,
    about: pathnames.about,
    contact: pathnames.contact,
    addActivity: pathnames.workspaceOnboarding,
    verification: `${pathnames.home}#confiance`,
  } as const;
}
