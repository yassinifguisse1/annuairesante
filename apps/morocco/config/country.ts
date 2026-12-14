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
  /**
   * Lead retention (S21): a Lead, with its notes, follow-ups and history, is
   * deleted this many months after its last activity. Shown on the privacy
   * notice; see docs/data-deletion-runbook.md.
   */
  leadRetentionMonths: 24,
  /** Digits after the prefix in a Moroccan number (06 12 34 56 78 → +212 612345678). */
  phoneNationalNumberLength: 9,
  phonePrefix: "+212",
  publishedLocales,
  siteName: "Annuaire Santé — Maroc",
  supportedLocales,
  timeZone: "Africa/Casablanca",
} as const);
