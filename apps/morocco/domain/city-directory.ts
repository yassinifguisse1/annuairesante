import type { IndexabilityStatus } from "@annuaire-sante/seo/contracts";

import type { CompanyDirectoryItem } from "./company-directory.ts";
import type { ProfessionalDirectoryItem } from "./professional-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";

export type LocalizedCityLabel = Record<AppLocale, string>;

export type CityContextKey = "professionalsAndCompanies" | "nearbyHealth";

export type CityDiscoveryIntentKind =
  | "specialty"
  | "home-care"
  | "equipment"
  | "equipment-hub";

export type CityDiscoveryIntent = {
  id: string;
  kind: CityDiscoveryIntentKind;
  slug?: string;
};

export type CityDirectoryDefinition = {
  id: string;
  slug: string;
  name: LocalizedCityLabel;
  region: LocalizedCityLabel;
  image: {
    src: string;
    alt: LocalizedCityLabel;
  };
  shortDescription: LocalizedCityLabel;
  intro: LocalizedCityLabel;
  eyebrow: LocalizedCityLabel;
  h1: LocalizedCityLabel;
  seoTitle: LocalizedCityLabel;
  seoDescription: LocalizedCityLabel;
  contextKey: CityContextKey;
  featured: boolean;
  listedOnHub: boolean;
  active: boolean;
};

export type CityDirectoryIndexability = {
  status: IndexabilityStatus;
  reason: "hub" | "quality-signals" | "thin-or-empty";
};

export type CityDirectoryPreview = {
  professionals: readonly ProfessionalDirectoryItem[];
  professionalTotal: number;
  companies: readonly CompanyDirectoryItem[];
  companyTotal: number;
  providerTotal: number;
};
