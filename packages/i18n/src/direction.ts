import type { LocaleCode } from "@annuaire-sante/domain/country";

const RIGHT_TO_LEFT_LANGUAGES = new Set(["ar", "fa", "he", "ur"]);

export type TextDirection = "ltr" | "rtl";

export function getTextDirection(locale: LocaleCode): TextDirection {
  const language = locale.toLowerCase().split("-")[0];

  return language && RIGHT_TO_LEFT_LANGUAGES.has(language) ? "rtl" : "ltr";
}
