import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getEquipmentDirectoryIndexability,
  queryEquipmentDirectory,
} from "./equipment-directory.ts";
import { EMPTY_EQUIPMENT_DIRECTORY_FILTERS } from "../domain/equipment-directory.ts";

describe("equipment directory fixtures", () => {
  it("filters companies by product, city, verification, and capabilities", () => {
    const result = queryEquipmentDirectory({
      locale: "fr",
      productSlug: "concentrateur-oxygene",
      citySlug: "rabat",
      filters: {
        ...EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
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

  it("returns an opaque cursor contract without loading every page item", () => {
    const firstPage = queryEquipmentDirectory({
      locale: "fr",
      filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 2,
    });

    assert.equal(firstPage.items.length, 2);
    assert.match(firstPage.pageInfo.nextCursor ?? "", /^equipment_/);

    const secondPage = queryEquipmentDirectory({
      locale: "fr",
      filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
      sort: "relevance",
      cursor: firstPage.pageInfo.nextCursor ?? undefined,
      limit: 2,
    });

    assert.equal(secondPage.items.length, 1);
    assert.equal(secondPage.pageInfo.hasPreviousPage, true);
    assert.notEqual(secondPage.items[0]?.id, firstPage.items[0]?.id);
  });

  it("keeps empty and thin local combinations out of the index", () => {
    assert.deepEqual(
      getEquipmentDirectoryIndexability({ kind: "product", resultCount: 1 }),
      { status: "indexable", reason: "populated-product" },
    );
    assert.deepEqual(
      getEquipmentDirectoryIndexability({
        kind: "product-city",
        resultCount: 1,
      }),
      { status: "noindex", reason: "thin-or-empty" },
    );
    assert.deepEqual(
      getEquipmentDirectoryIndexability({
        kind: "product-city",
        resultCount: 0,
      }),
      { status: "noindex", reason: "thin-or-empty" },
    );
    assert.equal(
      queryEquipmentDirectory({
        locale: "fr",
        productSlug: "fauteuil-roulant",
        citySlug: "agadir",
        filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
        sort: "relevance",
        limit: 6,
      }).total,
      0,
    );
  });

  it("does not invent providers for unsupported equipment in a city", () => {
    const result = queryEquipmentDirectory({
      locale: "ar",
      productSlug: "bipap",
      citySlug: "fes",
      filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
      sort: "name",
      limit: 6,
    });

    assert.equal(result.total, 0);
    assert.deepEqual(result.items, []);
  });
});
