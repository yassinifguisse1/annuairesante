import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  adminEditorSections,
  adminListingHref,
  resolveAdminListingSection,
  resolveAdminListingStatusFilter,
} from "./admin-listing.ts";

describe("admin listing navigation", () => {
  it("offers every provider editor section except affiliations", () => {
    assert.deepEqual(adminEditorSections("professional"), ["profile", "media", "profession", "services", "languages", "locations", "hours", "coverage", "contacts"]);
    assert.deepEqual(adminEditorSections("company"), ["profile", "media", "categories", "services", "equipment", "branches", "hours", "coverage", "contacts"]);
  });

  it("falls back to the overview for unknown and type-mismatched sections", () => {
    assert.equal(resolveAdminListingSection("professional", "members"), "members");
    assert.equal(resolveAdminListingSection("company", "branches"), "branches");
    assert.equal(resolveAdminListingSection("professional", "branches"), "overview");
    assert.equal(resolveAdminListingSection("company", "affiliations"), "overview");
    assert.equal(resolveAdminListingSection("company", ["equipment", "x"]), "equipment");
    assert.equal(resolveAdminListingSection("professional", undefined), "overview");
  });

  it("keeps the listing URL on the admin detail route", () => {
    assert.deepEqual(adminListingHref("professional", "dr-a", "overview"), {
      pathname: "/espace/admin/professionnels/dr-a",
      query: {},
    });
    assert.deepEqual(adminListingHref("company", "clinic", "members", { view: "published" }), {
      pathname: "/espace/admin/entreprises/clinic",
      query: { view: "published", section: "members" },
    });
  });

  it("accepts only known status filters", () => {
    assert.equal(resolveAdminListingStatusFilter("suspended"), "suspended");
    assert.equal(resolveAdminListingStatusFilter("deleted"), "all");
    assert.equal(resolveAdminListingStatusFilter(undefined), "all");
  });
});
