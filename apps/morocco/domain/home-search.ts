import type {
  PublicCompanyDirectoryFilters,
  PublicDirectoryCatalogs,
  PublicDirectoryOption,
  PublicProfessionalDirectoryFilters,
} from "./public-directory.ts";

/** Result types offered by the homepage search. */
export const HOME_SEARCH_TYPES = [
  "tous",
  "professionnels",
  "entreprises",
  "materiel-services",
] as const;
export type HomeSearchType = (typeof HOME_SEARCH_TYPES)[number];

export type HomeSearchInput = {
  /** Free text from "Que recherchez-vous ?". */
  q?: string | undefined;
  /** Free text city name from "Où ?". */
  where?: string | undefined;
  /** City slug, when a link already knows it. */
  city?: string | undefined;
  type?: string | undefined;
};

export type HomeSearchIntent = {
  type: HomeSearchType;
  text: string | null;
  where: string | null;
  city: PublicDirectoryOption | null;
  /** True when "Où ?" was filled but matched no known city. */
  unknownCity: boolean;
  professionals: PublicProfessionalDirectoryFilters;
  companies: PublicCompanyDirectoryFilters;
  /** Product search by name or brand; null when the type or the text leaves it out. */
  products: { searchText: string; physicalCitySlug?: string | undefined } | null;
};

const MAXIMUM_TEXT_LENGTH = 120;

/** Lowercase, accent-free and hyphen-free, so "Fès" matches "fes". */
export function normalizeSearchTerm(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[-_’']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clean(value: string | undefined): string | null {
  const text = value?.trim().slice(0, MAXIMUM_TEXT_LENGTH) ?? "";
  return text.length > 0 ? text : null;
}

function candidates(option: PublicDirectoryOption): string[] {
  return [option.name, option.slug]
    .filter((value): value is string => Boolean(value))
    .map(normalizeSearchTerm);
}

/**
 * Finds the catalog entry a visitor most likely meant: an exact name or slug
 * first, then a name that starts with what was typed (at least 4 letters, so
 * "cardio" finds "Cardiologie" but "ca" finds nothing).
 */
export function matchCatalogOption(
  text: string,
  options: readonly PublicDirectoryOption[],
): PublicDirectoryOption | null {
  const term = normalizeSearchTerm(text);
  if (term.length < 2) return null;
  const exact = options.find((option) => candidates(option).includes(term));
  if (exact) return exact;
  if (term.length < 4) return null;
  return (
    options.find((option) =>
      candidates(option).some(
        (name) => name.startsWith(term) || term.startsWith(name),
      ),
    ) ?? null
  );
}

function searchType(value: string | undefined): HomeSearchType {
  return HOME_SEARCH_TYPES.find((type) => type === value) ?? "tous";
}

/**
 * Turns the homepage form into directory filters. Text that names a known
 * specialty, profession, service or equipment becomes that filter, because
 * the name search only looks at listing names; anything else stays a name
 * search.
 */
export function resolveHomeSearch(
  input: HomeSearchInput,
  catalogs: PublicDirectoryCatalogs,
): HomeSearchIntent {
  const text = clean(input.q);
  const where = clean(input.where);
  const city =
    (input.city
      ? catalogs.cities.find((option) => option.slug === input.city)
      : undefined) ??
    (where ? matchCatalogOption(where, catalogs.cities) : null) ??
    null;

  const specialty = text
    ? matchCatalogOption(text, catalogs.specialties)
    : null;
  const profession =
    text && !specialty ? matchCatalogOption(text, catalogs.professions) : null;
  const equipment = text
    ? matchCatalogOption(text, catalogs.equipmentTypes)
    : null;
  const category =
    text && !equipment
      ? matchCatalogOption(text, catalogs.companyCategories)
      : null;
  const service = text ? matchCatalogOption(text, catalogs.services) : null;

  const professionalMatched = Boolean(specialty || profession || service);
  const companyMatched = Boolean(equipment || category || service);
  // Text of two letters or more is the minimum the name search accepts.
  const nameSearch = text && text.length >= 2 ? text : undefined;

  const professionals: PublicProfessionalDirectoryFilters = {
    verified: false,
    ...(specialty ? { specialtySlug: specialty.slug } : {}),
    ...(profession ? { professionSlug: profession.slug } : {}),
    ...(service && !specialty && !profession
      ? { serviceSlug: service.slug }
      : {}),
    ...(!professionalMatched && nameSearch ? { searchText: nameSearch } : {}),
    ...(city ? { physicalCitySlug: city.slug } : {}),
  };
  const companies: PublicCompanyDirectoryFilters = {
    verified: false,
    sale: false,
    rental: false,
    delivery: false,
    installation: false,
    maintenance: false,
    ...(equipment ? { equipmentTypeSlug: equipment.slug } : {}),
    ...(category ? { categorySlug: category.slug } : {}),
    ...(service && !equipment && !category
      ? { serviceSlug: service.slug }
      : {}),
    ...(!companyMatched && nameSearch ? { searchText: nameSearch } : {}),
    ...(city ? { physicalCitySlug: city.slug } : {}),
  };

  const type = searchType(input.type);
  // Products belong to companies, so every type that shows companies shows them.
  // They search the text as typed, even when it also names an equipment type.
  const products =
    nameSearch && type !== "professionnels"
      ? {
          searchText: nameSearch,
          ...(city ? { physicalCitySlug: city.slug } : {}),
        }
      : null;

  return {
    type,
    text,
    where,
    city,
    unknownCity: Boolean(where && !city),
    professionals,
    companies,
    products,
  };
}

/**
 * The directory that answers a single-type search better than the mixed page.
 * An unrecognised city stays on the mixed page so the visitor sees the notice,
 * and so do matching products, which the company directory cannot show.
 */
export function directoryForSearch(
  intent: Pick<HomeSearchIntent, "type" | "unknownCity">,
  hasProducts: boolean,
): "professionals" | "companies" | null {
  if (intent.unknownCity || intent.type === "tous") return null;
  if (intent.type === "professionnels") return "professionals";
  return hasProducts ? null : "companies";
}
