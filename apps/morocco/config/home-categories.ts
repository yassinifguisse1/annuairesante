import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Ambulance,
  BriefcaseMedical,
  Building2,
  HeartHandshake,
  HeartPulse,
  House,
  Package,
  Stethoscope,
  Wind,
} from "lucide-react";

import { pathnames } from "@/routing/pathnames";

export type HomeCategorySlug =
  | "medecins"
  | "infirmiers"
  | "kinesitherapeutes"
  | "cliniques-centres"
  | "materiel-medical"
  | "location-materiel"
  | "oxygene-respiration"
  | "soins-domicile"
  | "aide-personnes-agees"
  | "ambulance-transport";

export type HomeCategoryDefinition = {
  slug: HomeCategorySlug;
  icon: LucideIcon;
};

export const HOME_CATEGORY_DEFINITIONS = [
  { slug: "medecins", icon: Stethoscope },
  { slug: "infirmiers", icon: HeartPulse },
  { slug: "kinesitherapeutes", icon: Activity },
  { slug: "cliniques-centres", icon: Building2 },
  { slug: "materiel-medical", icon: BriefcaseMedical },
  { slug: "location-materiel", icon: Package },
  { slug: "oxygene-respiration", icon: Wind },
  { slug: "soins-domicile", icon: House },
  { slug: "aide-personnes-agees", icon: HeartHandshake },
  { slug: "ambulance-transport", icon: Ambulance },
] as const satisfies readonly HomeCategoryDefinition[];

const HOME_CATEGORY_HREFS = {
  medecins: pathnames.specialty("medecin-generaliste"),
  infirmiers: pathnames.profession("infirmier"),
  kinesitherapeutes: pathnames.profession("kinesitherapeute"),
  "cliniques-centres": pathnames.companyCategory("cliniques-centres"),
  "materiel-medical": pathnames.equipmentHub,
  "location-materiel": pathnames.companyCategory("location-materiel"),
  "oxygene-respiration": pathnames.equipment("concentrateur-oxygene"),
  "soins-domicile": pathnames.homeCareHub,
  "aide-personnes-agees": pathnames.homeCareService("aide-personnes-agees"),
  "ambulance-transport": pathnames.homeCareService("ambulance-privee"),
} as const satisfies Record<HomeCategorySlug, string>;

export function getHomeCategories() {
  return HOME_CATEGORY_DEFINITIONS.map((definition) => ({
    ...definition,
    href: HOME_CATEGORY_HREFS[definition.slug],
  }));
}
