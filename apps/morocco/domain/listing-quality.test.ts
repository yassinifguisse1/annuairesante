import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  DEFAULT_STALE_DAYS,
  evaluateListingQuality,
  hasAnyText,
  listingQualityViews,
  resolveListingQualityKind,
  resolveListingQualityView,
  resolveStaleDays,
  staleCutoff,
  type ListingQualityFacts,
} from "./listing-quality.ts";

const complete: ListingQualityFacts = {
  profileStatus: "published",
  hasPrimaryTaxonomy: true,
  hasLocation: true,
  hasContact: true,
  hasDescription: true,
  hasDuplicate: false,
  hasProfileImage: true,
  hasOpeningHours: true,
};

describe("evaluateListingQuality", () => {
  it("finds nothing on a complete listing", () => {
    assert.deepEqual(evaluateListingQuality(complete), []);
  });

  it("reports each missing fact and flags published listings missing required fields", () => {
    assert.deepEqual(
      evaluateListingQuality({ ...complete, hasPrimaryTaxonomy: false, hasContact: false, hasDuplicate: true }),
      ["missing_primary_taxonomy", "no_contact", "possible_duplicate", "published_incomplete"],
    );
    assert.deepEqual(evaluateListingQuality({ ...complete, hasLocation: false }), ["missing_location", "published_incomplete"]);
  });

  it("does not require a description to publish and skips drafts for the published rule", () => {
    assert.deepEqual(evaluateListingQuality({ ...complete, hasDescription: false }), ["missing_description"]);
    assert.deepEqual(evaluateListingQuality({ ...complete, hasProfileImage: false }), ["missing_profile_image"]);
    assert.deepEqual(evaluateListingQuality({ ...complete, hasOpeningHours: false }), ["missing_opening_hours"]);
    assert.deepEqual(evaluateListingQuality({ ...complete, profileStatus: "draft", hasContact: false }), ["no_contact"]);
  });

  it("ignores archived listings", () => {
    assert.deepEqual(evaluateListingQuality({ ...complete, profileStatus: "archived", hasContact: false }), []);
  });
});

describe("listing quality filters", () => {
  it("resolves views, kinds and stale days from URL parameters", () => {
    assert.equal(resolveListingQualityView("stale"), "stale");
    assert.equal(resolveListingQualityView("nope"), "published_incomplete");
    assert.equal(resolveListingQualityKind("company", { professional: true, company: true }), "company");
    assert.equal(resolveListingQualityKind("company", { professional: true, company: false }), "professional");
    assert.equal(resolveListingQualityKind(undefined, { professional: false, company: true }), "company");
    assert.equal(resolveStaleDays("90"), 90);
    assert.equal(resolveStaleDays("7"), DEFAULT_STALE_DAYS);
    assert.equal(staleCutoff(10 * 86_400_000, 3), 7 * 86_400_000);
  });

  it("treats blank localized text as missing", () => {
    assert.equal(hasAnyText(undefined, "  "), false);
    assert.equal(hasAnyText(undefined, "Bio"), true);
  });

  it("names every view in every locale", () => {
    for (const locale of ["fr", "ar", "en"]) {
      const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8")) as {
        adminQuality: { views: Record<string, string> };
      };
      for (const view of listingQualityViews) assert.ok(messages.adminQuality.views[view], `${locale} ${view}`);
    }
  });
});
