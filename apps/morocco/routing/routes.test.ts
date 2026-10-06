import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  parseCompanyDirectoryParams,
  serializeCompanyDirectoryParams,
  hasSeoFilters,
  parseEquipmentDirectoryParams,
  serializeEquipmentDirectoryParams,
  parseHomeCareDirectoryParams,
  serializeHomeCareDirectoryParams,
  parseOptionalCitySlug,
  parseProfessionalDirectoryParams,
  serializeProfessionalDirectoryParams,
} from "./filters.ts";

describe("hasSeoFilters", () => {
  it("parses and serializes supported company filters", () => {
    const parsed = parseCompanyDirectoryParams({
      activity: "materiel-medical",
      city: "casablanca",
      delivery: "true",
      maintenance: "1",
      sort: "name",
    });

    assert.deepEqual(parsed, {
      filters: {
        verified: false,
        sale: false,
        rental: false,
        delivery: true,
        installation: false,
        maintenance: true,
        homeIntervention: false,
        activity: "materiel-medical",
        city: "casablanca",
      },
      sort: "name",
    });
    assert.equal(
      serializeCompanyDirectoryParams(parsed).toString(),
      "activity=materiel-medical&city=casablanca&delivery=true&maintenance=true&sort=name",
    );
  });

  it("treats faceted params as non-canonical search state", () => {
    assert.equal(hasSeoFilters({ verified: "true", homeVisit: "true" }), true);
    assert.equal(hasSeoFilters({ q: "cardiologue" }), false);
    assert.equal(hasSeoFilters({}), false);
  });

  it("parses and serializes supported professional filters", () => {
    const parsed = parseProfessionalDirectoryParams({
      verified: "true",
      cabinet: "1",
      available: "on",
      language: "fr",
      zone: "Maarif",
      sort: "availability",
      cursor: "directory_3",
    });

    assert.deepEqual(parsed, {
      filters: {
        verified: true,
        homeVisit: false,
        cabinet: true,
        available: true,
        language: "fr",
        zone: "Maarif",
      },
      sort: "availability",
      cursor: "directory_3",
    });
    assert.equal(
      serializeProfessionalDirectoryParams(parsed).toString(),
      "verified=true&cabinet=true&available=true&language=fr&zone=Maarif&sort=availability&cursor=directory_3",
    );
    assert.equal(hasSeoFilters({ sort: "verified" }), true);
    assert.equal(hasSeoFilters({ cursor: "directory_3" }), true);
    assert.equal(
      parseOptionalCitySlug({ city: "casablanca" }, [
        { slug: "casablanca" },
        { slug: "rabat" },
      ]),
      "casablanca",
    );
    assert.equal(
      parseOptionalCitySlug({ city: "oujda" }, [{ slug: "casablanca" }]),
      undefined,
    );
    assert.equal(
      serializeProfessionalDirectoryParams({
        filters: parsed.filters,
        sort: parsed.sort,
        city: "casablanca",
      }).toString(),
      "verified=true&cabinet=true&available=true&language=fr&zone=Maarif&city=casablanca&sort=availability",
    );
  });

  it("parses and serializes supported home-care filters", () => {
    const parsed = parseHomeCareDirectoryParams({
      verified: "true",
      type: "professional",
      language: "fr",
      zone: "Maarif",
      sort: "name",
      cursor: "homeservice_3",
    });

    assert.deepEqual(parsed, {
      filters: {
        verified: true,
        homeVisit: false,
        available: false,
        homeIntervention: false,
        providerType: "professional",
        language: "fr",
        zone: "Maarif",
      },
      sort: "name",
      cursor: "homeservice_3",
    });
    assert.equal(
      serializeHomeCareDirectoryParams(parsed).toString(),
      "verified=true&type=professional&language=fr&zone=Maarif&sort=name&cursor=homeservice_3",
    );
    assert.equal(hasSeoFilters({ type: "company" }), true);
  });

  it("parses and serializes supported equipment filters", () => {
    const parsed = parseEquipmentDirectoryParams({
      rental: "true",
      delivery: "1",
      sort: "name",
      cursor: "equipment_3",
    });

    assert.deepEqual(parsed, {
      filters: {
        verified: false,
        sale: false,
        rental: true,
        delivery: true,
        installation: false,
        maintenance: false,
      },
      sort: "name",
      cursor: "equipment_3",
    });
    assert.equal(
      serializeEquipmentDirectoryParams(parsed).toString(),
      "rental=true&delivery=true&sort=name&cursor=equipment_3",
    );
  });
});
