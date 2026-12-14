import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { pathnames, shouldOmitPublicAlternateLinks } from "../routing/pathnames.ts";
import {
  listingRequestStatuses,
  listingRequestTypes,
  nextListingRequestStatuses,
  resolveListingRequestStatusFilter,
  resolveListingRequestTypeFilter,
} from "./listing-requests.ts";

const locales = ["fr", "ar", "en"] as const;
const messages = Object.fromEntries(locales.map((locale) => [
  locale,
  JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8")),
])) as Record<(typeof locales)[number], {
  listingRequest: { types: Record<string, string> };
  adminRequests: { statuses: Record<string, string>; types: Record<string, string> };
}>;

describe("listing request filters", () => {
  it("accepts known statuses and types and falls back to all", () => {
    assert.equal(resolveListingRequestStatusFilter("resolved"), "resolved");
    assert.equal(resolveListingRequestStatusFilter(["in_progress", "new"]), "in_progress");
    assert.equal(resolveListingRequestStatusFilter("deleted"), "all");
    assert.equal(resolveListingRequestStatusFilter(undefined), "all");
    assert.equal(resolveListingRequestTypeFilter("removal"), "removal");
    assert.equal(resolveListingRequestTypeFilter("spam"), "all");
  });

  it("lets closed requests only reopen", () => {
    assert.deepEqual(nextListingRequestStatuses("resolved"), ["in_progress"]);
    assert.deepEqual(nextListingRequestStatuses("rejected"), ["in_progress"]);
    assert.ok(!nextListingRequestStatuses("new").includes("new"));
    for (const status of listingRequestStatuses) {
      assert.ok(!nextListingRequestStatuses(status).includes(status));
    }
  });
});

describe("listing request routes", () => {
  it("builds public request pages without personal data and keeps them out of hreflang", () => {
    assert.equal(pathnames.professionalRequest("dr-a"), "/professionnel/dr-a/demande");
    assert.equal(pathnames.companyRequest("clinique"), "/entreprise/clinique/demande");
    assert.equal(shouldOmitPublicAlternateLinks("/professionnel/dr-a/demande"), true);
    assert.equal(shouldOmitPublicAlternateLinks("/professionnel/dr-a"), false);
  });
});

describe("listing request copy", () => {
  it("names every status and type in every locale", () => {
    for (const locale of locales) {
      for (const status of listingRequestStatuses) assert.ok(messages[locale].adminRequests.statuses[status], `${locale} ${status}`);
      for (const type of listingRequestTypes) {
        assert.ok(messages[locale].adminRequests.types[type], `${locale} ${type}`);
        assert.ok(messages[locale].listingRequest.types[type], `${locale} public ${type}`);
      }
    }
  });
});
