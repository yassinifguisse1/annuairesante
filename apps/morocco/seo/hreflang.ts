import type { AlternateLocale } from "@annuaire-sante/seo/contracts";

import {
  defaultLocale,
  publishedLocales,
  toBcp47Locale,
  toOpenGraphLocale,
} from "../i18n/locales.ts";

export function swapLocalePrefix(
  path: `/${string}`,
  locale: string,
): `/${string}` {
  const segments = path.split("/");
  segments[1] = locale;
  return segments.join("/") as `/${string}`;
}

export function localeFromPath(path: string): string {
  const [, maybeLocale] = path.split("/");
  return maybeLocale ?? defaultLocale;
}

export function buildHreflang(
  path: `/${string}`,
  locales: readonly string[] = publishedLocales,
): readonly AlternateLocale[] {
  return locales.map((locale) => ({
    locale: toBcp47Locale(locale),
    path: swapLocalePrefix(path, locale),
  }));
}

export function defaultLocalePath(path: `/${string}`): `/${string}` {
  return swapLocalePrefix(path, defaultLocale);
}

export { toBcp47Locale, toOpenGraphLocale };
