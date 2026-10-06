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
  { slug: "casablanca", name: "Casablanca" },
  { slug: "rabat", name: "Rabat" },
  { slug: "marrakech", name: "Marrakech" },
  { slug: "agadir", name: "Agadir" },
  { slug: "tanger", name: "Tanger" },
  { slug: "fes", name: "Fès" },
] as const;

export function getFooterPathnames() {
  return {
    doctors: pathnames.specialty("medecin-generaliste"),
    nurses: pathnames.specialty("infirmier"),
    physiotherapists: pathnames.specialty("kinesitherapeute"),
    professionalsHub: pathnames.professionalsHub,
    homeCareHub: pathnames.homeCareHub,
    equipmentHub: pathnames.equipmentHub,
    oxygen: pathnames.equipment("concentrateur-oxygene"),
    elderlyCare: pathnames.homeCareService("aide-personnes-agees"),
    ambulance: pathnames.homeCareService("ambulance-privee"),
    companiesHub: pathnames.companiesHub,
    citiesHub: pathnames.citiesHub,
    city: pathnames.city,
    guidesHub: pathnames.guidesHub,
    addActivity: `${pathnames.home}#ajouter-activite`,
    verification: `${pathnames.home}#confiance`,
  } as const;
}
