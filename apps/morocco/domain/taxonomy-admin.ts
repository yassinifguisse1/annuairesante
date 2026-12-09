export const taxonomySections = [
  "professions",
  "specialties",
  "professionSpecialties",
  "companyCategories",
  "serviceCategories",
  "services",
  "equipmentCategories",
  "equipmentTypes",
] as const;

export type TaxonomySection = (typeof taxonomySections)[number];

export function parseTaxonomySection(value: unknown): TaxonomySection {
  return taxonomySections.find((section) => section === value) ?? "professions";
}
