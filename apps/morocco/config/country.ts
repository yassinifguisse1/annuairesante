import { defineCountryConfig } from "@annuaire-sante/config/country";

export const countryConfig = defineCountryConfig({
  countryCode: "MA",
  countryName: "Maroc",
  currency: "MAD",
  defaultLocale: "fr",
  phonePrefix: "+212",
  publishedLocales: ["fr", "ar"],
  siteName: "Annuaire Santé — Maroc",
  supportedLocales: ["fr", "ar"],
} as const);
