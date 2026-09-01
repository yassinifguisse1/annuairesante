import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isValidSlug,
  normalizeSlug,
  resolveStableSlug,
} from "./slug.ts";

describe("normalizeSlug", () => {
  it("normalizes French directory names", () => {
    assert.equal(normalizeSlug("Lit médicalisé"), "lit-medicalise");
    assert.equal(normalizeSlug("Concentrateur d’oxygène"), "concentrateur-oxygene");
    assert.equal(normalizeSlug("Aide aux personnes âgées"), "aide-personnes-agees");
    assert.equal(
      normalizeSlug("Kinésithérapie à domicile"),
      "kinesitherapie-a-domicile",
    );
    assert.equal(normalizeSlug("Dr. Salma Bennani"), "dr-salma-bennani");
  });

  it("rejects unstable characters", () => {
    assert.equal(normalizeSlug("  Cardio_logue  "), "cardio-logue");
    assert.ok(!normalizeSlug("Cardio_logue").includes("_"));
    assert.ok(!isValidSlug("Cardio_logue"));
    assert.ok(isValidSlug("cardiologue"));
  });
});

describe("resolveStableSlug", () => {
  it("keeps a published slug when the display name changes", () => {
    assert.equal(
      resolveStableSlug({
        publishedSlug: "dr-salma-bennani",
        nextName: "Dr Salma Bennani-Alaoui",
      }),
      "dr-salma-bennani",
    );
  });

  it("allows an intentional slug change", () => {
    assert.equal(
      resolveStableSlug({
        publishedSlug: "atlas-medical",
        nextName: "Atlas Médical Casablanca",
        allowChange: true,
      }),
      "atlas-medical-casablanca",
    );
  });
});
