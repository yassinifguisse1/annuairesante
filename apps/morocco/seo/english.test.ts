import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { localePath } from "@annuaire-sante/seo/locale-path";

import {
  getPublishedArticleBySlug,
  listArticleLocales,
  listPublishedArticles,
  queryPublishedGuides,
} from "../config/editorial.ts";
import { CITY_DIRECTORY, listCityGuides } from "../config/city-directory.ts";
import { localizeSpecialty } from "../config/professional-directory.ts";
import { PROFESSIONAL_SPECIALTIES } from "../config/professional-directory.ts";
import { publishedLocales } from "../i18n/locales.ts";
import { buildHreflang, defaultLocalePath } from "./hreflang.ts";

const enSeo = (
  JSON.parse(
    readFileSync(new URL("../messages/en.json", import.meta.url), "utf8"),
  ) as { seo: { home: { title: string; description: string } } }
).seo;
const frSeo = (
  JSON.parse(
    readFileSync(new URL("../messages/fr.json", import.meta.url), "utf8"),
  ) as { seo: { home: { title: string } } }
).seo;

describe("English SEO and editorial availability", () => {
  it("exposes English metadata and self-canonicals", () => {
    const specialty = localizeSpecialty(PROFESSIONAL_SPECIALTIES[0]!, "en");

    assert.match(enSeo.home.title, /Healthcare|Health|Morocco|Annuaire/i);
    assert.notEqual(enSeo.home.title, frSeo.home.title);
    assert.equal(enSeo.home.description.length > 20, true);
    assert.equal(localePath("en"), "/en");
    assert.equal(localePath("fr"), "/fr");
    assert.equal(localePath("ar"), "/ar");
    assert.equal(
      localePath("en", `/professionnels-de-sante/${specialty.slug}`),
      "/en/professionnels-de-sante/cardiologue",
    );
    assert.equal(
      localePath("fr", "/villes/casablanca"),
      "/fr/villes/casablanca",
    );
    assert.equal(
      localePath("ar", "/villes/casablanca"),
      "/ar/villes/casablanca",
    );
  });

  it("emits fr/ar/en hreflang for directory pages and x-default French", () => {
    assert.deepEqual(buildHreflang("/en/villes/casablanca"), [
      { locale: "fr-MA", path: "/fr/villes/casablanca" },
      { locale: "ar-MA", path: "/ar/villes/casablanca" },
      { locale: "en-MA", path: "/en/villes/casablanca" },
    ]);
    assert.equal(
      defaultLocalePath("/en/villes/casablanca"),
      "/fr/villes/casablanca",
    );
  });

  it("does not advertise English article URLs until approved copy exists", () => {
    assert.equal(
      getPublishedArticleBySlug("comment-choisir-lit-medicalise", "en"),
      undefined,
    );
    assert.deepEqual(listArticleLocales("comment-choisir-lit-medicalise"), [
      "fr",
      "ar",
    ]);
    assert.equal(listPublishedArticles("en").length, 0);
    assert.equal(queryPublishedGuides({ locale: "en", limit: 6 }).total, 0);
    assert.deepEqual(listCityGuides("en"), []);
    assert.deepEqual(
      buildHreflang("/fr/guides/comment-choisir-lit-medicalise", ["fr", "ar"]),
      [
        { locale: "fr-MA", path: "/fr/guides/comment-choisir-lit-medicalise" },
        { locale: "ar-MA", path: "/ar/guides/comment-choisir-lit-medicalise" },
      ],
    );
  });

  it("indexes English directory pages without advertising untranslated articles", () => {
    const sitemapSource = readFileSync(
      new URL("./sitemap-entries.ts", import.meta.url),
      "utf8",
    );

    assert.match(sitemapSource, /moroccoPublishedLocales/);
    assert.match(sitemapSource, /listPublishedArticles\(locale\)/);
    assert.deepEqual([...publishedLocales], ["fr", "ar", "en"]);
    assert.equal(
      CITY_DIRECTORY.some((city) => city.slug === "casablanca" && city.active),
      true,
    );
    assert.equal(listPublishedArticles("en").length, 0);
    assert.equal(listPublishedArticles("fr").length > 0, true);
    assert.equal(listPublishedArticles("ar").length > 0, true);
    const footerSource = readFileSync(
      new URL("../config/footer.ts", import.meta.url),
      "utf8",
    );
    assert.match(footerSource, /en: "Tangier"/);
    assert.match(footerSource, /en: "Fez"/);
    assert.match(footerSource, /fr: "Tanger"/);
  });
});
