import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  claimListingHref,
  onboardingHref,
  platformContactHref,
  readClaimPrefill,
} from "./claim-links.ts";

describe("claim links", () => {
  it("round-trips the claims prefill", () => {
    const href = claimListingHref("company", "clinique-atlas");
    assert.equal(href, "/espace/revendications?type=company&slug=clinique-atlas");
    const params = new URL(href, "https://example.invalid").searchParams;
    assert.deepEqual(readClaimPrefill(params), {
      kind: "company",
      slug: "clinique-atlas",
    });
  });

  it("defaults the type and ignores a missing slug", () => {
    assert.deepEqual(readClaimPrefill(new URLSearchParams("slug=a")), {
      kind: "professional",
      slug: "a",
    });
    assert.equal(readClaimPrefill(new URLSearchParams("type=company")), null);
  });

  it("links onboarding and never builds a broken contact link", () => {
    assert.equal(onboardingHref("professional"), "/espace/onboarding?type=professional");
    const contact = platformContactHref("Fiche : a");
    if (contact.kind === "mailto") {
      assert.match(contact.href, /^mailto:[^?]+@[^?]+\?subject=/);
    } else {
      assert.equal(contact.href, "/confidentialite");
    }
  });
});
