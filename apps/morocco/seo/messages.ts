import { defaultLocale, isSupportedLocale } from "@/i18n/locales";
import arMessages from "@/messages/ar.json";
import enMessages from "@/messages/en.json";
import frMessages from "@/messages/fr.json";

const catalog = {
  fr: frMessages,
  ar: arMessages,
  en: enMessages,
} as const;

export function getStaticMessages(locale: string) {
  return isSupportedLocale(locale) ? catalog[locale] : catalog[defaultLocale];
}

export function getSeoCopy(locale: string) {
  return getStaticMessages(locale).seo;
}

export function interpolate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}
