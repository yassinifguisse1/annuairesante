import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  findHomeCareService,
  getHomeCareDirectoryIndexability,
  queryHomeCareDirectory,
} from "./home-care-directory.ts";
import { EMPTY_HOME_CARE_DIRECTORY_FILTERS } from "../domain/home-care-directory.ts";

describe("home-care directory fixtures", () => {
  it("does not publish competing nursing SEO slugs", () => {
    assert.equal(findHomeCareService("soins-infirmiers-a-domicile"), undefined);
    assert.ok(findHomeCareService("infirmier-a-domicile"));
    assert.equal(findHomeCareService("garde-accompagnement-domicile"), undefined);
  });

  it("returns mixed professional and company providers for one service", () => {
    const result = queryHomeCareDirectory({
      locale: "fr",
      serviceSlug: "infirmier-a-domicile",
      filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 6,
    });

    const kinds = new Set(result.items.map((item) => item.kind));
    assert.equal(kinds.has("professional"), true);
    assert.equal(kinds.has("company"), true);
    assert.ok(result.professionalCount > 0);
    assert.ok(result.companyCount > 0);
  });

  it("keeps professionals-only and companies-only services honest", () => {
    const professionals = queryHomeCareDirectory({
      locale: "fr",
      serviceSlug: "kinesitherapie-a-domicile",
      filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
      sort: "name",
      limit: 6,
    });
    assert.equal(professionals.companyCount, 0);
    assert.equal(professionals.items[0]?.kind, "professional");

    const companies = queryHomeCareDirectory({
      locale: "fr",
      serviceSlug: "ambulance-privee",
      filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
      sort: "name",
      limit: 6,
    });
    assert.equal(companies.professionalCount, 0);
    assert.equal(companies.items[0]?.kind, "company");
  });

  it("filters by provider type without inventing results", () => {
    const professionals = queryHomeCareDirectory({
      locale: "fr",
      serviceSlug: "aide-personnes-agees",
      citySlug: "agadir",
      filters: {
        ...EMPTY_HOME_CARE_DIRECTORY_FILTERS,
        providerType: "professional",
      },
      sort: "relevance",
      limit: 6,
    });
    assert.equal(professionals.total, 0);

    const companies = queryHomeCareDirectory({
      locale: "fr",
      serviceSlug: "aide-personnes-agees",
      citySlug: "agadir",
      filters: {
        ...EMPTY_HOME_CARE_DIRECTORY_FILTERS,
        providerType: "company",
      },
      sort: "relevance",
      limit: 6,
    });
    assert.equal(companies.total, 1);
    assert.equal(companies.items[0]?.item.slug, "assistance-medicale-agadir");
  });

  it("returns an opaque cursor contract without loading every page item", () => {
    const firstPage = queryHomeCareDirectory({
      locale: "fr",
      filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 2,
    });

    assert.equal(firstPage.items.length, 2);
    assert.match(firstPage.pageInfo.nextCursor ?? "", /^homeservice_/);

    const secondPage = queryHomeCareDirectory({
      locale: "fr",
      filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
      sort: "relevance",
      cursor: firstPage.pageInfo.nextCursor ?? undefined,
      limit: 2,
    });

    assert.equal(secondPage.pageInfo.hasPreviousPage, true);
    assert.notEqual(secondPage.items[0]?.item.id, firstPage.items[0]?.item.id);
  });

  it("keeps empty and thin local combinations out of the index", () => {
    assert.deepEqual(
      getHomeCareDirectoryIndexability({ kind: "service", resultCount: 1 }),
      { status: "indexable", reason: "populated-service" },
    );
    assert.deepEqual(
      getHomeCareDirectoryIndexability({
        kind: "service-city",
        resultCount: 1,
      }),
      { status: "noindex", reason: "thin-or-empty" },
    );
    assert.equal(
      queryHomeCareDirectory({
        locale: "fr",
        serviceSlug: "assistance-nuit",
        filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
        sort: "relevance",
        limit: 6,
      }).total,
      0,
    );
  });
});
