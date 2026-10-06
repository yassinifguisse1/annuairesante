/**
 * Static UI copy lives in next-intl message files.
 *
 * Future Convex Country Data should keep localized fields on each record,
 * not in `messages/*.json`. Example shape (not implemented here):
 *
 * translations: {
 *   fr: { name, description, seoTitle, seoDescription },
 *   ar: { name, description, seoTitle, seoDescription },
 * }
 *
 * That model applies to categories, specialties, services, products,
 * cities, companies, professionals, guides, and authors.
 */
export type FutureLocalizedFields = {
  name: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
};

export type FutureEntityTranslations = Record<
  "fr" | "ar",
  FutureLocalizedFields
>;
