import {
  getTextDirection,
  type TextDirection,
} from "@annuaire-sante/i18n/direction";

export const supportedLocales = ["fr", "ar"] as const;
export const defaultLocale = "fr" as const;
export const publishedLocales = ["fr", "ar"] as const;

export type AppLocale = (typeof supportedLocales)[number];

export const localeLabels = {
  fr: "FR",
  ar: "العربية",
} as const satisfies Record<AppLocale, string>;

export const localeNativeNames = {
  fr: "Français",
  ar: "العربية",
} as const satisfies Record<AppLocale, string>;

export const localeBcp47 = {
  fr: "fr-MA",
  ar: "ar-MA",
} as const satisfies Record<AppLocale, string>;

export const localeOpenGraph = {
  fr: "fr_MA",
  ar: "ar_MA",
} as const satisfies Record<AppLocale, string>;

export function isSupportedLocale(value: string): value is AppLocale {
  return supportedLocales.includes(value as AppLocale);
}

export function isPublishedLocale(value: string): value is AppLocale {
  return publishedLocales.includes(value as AppLocale);
}

export function getLocaleDirection(locale: string): TextDirection {
  return getTextDirection(locale);
}

export function toBcp47Locale(locale: string): string {
  return isSupportedLocale(locale)
    ? localeBcp47[locale]
    : localeBcp47[defaultLocale];
}

export function toOpenGraphLocale(locale: string): string {
  return isSupportedLocale(locale)
    ? localeOpenGraph[locale]
    : localeOpenGraph[defaultLocale];
}

export function toIntlLocale(locale: string): string {
  return toBcp47Locale(locale);
}
