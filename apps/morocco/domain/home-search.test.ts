import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { directoryForSearch, matchCatalogOption, resolveHomeSearch } from "./home-search.ts";
import { matchesProductSearch, productSearchTerms, productSearchText } from "./product-search.ts";
import type { PublicDirectoryCatalogs } from "./public-directory.ts";

const option = (slug: string, name: string) => ({ key: slug, slug, name });

const catalogs: PublicDirectoryCatalogs = {
  professions: [option("medecin", "Médecin"), option("infirmier", "Infirmier")],
  specialties: [option("cardiologue", "Cardiologie")],
  services: [option("infirmier-a-domicile", "Infirmier à domicile")],
  companyCategories: [option("materiel-medical", "Matériel médical")],
  equipmentTypes: [option("lit-medicalise", "Lit médicalisé")],
  cities: [option("fes", "Fès"), option("casablanca", "Casablanca")],
  languages: [],
};

describe("homepage search", () => {
  it("matches catalog names without accents, case or hyphens", () => {
    assert.equal(matchCatalogOption("fes", catalogs.cities)?.slug, "fes");
    assert.equal(matchCatalogOption("CASABLANCA ", catalogs.cities)?.slug, "casablanca");
    assert.equal(matchCatalogOption("cardio", catalogs.specialties)?.slug, "cardiologue");
    assert.equal(matchCatalogOption("ca", catalogs.cities), null);
  });

  it("turns a known specialty and city into directory filters", () => {
    const intent = resolveHomeSearch({ q: "Cardiologue", where: "Fès" }, catalogs);
    assert.equal(intent.type, "tous");
    assert.equal(intent.city?.slug, "fes");
    assert.equal(intent.professionals.specialtySlug, "cardiologue");
    assert.equal(intent.professionals.physicalCitySlug, "fes");
    assert.equal(intent.professionals.searchText, undefined);
    assert.equal(intent.companies.searchText, "Cardiologue");
  });

  it("maps equipment for companies and keeps names as text search", () => {
    const intent = resolveHomeSearch({ q: "lit medicalise", type: "entreprises" }, catalogs);
    assert.equal(intent.type, "entreprises");
    assert.equal(intent.companies.equipmentTypeSlug, "lit-medicalise");
    assert.equal(intent.professionals.searchText, "lit medicalise");
  });

  it("flags an unknown city and ignores an unknown type", () => {
    const intent = resolveHomeSearch({ q: "Dr Alami", where: "Atlantis", type: "x" }, catalogs);
    assert.equal(intent.type, "tous");
    assert.equal(intent.unknownCity, true);
    assert.equal(intent.city, null);
    assert.equal(intent.professionals.searchText, "Dr Alami");
    assert.equal(intent.professionals.physicalCitySlug, undefined);
  });

  it("searches products wherever companies are shown, even for an equipment name", () => {
    const products = (q: string, type?: string, where?: string) =>
      resolveHomeSearch({ q, type, where }, catalogs).products;
    assert.deepEqual(products("ResMed"), { searchText: "ResMed" });
    assert.deepEqual(products("lit medicalise", "materiel-services", "Fès"), {
      searchText: "lit medicalise",
      physicalCitySlug: "fes",
    });
    assert.equal(products("ResMed", "professionnels"), null);
    assert.equal(products(" "), null);
    assert.equal(products("x"), null);
  });

  it("leaves the mixed page for a directory unless products or a notice need it", () => {
    const open = (type: "tous" | "professionnels" | "entreprises" | "materiel-services", hasProducts: boolean, unknownCity = false) =>
      directoryForSearch({ type, unknownCity }, hasProducts);
    assert.equal(open("tous", false), null);
    assert.equal(open("professionnels", false), "professionals");
    assert.equal(open("entreprises", false), "companies");
    assert.equal(open("materiel-services", false), "companies");
    assert.equal(open("entreprises", true), null);
    assert.equal(open("materiel-services", false, true), null);
  });
});

describe("product search text", () => {
  const type = { nameFr: "Appareil BiPAP", nameAr: "جهاز تنفس", nameEn: "BiPAP machine" };
  const matches = (text: string, query: string) => matchesProductSearch(text, productSearchTerms(query));

  it("holds the name, brand and type names once each, without accents or punctuation", () => {
    assert.equal(
      productSearchText({ name: "AirSense-10 (Élite)", brand: "ResMed" }, type),
      "airsense 10 elite resmed appareil bipap جهاز تنفس machine",
    );
    assert.equal(productSearchText({ name: "Tire-lait" }, null), "tire lait");
    assert.equal(productSearchText({}, null), "");
  });

  it("requires every word, in any order, and accepts the start of a word", () => {
    const text = productSearchText({ name: "AirCurve 10", brand: "ResMed" }, type);
    for (const query of ["resmed", "AirCurve 10", "BiPAP ResMed", "airc", "جهاز"]) {
      assert.equal(matches(text, query), true, query);
    }
    for (const query of ["BiPAP Philips", "curve", "", "!?"]) assert.equal(matches(text, query), false, query);
    assert.equal(matchesProductSearch(undefined, ["resmed"]), false);
  });
});
