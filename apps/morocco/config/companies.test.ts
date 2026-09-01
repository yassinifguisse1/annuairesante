import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pathnames } from "../routing/pathnames.ts";

describe("company profile routes", () => {
  it("uses the centralized companies hub route", () => {
    assert.equal(pathnames.companiesHub, "/entreprises");
  });

  it("uses a stable locale-free canonical path without city or category", () => {
    assert.equal(
      pathnames.company("atlas-medical"),
      "/entreprise/atlas-medical",
    );
    assert.equal(pathnames.company("oxycare-maroc").includes("rabat"), false);
    assert.equal(
      pathnames.company("atlas-medical").includes("casablanca"),
      false,
    );
    assert.equal(
      pathnames.company("atlas-medical").includes("materiel-medical"),
      false,
    );
  });
});
