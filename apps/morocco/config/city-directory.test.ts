import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assertCitySlugAlignment,
  cityCompaniesDirectoryHref,
  cityProfessionalsDirectoryHref,
  findCityDirectoryEntry,
  getCityDirectoryIndexability,
  listCityGuides,
  queryCityDirectoryPreview,
  resolveCityDiscoveryHref,
} from "./city-directory.ts";

describe("city directory fixtures", () => {
  it("reuses the existing city slugs without a competing geography set", () => {
    assert.equal(assertCitySlugAlignment(), true);
    assert.ok(findCityDirectoryEntry("casablanca"));
    assert.equal(findCityDirectoryEntry("oujda"), undefined);
    assert.equal(findCityDirectoryEntry("tetouan"), undefined);
  });

  it("keeps city pages as hubs that link to canonical route families", () => {
    assert.equal(
      resolveCityDiscoveryHref("cardiologue", "casablanca"),
      "/professionnels-de-sante/cardiologue/casablanca",
    );
    assert.equal(
      resolveCityDiscoveryHref("infirmier-a-domicile", "casablanca"),
      "/services-a-domicile/infirmier-a-domicile/casablanca",
    );
    assert.equal(
      resolveCityDiscoveryHref("lit-medicalise", "casablanca"),
      "/materiel-medical/lit-medicalise/casablanca",
    );
    assert.equal(
      resolveCityDiscoveryHref("materiel-medical", "casablanca"),
      "/materiel-medical",
    );
  });

  it("indexes only cities with enough real providers", () => {
    const casablanca = queryCityDirectoryPreview("fr", "casablanca");
    assert.ok(casablanca.professionalTotal > 0);
    assert.ok(casablanca.companyTotal > 0);
    assert.deepEqual(
      getCityDirectoryIndexability({
        kind: "city",
        providerTotal: casablanca.providerTotal,
      }),
      { status: "indexable", reason: "quality-signals" },
    );

    assert.deepEqual(
      getCityDirectoryIndexability({ kind: "city", providerTotal: 0 }),
      { status: "noindex", reason: "thin-or-empty" },
    );
    assert.deepEqual(getCityDirectoryIndexability({ kind: "hub", providerTotal: 0 }), {
      status: "indexable",
      reason: "hub",
    });

    const rabat = queryCityDirectoryPreview("fr", "rabat");
    assert.ok(rabat.providerTotal < 3);
    assert.deepEqual(
      getCityDirectoryIndexability({
        kind: "city",
        providerTotal: rabat.providerTotal,
      }),
      { status: "noindex", reason: "thin-or-empty" },
    );
  });

  it("points discovery CTAs at existing directories, not nested city routes", () => {
    assert.equal(
      cityProfessionalsDirectoryHref("casablanca"),
      "/professionnels-de-sante?city=casablanca",
    );
    assert.equal(
      cityCompaniesDirectoryHref("casablanca"),
      "/entreprises?city=casablanca",
    );
    assert.equal(
      listCityGuides("fr")[0]?.href,
      "/guides/comment-choisir-lit-medicalise",
    );
    assert.deepEqual(listCityGuides("en"), []);
  });

  it("does not invent providers for empty cities", () => {
    const tanger = queryCityDirectoryPreview("fr", "tanger");
    assert.equal(tanger.providerTotal, 0);
    assert.deepEqual(tanger.professionals, []);
    assert.deepEqual(tanger.companies, []);
  });
});
