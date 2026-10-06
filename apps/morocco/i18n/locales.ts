import {
  getTextDirection,
  type TextDirection,
} from "@annuaire-sante/i18n/direction";

export const supportedLocales = ["fr", "ar", "en"] as const;
export const defaultLocale = "fr" as const;
export const publishedLocales = supportedLocales;

export type AppLocale = (typeof supportedLocales)[number];

export const localeLabels = {
  fr: "FR",
  ar: "العربية",
  en: "EN",
} as const satisfies Record<AppLocale, string>;

export const localeNativeNames = {
  fr: "Français",
  ar: "العربية",
  en: "English",
} as const satisfies Record<AppLocale, string>;

export const localeBcp47 = {
  fr: "fr-MA",
  ar: "ar-MA",
  en: "en-MA",
} as const satisfies Record<AppLocale, string>;

export const localeOpenGraph = {
  fr: "fr_MA",
  ar: "ar_MA",
  en: "en_MA",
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

export function buildLocaleSwitchHref(
  pathname: string,
  searchParams: { toString(): string },
): string {
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}
