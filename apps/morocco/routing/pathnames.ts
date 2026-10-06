export const pathnames = {
  home: "/",
  professionalsHub: "/professionnels-de-sante",
  specialty: (specialtySlug: string) =>
    `/professionnels-de-sante/${specialtySlug}`,
  specialtyCity: (specialtySlug: string, citySlug: string) =>
    `/professionnels-de-sante/${specialtySlug}/${citySlug}`,
  professional: (slug: string) => `/professionnel/${slug}`,
  companiesHub: "/entreprises",
  company: (slug: string) => `/entreprise/${slug}`,
  equipmentHub: "/materiel-medical",
  equipment: (productSlug: string) => `/materiel-medical/${productSlug}`,
  equipmentCity: (productSlug: string, citySlug: string) =>
    `/materiel-medical/${productSlug}/${citySlug}`,
  homeCareHub: "/services-a-domicile",
  homeCareService: (serviceSlug: string) =>
    `/services-a-domicile/${serviceSlug}`,
  homeCareServiceCity: (serviceSlug: string, citySlug: string) =>
    `/services-a-domicile/${serviceSlug}/${citySlug}`,
  citiesHub: "/villes",
  city: (citySlug: string) => `/villes/${citySlug}`,
  guidesHub: "/guides",
  guide: (slug: string) => `/guides/${slug}`,
  author: (slug: string) => `/auteurs/${slug}`,
  search: "/recherche",
} as const;
