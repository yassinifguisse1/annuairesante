import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pathnames } from "../routing/pathnames.ts";
import { findSlugRedirect } from "../routing/redirects.ts";

describe("professional profile routes", () => {
  it("uses a stable locale-free canonical path without city or specialty", () => {
    assert.equal(
      pathnames.professional("dr-salma-bennani"),
      "/professionnel/dr-salma-bennani",
    );
    assert.equal(
      pathnames.professional("youssef-el-amrani").includes("rabat"),
      false,
    );
    assert.equal(
      pathnames.professional("dr-salma-bennani").includes("casablanca"),
      false,
    );
  });

  it("keeps a permanent redirect from a previously published slug", () => {
    assert.deepEqual(findSlugRedirect("professional", "salma-bennani"), {
      entityType: "professional",
      fromSlug: "salma-bennani",
      toSlug: "dr-salma-bennani",
    });
  });
});
