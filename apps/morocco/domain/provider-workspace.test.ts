import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { suggestProviderSlug } from "./provider-slug.ts";
import {
  companyCompleteness,
  completenessPercent,
  hasLocalizedIntro,
  professionalCompleteness,
} from "./provider-completeness.ts";

describe("provider slug suggestions", () => {
  it("produces human-readable slugs", () => {
    assert.equal(suggestProviderSlug("Atlas Médical"), "atlas-medical");
    assert.equal(suggestProviderSlug("Dr Ahmed Benali"), "ahmed-benali");
  });
});

describe("hasLocalizedIntro", () => {
  it("returns false when all localized intro fields are missing or whitespace", () => {
    assert.equal(hasLocalizedIntro({}), false);
    assert.equal(
      hasLocalizedIntro({
        headlineFr: "   ",
        headlineAr: "\n\t",
        headlineEn: "",
        bioFr: "  ",
        bioAr: "",
        bioEn: "   ",
      }),
      false,
    );
  });

  it("returns true when any locale headline or bio has visible text", () => {
    assert.equal(hasLocalizedIntro({ headlineFr: "Médecin généraliste" }), true);
    assert.equal(hasLocalizedIntro({ headlineAr: "طبيب عام" }), true);
    assert.equal(hasLocalizedIntro({ headlineEn: "General practitioner" }), true);
    assert.equal(hasLocalizedIntro({ bioFr: "Expérience clinique." }), true);
    assert.equal(hasLocalizedIntro({ bioAr: "خبرة سريرية." }), true);
    assert.equal(hasLocalizedIntro({ bioEn: "Clinical experience." }), true);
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
    assert.deepEqual(
      items.map((item) => item.id),
      ["profile", "profession", "specialty", "services", "contact", "place"],
    );

    const company = companyCompleteness({
      hasProfile: true,
      hasCategory: true,
      hasOffer: false,
      hasContact: false,
      hasPlace: false,
    });
    assert.equal(completenessPercent(company), 40);
  });

  it("omits specialty when includeSpecialty is false so professions without specialties can reach 100%", () => {
    const items = professionalCompleteness({
      hasProfile: true,
      hasProfession: true,
      hasSpecialty: false,
      hasService: true,
      hasContact: true,
      hasPlace: true,
      includeSpecialty: false,
    });
    assert.deepEqual(
      items.map((item) => item.id),
      ["profile", "profession", "services", "contact", "place"],
    );
    assert.equal(completenessPercent(items), 100);
  });

  it("includes practical item when hasPracticalInfo is provided", () => {
    const incomplete = professionalCompleteness({
      hasProfile: true,
      hasProfession: true,
      hasSpecialty: true,
      hasService: true,
      hasContact: true,
      hasPlace: true,
      hasPracticalInfo: false,
    });
    assert.deepEqual(
      incomplete.map((item) => item.id),
      [
        "profile",
        "profession",
        "specialty",
        "services",
        "contact",
        "place",
        "practical",
      ],
    );
    assert.equal(incomplete.at(-1)?.done, false);
    assert.equal(completenessPercent(incomplete), 86);

    const completeNoSpecialty = professionalCompleteness({
      hasProfile: true,
      hasProfession: true,
      hasSpecialty: false,
      hasService: true,
      hasContact: true,
      hasPlace: true,
      includeSpecialty: false,
      hasPracticalInfo: true,
    });
    assert.deepEqual(
      completeNoSpecialty.map((item) => item.id),
      ["profile", "profession", "services", "contact", "place", "practical"],
    );
    assert.equal(completenessPercent(completeNoSpecialty), 100);
  });

  it("returns 0% for an empty checklist", () => {
    assert.equal(completenessPercent([]), 0);
  });
});
