import { v } from "convex/values";

export const appLocaleValidator = v.union(
  v.literal("fr"),
  v.literal("ar"),
  v.literal("en"),
);

export type AppLocale = "fr" | "ar" | "en";

export type LocalizedNameRecord = {
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};

/**
 * English deliberately has no implicit French fallback. Callers can surface
 * the null value or record the translation gap instead of serving mixed copy.
 */
export function getLocalizedName(
  record: LocalizedNameRecord,
  locale: AppLocale,
): string | null {
  if (locale === "fr") return record.nameFr;
  if (locale === "ar") return record.nameAr;
  return record.nameEn?.trim() || null;
}
