import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { publishedLocales, toBcp47Locale } from "../i18n/locales.ts";

function swapLocalePrefix(path: `/${string}`, locale: string): `/${string}` {
  const segments = path.split("/");
  segments[1] = locale;
  return segments.join("/") as `/${string}`;
}

describe("hreflang helpers", () => {
  it("emits Morocco regional tags for all published locales", () => {
    const alternates = publishedLocales.map((locale) => ({
      locale: toBcp47Locale(locale),
      path: swapLocalePrefix("/fr/professionnels-de-sante", locale),
    }));

    assert.deepEqual(alternates, [
      { locale: "fr-MA", path: "/fr/professionnels-de-sante" },
      { locale: "ar-MA", path: "/ar/professionnels-de-sante" },
      { locale: "en-MA", path: "/en/professionnels-de-sante" },
    ]);
  });
});
