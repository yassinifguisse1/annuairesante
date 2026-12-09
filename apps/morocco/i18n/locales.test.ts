import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  buildLocaleSwitchHref,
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
    assert.deepEqual([...supportedLocales], ["fr", "ar", "en"]);
    assert.deepEqual([...publishedLocales], ["fr", "ar", "en"]);
  });

  it("accepts only the Morocco locale codes", () => {
    assert.equal(isSupportedLocale("fr"), true);
    assert.equal(isSupportedLocale("ar"), true);
    assert.equal(isSupportedLocale("en"), true);
    assert.equal(isPublishedLocale("ar"), true);
    assert.equal(isPublishedLocale("en"), true);
    assert.equal(isSupportedLocale("de"), false);
  });

  it("maps locales to Morocco BCP 47 and Open Graph tags", () => {
    assert.equal(toBcp47Locale("fr"), "fr-MA");
    assert.equal(toBcp47Locale("ar"), "ar-MA");
    assert.equal(toBcp47Locale("en"), "en-MA");
    assert.equal(toOpenGraphLocale("fr"), "fr_MA");
    assert.equal(toOpenGraphLocale("ar"), "ar_MA");
    assert.equal(toOpenGraphLocale("en"), "en_MA");
  });

  it("uses deliberate directions for all supported locales", async () => {
    const { getLocaleDirection } = await import("./locales.ts");
    assert.equal(getLocaleDirection("fr"), "ltr");
    assert.equal(getLocaleDirection("ar"), "rtl");
    assert.equal(getLocaleDirection("en"), "ltr");
  });

  it("keeps next-intl routing aligned with the canonical locale contract", () => {
    const routingSource = readFileSync(new URL("./routing.ts", import.meta.url), "utf8");

    assert.match(routingSource, /locales: supportedLocales/);
    assert.match(routingSource, /defaultLocale/);
    assert.match(routingSource, /localePrefix: "always"/);
    assert.match(routingSource, /localeDetection: false/);
    assert.deepEqual([...supportedLocales], ["fr", "ar", "en"]);
  });

  it("preserves the current path and query when switching language", () => {
    assert.equal(
      buildLocaleSwitchHref("/villes/casablanca", new URLSearchParams()),
      "/villes/casablanca",
    );
    assert.equal(
      buildLocaleSwitchHref(
        "/villes/casablanca",
        new URLSearchParams("q=cardio&sort=name"),
      ),
      "/villes/casablanca?q=cardio&sort=name",
    );
  });
});
