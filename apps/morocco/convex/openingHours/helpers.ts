import { ConvexError } from "convex/values";

import {
  normalizeOpeningHours,
  validateOpeningHours,
  type OpeningHours,
} from "../../lib/opening-hours.ts";
import type { AppLocale } from "../localization";
import type { PublicOpeningHours, StoredOpeningHours } from "./validators";

/**
 * Validates and normalizes editor or import input, throwing
 * `OPENING_HOURS_INVALID` with the first issue (day and rule) so the editor
 * can point at the offending day.
 */
export function prepareOpeningHours(input: OpeningHours, now: number): StoredOpeningHours {
  const issues = validateOpeningHours(input);
  const first = issues[0];
  if (first !== undefined) {
    throw new ConvexError({
      code: "OPENING_HOURS_INVALID",
      message: `Invalid opening hours (${first.code}${first.day ? ` on ${first.day}` : ""}).`,
      issue: first.code,
      day: first.day ?? null,
    });
  }
  return { ...normalizeOpeningHours(input), updatedAt: now };
}

/** The schedule with the note in the requested language (falling back to French). */
export function presentOpeningHours(
  stored: StoredOpeningHours | undefined,
  language: AppLocale,
): PublicOpeningHours | null {
  if (stored === undefined) return null;
  const note =
    (language === "ar" ? stored.noteAr : language === "en" ? stored.noteEn : stored.noteFr) ??
    stored.noteFr ??
    null;
  return { weekly: stored.weekly, note };
}
