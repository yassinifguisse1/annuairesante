import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  defaultLocale,
  isPublishedLocale,
  isSupportedLocale,
  publishedLocales,
  supportedLocales,
  toBcp47Locale,
  toOpenGraphLocale,
} from "./locales.ts";

describe("locale contract", () => {
  it("treats French as the default published locale", () => {
    assert.equal(defaultLocale, "fr");
    assert.deepEqual([...supportedLocales], ["fr", "ar"]);
    assert.deepEqual([...publishedLocales], ["fr", "ar"]);
  });

  it("accepts only the Morocco locale codes", () => {
    assert.equal(isSupportedLocale("fr"), true);
    assert.equal(isSupportedLocale("ar"), true);
    assert.equal(isSupportedLocale("en"), false);
    assert.equal(isPublishedLocale("ar"), true);
  });

  it("maps locales to Morocco BCP 47 and Open Graph tags", () => {
    assert.equal(toBcp47Locale("fr"), "fr-MA");
    assert.equal(toBcp47Locale("ar"), "ar-MA");
    assert.equal(toOpenGraphLocale("fr"), "fr_MA");
    assert.equal(toOpenGraphLocale("ar"), "ar_MA");
  });
});
