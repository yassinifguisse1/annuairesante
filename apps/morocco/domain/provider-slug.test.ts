import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isValidSlug } from "@annuaire-sante/seo/slug";

import {
  containsArabicScript,
  transliterateArabic,
} from "./arabic-transliteration.ts";
import {
  finalizeSlugInput,
  normalizeSlugInput,
  suggestProviderSlug,
} from "./provider-slug.ts";

describe("Arabic transliteration", () => {
  it("leaves Latin text untouched", () => {
    assert.equal(transliterateArabic("Atlas Médical"), "Atlas Médical");
    assert.equal(containsArabicScript("Atlas"), false);
  });

  it("converts Arabic letters, digits and the definite article", () => {
    assert.equal(containsArabicScript("عيادة النور"), true);
    assert.equal(transliterateArabic("عيادة النور"), "aiada el-nour");
    assert.equal(transliterateArabic("شفاء ٢٤"), "chfa 24");
    assert.equal(transliterateArabic("مُحَمَّد"), "mouhamad");
  });
});

describe("provider slug suggestions", () => {
  it("produces human-readable Latin slugs", () => {
    assert.equal(suggestProviderSlug("Atlas Médical"), "atlas-medical");
    assert.equal(suggestProviderSlug("Dr Ahmed Benali"), "ahmed-benali");
  });

  it("never produces an empty slug for an Arabic-only name", () => {
    for (const name of ["أحمد بنعلي", "الدكتور أحمد بنعلي", "مصحة الشفاء", "د. سلمى"]) {
      const slug = suggestProviderSlug(name);
      assert.ok(slug.length > 0, name);
      assert.ok(isValidSlug(slug), `${name} → ${slug}`);
    }
    assert.equal(suggestProviderSlug("الدكتور أحمد بنعلي"), "ahmd-bnali");
    assert.equal(suggestProviderSlug("مصحة الشفاء"), "msha-el-chfa");
  });
});

describe("hand-typed slug normalization", () => {
  it("lowercases and hyphenates while typing", () => {
    assert.equal(normalizeSlugInput("Dr-Ahmed"), "dr-ahmed");
    assert.equal(normalizeSlugInput("Dr Ahmed  Benali"), "dr-ahmed-benali");
    assert.equal(normalizeSlugInput("Clinique_Élise"), "clinique-elise");
    assert.equal(normalizeSlugInput("--atlas"), "atlas");
    assert.equal(normalizeSlugInput("atlas "), "atlas-");
  });

  it("finalizes to a valid slug", () => {
    assert.equal(finalizeSlugInput("Dr-Ahmed-"), "dr-ahmed");
    assert.equal(finalizeSlugInput("  Atlas   Médical!! "), "atlas-medical");
    assert.equal(finalizeSlugInput("أحمد"), "ahmd");
    assert.equal(finalizeSlugInput("!!!"), "");
    assert.ok(isValidSlug(finalizeSlugInput("Centre (Rabat) #2")));
  });
});
