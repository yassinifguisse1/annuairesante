import { normalizeSlug } from "@annuaire-sante/seo/slug";

import {
  stripArabicHonorific,
  transliterateArabic,
} from "./arabic-transliteration.ts";

const HONORIFIC_PREFIX =
  /^(?:dr|docteur|prof(?:esseur)?|pr|mr|mrs|ms|mme|mlle|m)\.?\s+/i;

/** Public Slug suggested from a display name, in Latin or Arabic script. */
export function suggestProviderSlug(displayName: string): string {
  const latin = transliterateArabic(stripArabicHonorific(displayName.trim()));
  return normalizeSlug(latin.trim().replace(HONORIFIC_PREFIX, ""));
}

/**
 * Normalizes a hand-typed slug while the user is typing: lowercase, accents
 * and Arabic letters converted, every other character run becomes one hyphen.
 * A single trailing hyphen is kept so the user can keep typing the next word.
 */
export function normalizeSlugInput(value: string): string {
  return transliterateArabic(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 96);
}

/** Final form of a hand-typed slug, ready to send to the server. */
export function finalizeSlugInput(value: string): string {
  return normalizeSlugInput(value).replace(/-+$/, "");
}
