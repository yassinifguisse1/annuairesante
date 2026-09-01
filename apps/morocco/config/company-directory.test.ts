import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { queryCompanyDirectory } from "./company-directory.ts";
import { EMPTY_COMPANY_DIRECTORY_FILTERS } from "../domain/company-directory.ts";

describe("company directory fixtures", () => {
  it("filters by activity, city, verification, and capabilities", () => {
    const result = queryCompanyDirectory({
      locale: "fr",
      filters: {
        ...EMPTY_COMPANY_DIRECTORY_FILTERS,
        activity: "oxygene-respiration",
        city: "rabat",
        verified: true,
        rental: true,
        delivery: true,
      },
      sort: "relevance",
      limit: 6,
    });

    assert.equal(result.total, 1);
    assert.equal(result.items[0]?.slug, "oxycare-maroc");
  });

  it("returns localized items through an opaque cursor contract", () => {
    const firstPage = queryCompanyDirectory({
      locale: "ar",
      filters: EMPTY_COMPANY_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 2,
    });

    assert.equal(firstPage.items.length, 2);
    assert.match(firstPage.pageInfo.nextCursor ?? "", /^companies_/);
    assert.equal(firstPage.items[0]?.city.name, "الدار البيضاء");

    const secondPage = queryCompanyDirectory({
      locale: "ar",
      filters: EMPTY_COMPANY_DIRECTORY_FILTERS,
      sort: "relevance",
      cursor: firstPage.pageInfo.nextCursor ?? undefined,
      limit: 2,
    });

    assert.equal(secondPage.items.length, 2);
    assert.equal(secondPage.pageInfo.hasPreviousPage, true);
    assert.notEqual(secondPage.items[0]?.id, firstPage.items[0]?.id);
  });

  it("returns an honest empty result for unsupported fixture combinations", () => {
    const result = queryCompanyDirectory({
      locale: "fr",
      filters: {
        ...EMPTY_COMPANY_DIRECTORY_FILTERS,
        activity: "cliniques-centres",
      },
      sort: "relevance",
      limit: 6,
    });

    assert.equal(result.total, 0);
    assert.deepEqual(result.items, []);
  });
});
