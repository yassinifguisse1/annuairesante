import type { AppLocale } from "@/i18n/locales";

export function catalogLabel(
  record: { nameFr: string; nameAr: string; nameEn?: string },
  locale: AppLocale,
) {
  if (locale === "ar") return record.nameAr;
  if (locale === "en") return record.nameEn ?? record.nameFr;
  return record.nameFr;
}
