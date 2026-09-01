import { defineCountryConfig } from "@annuaire-sante/config/country";

export const countryConfig = defineCountryConfig({
  countryCode: "CM",
  countryName: "Cameroun",
  currency: "XAF",
  defaultLocale: "fr",
  phonePrefix: "+237",
  siteName: "Guide Santé — Cameroun",
  supportedLocales: ["fr", "en"],
} as const);
