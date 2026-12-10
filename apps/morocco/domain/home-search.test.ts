import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { matchCatalogOption, resolveHomeSearch } from "./home-search.ts";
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
});
