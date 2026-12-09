import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { suggestProviderSlug } from "./provider-slug.ts";
import {
  companyCompleteness,
  completenessPercent,
  professionalCompleteness,
} from "./provider-completeness.ts";

describe("provider slug suggestions", () => {
  it("produces human-readable slugs", () => {
    assert.equal(suggestProviderSlug("Atlas Médical"), "atlas-medical");
    assert.equal(suggestProviderSlug("Dr Ahmed Benali"), "ahmed-benali");
  });
});

describe("provider completeness", () => {
  it("derives an informational percentage", () => {
    const items = professionalCompleteness({
      hasProfile: true,
      hasProfession: true,
      hasSpecialty: false,
      hasService: false,
      hasContact: false,
      hasPlace: false,
    });
    assert.equal(completenessPercent(items), 33);

    const company = companyCompleteness({
      hasProfile: true,
      hasCategory: true,
      hasOffer: false,
      hasContact: false,
      hasPlace: false,
    });
    assert.equal(completenessPercent(company), 40);
  });
});
