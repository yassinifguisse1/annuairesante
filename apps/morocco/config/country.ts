import { defineCountryConfig } from "@annuaire-sante/config/country";

import {
  defaultLocale,
  publishedLocales,
  supportedLocales,
} from "../i18n/locales";

export const countryConfig = defineCountryConfig({
  countryCode: "MA",
  countryName: "Maroc",
  currency: "MAD",
  defaultLocale,
  phonePrefix: "+212",
  publishedLocales,
  siteName: "Annuaire Santé — Maroc",
  supportedLocales,
  timeZone: "Africa/Casablanca",
} as const);
