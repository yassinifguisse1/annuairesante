import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getDirectoryIndexability,
  localizeSpecialty,
  PROFESSIONAL_SPECIALTIES,
  queryProfessionalDirectory,
} from "./professional-directory.ts";
import { EMPTY_PROFESSIONAL_DIRECTORY_FILTERS } from "../domain/professional-directory.ts";

describe("professional directory fixtures", () => {
  it("filters by specialty, city, verification, and home visit", () => {
    const result = queryProfessionalDirectory({
      locale: "fr",
      specialtySlug: "kinesitherapeute",
      filters: {
        ...EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
        verified: true,
        homeVisit: true,
      },
      sort: "relevance",
      limit: 6,
    });

    assert.equal(result.total, 1);
    assert.equal(result.items[0]?.slug, "youssef-el-amrani");
  });

  it("localizes specialty labels for English without changing slugs", () => {
    const specialty = localizeSpecialty(PROFESSIONAL_SPECIALTIES[0]!, "en");
    assert.equal(specialty.slug, "cardiologue");
    assert.equal(specialty.name, "Cardiologist");
    const english = queryProfessionalDirectory({
      locale: "en",
      specialtySlug: "kinesitherapeute",
      filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 1,
    });
    assert.equal(english.items[0]?.city.name, "Rabat");
    assert.match(english.items[0]?.profession ?? "", /Physiotherapist|physiotherapist/i);
  });

  it("returns an opaque cursor contract without loading every page item", () => {
    const firstPage = queryProfessionalDirectory({
      locale: "fr",
      filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 2,
    });

    assert.equal(firstPage.items.length, 2);
    assert.match(firstPage.pageInfo.nextCursor ?? "", /^directory_/);

    const secondPage = queryProfessionalDirectory({
      locale: "fr",
      filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
      sort: "relevance",
      cursor: firstPage.pageInfo.nextCursor ?? undefined,
      limit: 2,
    });

    assert.equal(secondPage.items.length, 2);
    assert.equal(secondPage.pageInfo.hasPreviousPage, true);
    assert.notEqual(secondPage.items[0]?.id, firstPage.items[0]?.id);
  });

  it("keeps empty and thin local combinations out of the index", () => {
    assert.deepEqual(
      getDirectoryIndexability({ kind: "specialty", resultCount: 1 }),
      { status: "indexable", reason: "populated-specialty" },
    );
    assert.deepEqual(
      getDirectoryIndexability({ kind: "specialty-city", resultCount: 1 }),
      { status: "noindex", reason: "thin-or-empty" },
    );
    assert.deepEqual(
      getDirectoryIndexability({ kind: "specialty-city", resultCount: 0 }),
      { status: "noindex", reason: "thin-or-empty" },
    );
  });
});
