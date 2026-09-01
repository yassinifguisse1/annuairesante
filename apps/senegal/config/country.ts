import { defineCountryConfig } from "@annuaire-sante/config/country";

export const countryConfig = defineCountryConfig({
  countryCode: "SN",
  countryName: "Sénégal",
  currency: "XOF",
  defaultLocale: "fr",
  phonePrefix: "+221",
  siteName: "Guide Santé — Sénégal",
  supportedLocales: ["fr"],
} as const);
