import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCanonicalUrl, stripSearchParams } from "./canonical.ts";
import { localePath, parseLocalePrefix } from "./locale-path.ts";

describe("canonical helpers", () => {
  it("strips filters from the canonical path", () => {
    assert.equal(
      stripSearchParams(
        "/fr/professionnels-de-sante/cardiologue/casablanca?verified=true",
      ),
      "/fr/professionnels-de-sante/cardiologue/casablanca",
    );
    assert.equal(
      buildCanonicalUrl({
        origin: "https://example.ma/",
        path: "/fr/recherche?q=cardiologue&ville=casablanca",
      }),
      "https://example.ma/fr/recherche",
    );
  });
});

describe("localePath", () => {
  it("prefixes country-neutral paths", () => {
    assert.equal(localePath("fr"), "/fr");
    assert.equal(localePath("fr", "/"), "/fr");
    assert.equal(
      localePath("fr", "/professionnel/dr-salma-bennani"),
      "/fr/professionnel/dr-salma-bennani",
    );
    assert.deepEqual(parseLocalePrefix("/fr/villes/casablanca", ["fr", "ar"]), {
      locale: "fr",
      rest: "/villes/casablanca",
    });
    assert.equal(
      localePath("fr", "/professionnels-de-sante/cardiologue/casablanca"),
      "/fr/professionnels-de-sante/cardiologue/casablanca",
    );
    assert.equal(
      localePath("fr", "/materiel-medical/lit-medicalise/casablanca"),
      "/fr/materiel-medical/lit-medicalise/casablanca",
    );
    assert.equal(
      localePath("fr", "/services-a-domicile/infirmier-a-domicile/casablanca"),
      "/fr/services-a-domicile/infirmier-a-domicile/casablanca",
    );
  });
});
