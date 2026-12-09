/**
 * Static UI copy lives in next-intl message files for fr, ar, and en.
 *
 * Future Convex Country Data must be designed for French, Arabic, and English
 * from day one. Prefer per-record localized fields such as:
 *
 * translations: {
 *   fr: { name, description, seoTitle, seoDescription },
 *   ar: { name, description, seoTitle, seoDescription },
 *   en: { name, description, seoTitle, seoDescription },
 * }
 *
 * Catalogues may instead use `nameFr` / `nameAr` / `nameEn` on one record.
 * Locales never create duplicate business records. Public slugs stay stable
 * across locales under the current routing policy.
 *
 * That model applies to categories, specialties, services, products,
 * cities, companies, professionals, guides, and authors. Do not start
 * Professionals until Step 4.
 */
export type FutureLocalizedFields = {
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
};

export type FutureEntityTranslations = Record<
  "fr" | "ar" | "en",
  FutureLocalizedFields
>;
