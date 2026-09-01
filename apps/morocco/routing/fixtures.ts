import type {
  IndexabilityStatus,
  PublicEntityType,
} from "@annuaire-sante/seo/contracts";

export type CatalogEntry = {
  readonly slug: string;
  readonly name: string;
  readonly entityType: PublicEntityType;
  readonly indexability: IndexabilityStatus;
};

export type CombinationKey =
  "specialty-city" | "equipment-city" | "home-care-city";

export type CombinationEntry = {
  readonly kind: CombinationKey;
  readonly primarySlug: string;
  readonly citySlug: string;
  readonly indexability: IndexabilityStatus;
};

export const SPECIALTIES: readonly CatalogEntry[] = [
  {
    slug: "cardiologue",
    name: "Cardiologue",
    entityType: "specialty",
    indexability: "noindex",
  },
  {
    slug: "medecin-generaliste",
    name: "Médecin généraliste",
    entityType: "specialty",
    indexability: "noindex",
  },
  {
    slug: "kinesitherapeute",
    name: "Kinésithérapeute",
    entityType: "specialty",
    indexability: "noindex",
  },
  {
    slug: "infirmier",
    name: "Infirmier",
    entityType: "specialty",
    indexability: "noindex",
  },
];

export const CITIES: readonly CatalogEntry[] = [
  {
    slug: "casablanca",
    name: "Casablanca",
    entityType: "city",
    indexability: "noindex",
  },
  { slug: "rabat", name: "Rabat", entityType: "city", indexability: "noindex" },
  {
    slug: "marrakech",
    name: "Marrakech",
    entityType: "city",
    indexability: "noindex",
  },
  {
    slug: "agadir",
    name: "Agadir",
    entityType: "city",
    indexability: "noindex",
  },
  {
    slug: "tanger",
    name: "Tanger",
    entityType: "city",
    indexability: "noindex",
  },
  { slug: "fes", name: "Fès", entityType: "city", indexability: "noindex" },
  { slug: "oujda", name: "Oujda", entityType: "city", indexability: "noindex" },
];

export const EQUIPMENT: readonly CatalogEntry[] = [
  {
    slug: "lit-medicalise",
    name: "Lit médicalisé",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "fauteuil-roulant",
    name: "Fauteuil roulant",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "deambulateur",
    name: "Déambulateur",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "bequilles-cannes",
    name: "Béquilles & cannes",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "matelas-anti-escarres",
    name: "Matelas anti-escarres",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "leve-personne",
    name: "Lève-personne",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "concentrateur-oxygene",
    name: "Concentrateur d’oxygène",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "bouteille-oxygene",
    name: "Bouteille d’oxygène",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "cpap",
    name: "CPAP",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "bipap",
    name: "BIPAP",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "nebuliseur",
    name: "Nébuliseur",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "oxymetre",
    name: "Oxymètre",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "mobilier-medical",
    name: "Mobilier médical",
    entityType: "equipment",
    indexability: "noindex",
  },
  {
    slug: "materiel-reeducation",
    name: "Matériel de rééducation",
    entityType: "equipment",
    indexability: "noindex",
  },
];

export const HOME_CARE_SERVICES: readonly CatalogEntry[] = [
  {
    slug: "infirmier-a-domicile",
    name: "Infirmier à domicile",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "kinesitherapie-a-domicile",
    name: "Kinésithérapie à domicile",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "reeducation-a-domicile",
    name: "Rééducation à domicile",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "aide-personnes-agees",
    name: "Aide aux personnes âgées",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "assistance-malades",
    name: "Assistance aux malades",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "accompagnement-post-operatoire",
    name: "Accompagnement post-opératoire",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "assistance-handicap",
    name: "Assistance handicap",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "auxiliaire-de-vie",
    name: "Auxiliaire de vie",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "assistance-nuit",
    name: "Assistance de nuit",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "transport-patients",
    name: "Transport de patients",
    entityType: "home-care-service",
    indexability: "noindex",
  },
  {
    slug: "ambulance-privee",
    name: "Ambulance privée",
    entityType: "home-care-service",
    indexability: "noindex",
  },
];

export const PROFESSIONALS: readonly CatalogEntry[] = [
  {
    slug: "dr-salma-bennani",
    name: "Dr. Salma Bennani",
    entityType: "professional",
    indexability: "indexable",
  },
  {
    slug: "youssef-el-amrani",
    name: "Youssef El Amrani",
    entityType: "professional",
    indexability: "indexable",
  },
  {
    slug: "fatima-zahra-alaoui",
    name: "Fatima Zahra Alaoui",
    entityType: "professional",
    indexability: "indexable",
  },
  {
    slug: "amine-idrissi",
    name: "Amine Idrissi",
    entityType: "professional",
    indexability: "indexable",
  },
  {
    slug: "leila-mansouri",
    name: "Leila Mansouri",
    entityType: "professional",
    indexability: "indexable",
  },
  {
    slug: "nadia-benjelloun",
    name: "Nadia Benjelloun",
    entityType: "professional",
    indexability: "indexable",
  },
];

export const COMPANIES: readonly CatalogEntry[] = [
  {
    slug: "atlas-medical",
    name: "Atlas Médical",
    entityType: "company",
    indexability: "indexable",
  },
  {
    slug: "oxycare-maroc",
    name: "OxyCare Maroc",
    entityType: "company",
    indexability: "indexable",
  },
  {
    slug: "sante-confort",
    name: "Santé Confort",
    entityType: "company",
    indexability: "indexable",
  },
  {
    slug: "assistance-medicale-agadir",
    name: "Assistance Médicale Agadir",
    entityType: "company",
    indexability: "indexable",
  },
  {
    slug: "ambulances-casa-urgence",
    name: "Ambulances Casa Urgence",
    entityType: "company",
    indexability: "indexable",
  },
];

/**
 * Explicit combination overrides. Known parent slugs still resolve without
 * an override; those pages stay noindex until quality rules pass.
 */
export const COMBINATION_OVERRIDES: readonly CombinationEntry[] = [
  {
    kind: "equipment-city",
    primarySlug: "lit-medicalise",
    citySlug: "oujda",
    indexability: "noindex",
  },
];

export function findCatalogEntry(
  catalog: readonly CatalogEntry[],
  slug: string,
): CatalogEntry | undefined {
  return catalog.find((entry) => entry.slug === slug);
}

export function findCombinationOverride(
  kind: CombinationKey,
  primarySlug: string,
  citySlug: string,
): CombinationEntry | undefined {
  return COMBINATION_OVERRIDES.find(
    (entry) =>
      entry.kind === kind &&
      entry.primarySlug === primarySlug &&
      entry.citySlug === citySlug,
  );
}
