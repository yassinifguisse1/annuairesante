import { defineCountryConfig } from "@annuaire-sante/config/country";

export const countryConfig = defineCountryConfig({
  countryCode: "CI",
  countryName: "Côte d’Ivoire",
  currency: "XOF",
  defaultLocale: "fr",
  phonePrefix: "+225",
  siteName: "Guide Santé — Côte d’Ivoire",
  supportedLocales: ["fr"],
} as const);
