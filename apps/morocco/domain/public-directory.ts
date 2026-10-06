import type {
  PublicCompanyCard,
  PublicProfessionalCard,
} from "../convex/publicDirectory/validators.ts";

export type PublicDirectoryOption = {
  key: string;
  slug: string;
  name: string | null;
};

export type PublicDirectoryCatalogs = {
  professions: readonly PublicDirectoryOption[];
  specialties: readonly PublicDirectoryOption[];
  services: readonly PublicDirectoryOption[];
  companyCategories: readonly PublicDirectoryOption[];
  equipmentTypes: readonly PublicDirectoryOption[];
  cities: readonly PublicDirectoryOption[];
  languages: readonly PublicDirectoryOption[];
};

export type PublicProfessionalDirectoryFilters = {
  searchText?: string | undefined;
  professionSlug?: string | undefined;
  specialtySlug?: string | undefined;
  serviceSlug?: string | undefined;
  physicalCitySlug?: string | undefined;
  serviceAreaCitySlug?: string | undefined;
  languageKey?: string | undefined;
  verified: boolean;
};

export const EMPTY_PUBLIC_PROFESSIONAL_FILTERS: PublicProfessionalDirectoryFilters =
  { verified: false };

export type PublicCompanyDirectoryFilters = {
  searchText?: string | undefined;
  categorySlug?: string | undefined;
  serviceSlug?: string | undefined;
  equipmentTypeSlug?: string | undefined;
  physicalCitySlug?: string | undefined;
  serviceAreaCitySlug?: string | undefined;
  verified: boolean;
  sale: boolean;
  rental: boolean;
  delivery: boolean;
  installation: boolean;
  maintenance: boolean;
};

export const EMPTY_PUBLIC_COMPANY_FILTERS: PublicCompanyDirectoryFilters = {
  verified: false,
  sale: false,
  rental: false,
  delivery: false,
  installation: false,
  maintenance: false,
};

export type PublicDirectoryPage<T> = {
  items: readonly T[];
  continueCursor: string;
  isDone: boolean;
};

export type PublicProfessionalDirectoryPage =
  PublicDirectoryPage<PublicProfessionalCard>;

export type PublicCompanyDirectoryPage = PublicDirectoryPage<PublicCompanyCard>;

export type { PublicCompanyCard, PublicProfessionalCard };
