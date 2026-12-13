import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { localePath } from "@annuaire-sante/seo/locale-path";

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
  parsePublicCompanyDirectoryParams,
  serializePublicCompanyDirectoryParams,
  parsePublicProfessionalDirectoryParams,
  serializePublicProfessionalDirectoryParams,
  parseDiscoveryPaginationParams,
  serializeDiscoveryPaginationParams,
  searchParamsFromDirectoryFormData,
  publicDirectoryFilterNavigationHref,
} from "./filters.ts";

function hrefWithSearchParams(path: string, params: URLSearchParams) {
  const encoded = params.toString();
  return encoded ? `${path}?${encoded}` : path;
}

function resolvedPublicFilterHref(locale: string, path: string, params: URLSearchParams) {
  return localePath(locale, publicDirectoryFilterNavigationHref(path, params));
}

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
    assert.equal(hasSeoFilters({ q: "cardiologue" }), true);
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

describe("public directory filters", () => {
  it("parses and serializes real public professional filters", () => {
    const parsed = parsePublicProfessionalDirectoryParams({
      q: "amina",
      profession: "medecin",
      specialty: "cardiologie",
      service: "soins-domicile",
      city: "casablanca",
      serviceArea: "rabat",
      language: "fr",
      verified: "true",
      cursor: "abc",
    });

    assert.deepEqual(parsed, {
      filters: {
        searchText: "amina",
        professionSlug: "medecin",
        specialtySlug: "cardiologie",
        serviceSlug: "soins-domicile",
        physicalCitySlug: "casablanca",
        serviceAreaCitySlug: "rabat",
        languageKey: "fr",
        verified: true,
      },
      cursor: "abc",
    });
    assert.equal(
      serializePublicProfessionalDirectoryParams(parsed).toString(),
      "q=amina&profession=medecin&specialty=cardiologie&service=soins-domicile&city=casablanca&serviceArea=rabat&language=fr&verified=true&cursor=abc",
    );
  });

  it("omits empty professional filter fields from the query string", () => {
    assert.equal(
      serializePublicProfessionalDirectoryParams({
        filters: {
          languageKey: "french",
          verified: false,
          searchText: "",
          professionSlug: "",
          specialtySlug: undefined,
          serviceSlug: null as unknown as undefined,
          physicalCitySlug: "   ",
          serviceAreaCitySlug: "",
        },
      }).toString(),
      "language=french",
    );
    assert.equal(
      serializePublicProfessionalDirectoryParams({
        filters: {
          professionSlug: "medecin",
          physicalCitySlug: "agadir",
          verified: false,
        },
      }).toString(),
      "profession=medecin&city=agadir",
    );
    assert.equal(
      serializePublicProfessionalDirectoryParams({
        filters: { verified: false },
      }).toString(),
      "",
    );
    assert.equal(
      hrefWithSearchParams(
        "/professionnels-de-sante",
        serializePublicProfessionalDirectoryParams({
          filters: { verified: false },
        }),
      ),
      "/professionnels-de-sante",
    );
  });

  it("round-trips professional filters without resurrecting empty params", () => {
    const parsed = parsePublicProfessionalDirectoryParams({
      language: "french",
      q: "",
      profession: "",
      specialty: "",
      service: "",
      city: "",
      serviceArea: "",
    });
    assert.deepEqual(parsed, {
      filters: {
        languageKey: "french",
        verified: false,
      },
    });
    assert.equal(
      serializePublicProfessionalDirectoryParams(parsed).toString(),
      "language=french",
    );
  });

  it("parses and serializes real public company filters", () => {
    const parsed = parsePublicCompanyDirectoryParams({
      activity: "clinique",
      equipment: "oxygene",
      city: "marrakech",
      sale: "true",
      delivery: "1",
      verified: "true",
    });

    assert.deepEqual(parsed, {
      filters: {
        categorySlug: "clinique",
        equipmentTypeSlug: "oxygene",
        physicalCitySlug: "marrakech",
        verified: true,
        sale: true,
        rental: false,
        delivery: true,
        installation: false,
        maintenance: false,
      },
    });
    assert.equal(
      serializePublicCompanyDirectoryParams(parsed).toString(),
      "activity=clinique&equipment=oxygene&city=marrakech&verified=true&sale=true&delivery=true",
    );
  });

  it("omits empty company filter fields and unselected capabilities", () => {
    assert.equal(
      serializePublicCompanyDirectoryParams({
        filters: {
          equipmentTypeSlug: "lit-medicalise",
          rental: true,
          verified: false,
          sale: false,
          delivery: false,
          installation: false,
          maintenance: false,
          searchText: "",
          categorySlug: "",
          serviceSlug: undefined,
          physicalCitySlug: "  ",
          serviceAreaCitySlug: "",
        },
      }).toString(),
      "equipment=lit-medicalise&rental=true",
    );
    assert.equal(
      serializePublicCompanyDirectoryParams({
        filters: {
          verified: false,
          sale: false,
          rental: false,
          delivery: false,
          installation: false,
          maintenance: false,
        },
      }).toString(),
      "",
    );
    assert.equal(
      hrefWithSearchParams(
        "/entreprises",
        serializePublicCompanyDirectoryParams({
          filters: {
            verified: false,
            sale: false,
            rental: false,
            delivery: false,
            installation: false,
            maintenance: false,
          },
        }),
      ),
      "/entreprises",
    );
  });

  it("locks the category and city of a landing while keeping the other filters", () => {
    const parsed = parsePublicCompanyDirectoryParams(
      { activity: "other", city: "rabat", service: "soins", delivery: "true", cursor: "next" },
      { categorySlug: "soins-domicile", physicalCitySlug: "casablanca" },
    );
    assert.equal(parsed.filters.categorySlug, "soins-domicile");
    assert.equal(parsed.filters.physicalCitySlug, "casablanca");
    assert.equal(parsed.filters.serviceSlug, "soins");
    assert.equal(parsed.filters.delivery, true);
    assert.equal(parsed.cursor, "next");
  });

  it("strips blank FormData entries the same way as production filter submits", () => {
    const formData = new FormData();
    formData.set("q", "");
    formData.set("profession", "");
    formData.set("specialty", "");
    formData.set("service", "");
    formData.set("city", "");
    formData.set("serviceArea", "");
    formData.set("language", "french");
    assert.equal(
      searchParamsFromDirectoryFormData(formData).toString(),
      "language=french",
    );

    const companyForm = new FormData();
    companyForm.set("equipment", "lit-medicalise");
    companyForm.set("rental", "true");
    companyForm.set("activity", "");
    companyForm.set("city", "");
    assert.equal(
      searchParamsFromDirectoryFormData(companyForm).toString(),
      "equipment=lit-medicalise&rental=true",
    );
  });

  it("builds filter navigation hrefs with exactly one locale prefix", () => {
    const languageOnly = new URLSearchParams({ language: "french" });
    assert.equal(
      publicDirectoryFilterNavigationHref(
        "/en/professionnels-de-sante",
        languageOnly,
      ),
      "/professionnels-de-sante?language=french",
    );
    assert.equal(
      resolvedPublicFilterHref("en", "/en/professionnels-de-sante", languageOnly),
      "/en/professionnels-de-sante?language=french",
    );
    assert.equal(
      resolvedPublicFilterHref("en", "/professionnels-de-sante", languageOnly),
      "/en/professionnels-de-sante?language=french",
    );
    assert.doesNotMatch(
      resolvedPublicFilterHref("en", "/en/professionnels-de-sante", languageOnly),
      /\/en\/en\//,
    );

    const cityOnly = new URLSearchParams({ city: "agadir" });
    assert.equal(
      resolvedPublicFilterHref("fr", "/fr/professionnels-de-sante", cityOnly),
      "/fr/professionnels-de-sante?city=agadir",
    );
    assert.doesNotMatch(
      resolvedPublicFilterHref("fr", "/fr/professionnels-de-sante", cityOnly),
      /\/fr\/fr\//,
    );

    const specialtyOnly = new URLSearchParams({ specialty: "cardiologue" });
    assert.equal(
      resolvedPublicFilterHref("ar", "/ar/professionnels-de-sante", specialtyOnly),
      "/ar/professionnels-de-sante?specialty=cardiologue",
    );
    assert.doesNotMatch(
      resolvedPublicFilterHref("ar", "/ar/professionnels-de-sante", specialtyOnly),
      /\/ar\/ar\//,
    );

    const companyParams = new URLSearchParams({
      equipment: "lit-medicalise",
      rental: "true",
    });
    assert.equal(
      resolvedPublicFilterHref("en", "/en/entreprises", companyParams),
      "/en/entreprises?equipment=lit-medicalise&rental=true",
    );
    assert.doesNotMatch(
      resolvedPublicFilterHref("en", "/en/entreprises", companyParams),
      /\/en\/en\//,
    );

    assert.equal(
      publicDirectoryFilterNavigationHref("/en/professionnels-de-sante", new URLSearchParams()),
      "/professionnels-de-sante",
    );
    assert.equal(
      resolvedPublicFilterHref(
        "en",
        "/en/professionnels-de-sante",
        new URLSearchParams(),
      ),
      "/en/professionnels-de-sante",
    );
  });

  it("treats discovery pagination cursors as non-canonical search state", () => {
    const parsed = parseDiscoveryPaginationParams({
      proCursor: "pro_1",
      companyCursor: "co_2",
    });
    assert.deepEqual(parsed, {
      professionalCursor: "pro_1",
      companyCursor: "co_2",
    });
    assert.equal(
      serializeDiscoveryPaginationParams(parsed).toString(),
      "proCursor=pro_1&companyCursor=co_2",
    );
    assert.equal(hasSeoFilters({ proCursor: "pro_1" }), true);
    assert.equal(hasSeoFilters({ companyCursor: "co_2" }), true);
  });
});
