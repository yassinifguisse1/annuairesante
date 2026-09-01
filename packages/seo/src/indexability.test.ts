import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  evaluateIndexability,
  isPubliclyResolvable,
  isSitemapEligible,
} from "./indexability.ts";
import { robotsForIndexability, robotsForSearchOrFilters } from "./robots.ts";

describe("evaluateIndexability", () => {
  it("defaults programmatic combinations to noindex", () => {
    assert.equal(evaluateIndexability(), "noindex");
    assert.equal(
      evaluateIndexability({
        resultCount: 1,
        hasUniqueMetadata: true,
      }),
      "noindex",
    );
  });

  it("promotes a page only when quality signals are complete", () => {
    assert.equal(
      evaluateIndexability({
        resultCount: 3,
        hasUniqueMetadata: true,
        hasLocalRelevance: true,
        hasUsefulContent: true,
      }),
      "indexable",
    );
  });

  it("honors an explicit status", () => {
    assert.equal(
      evaluateIndexability({
        explicitStatus: "archived",
        resultCount: 20,
        hasUsefulContent: true,
      }),
      "archived",
    );
  });
});

describe("robots helpers", () => {
  it("keeps search and filtered URLs noindex, follow", () => {
    assert.deepEqual(robotsForSearchOrFilters(), {
      index: false,
      follow: true,
    });
    assert.deepEqual(robotsForIndexability("noindex"), {
      index: false,
      follow: true,
    });
    assert.equal(isSitemapEligible("noindex"), false);
    assert.equal(isPubliclyResolvable("draft"), false);
    assert.equal(isPubliclyResolvable("noindex"), true);
  });
});
