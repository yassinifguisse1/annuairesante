import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  PublicCompanyProfile,
  PublicProfessionalProfile,
} from "../convex/publicDirectory/validators.ts";
import { buildCompanyJsonLd } from "./company-json-ld.ts";
import {
  buildProfileBreadcrumbListItems,
  buildPublicPostalAddress,
  publicStreetAddress,
  serializeJsonLd,
} from "./json-ld.ts";
import { buildProfessionalJsonLd } from "./professional-json-ld.ts";

process.env.NEXT_PUBLIC_SITE_URL = "https://www.annuairesante.ma";

const geography = {
  region: { slug: "souss-massa", name: "Souss-Massa" },
  provincePrefecture: { slug: "agadir-ida-outanane", name: "Agadir" },
  city: { slug: "agadir", name: "Agadir" },
};

function professional(addressLine1: string): PublicProfessionalProfile {
  return {
    slug: "qa-nurse-step-9",
    displayName: "QA Nurse Step 9",
    headline: null,
    bio: null,
    consultationFee: null,
    registration: { applicable: ["inpe"], inpe: null, ordreNumber: null },
    verified: false,
    professions: [
      { key: "nurse", slug: "nurse", name: "Nurse", isPrimary: true },
    ],
    customProfessions: [],
    specialties: [],
    customSpecialties: [],
    services: [],
    customServices: [],
    languages: [{ key: "french", slug: "french", name: "French" }],
    customLanguages: [],
    locations: [
      {
        isPrimary: true,
        addressLine1,
        postalCode: "80000",
        ...geography,
        openingHours: null,
      },
    ],
    serviceAreas: [
      {
        scopeLevel: "city",
        region: { slug: "casablanca-settat", name: "Casablanca-Settat" },
        provincePrefecture: {
          slug: "casablanca",
          name: "Casablanca",
        },
        city: { slug: "casablanca", name: "Casablanca" },
      },
    ],
    contactMethods: [],
    affiliations: [],
    profileImage: null,
    openingHours: null,
  };
}

function company(addressLine1: string): PublicCompanyProfile {
  return {
    slug: "qa-medical-public-step-9",
    displayName: "QA Medical Public Step 9",
    headline: null,
    description: null,
    registration: { ice: null, rcNumber: null },
    verified: false,
    categories: [
      {
        key: "medical-equipment",
        slug: "medical-equipment",
        name: "Medical Equipment",
        isPrimary: true,
      },
    ],
    services: [],
    customServices: [],
    equipment: [],
    contactMethods: [],
    branches: [
      {
        branchLabel: "QA Step 9 — Agadir branch (company public)",
        isPrimary: true,
        location: { isPrimary: true, addressLine1, ...geography, openingHours: null },
        contactMethods: [],
      },
    ],
    serviceAreas: [
      {
        scopeLevel: "city",
        region: { slug: "casablanca-settat", name: "Casablanca-Settat" },
        provincePrefecture: {
          slug: "casablanca",
          name: "Casablanca",
        },
        city: { slug: "casablanca", name: "Casablanca" },
      },
    ],
    affiliations: [],
    profileImage: null,
    openingHours: null,
  };
}

const professionalBreadcrumbs = [
  { name: "Home", path: "/en" as const },
  {
    name: "Healthcare Professionals",
    path: "/en/professionnels-de-sante" as const,
  },
  { name: "Nurse", path: "/en/professionnels-de-sante" as const },
  {
    name: "QA Nurse Step 9",
    path: "/en/professionnel/qa-nurse-step-9" as const,
  },
];

const companyBreadcrumbs = [
  { name: "Home", path: "/en" as const },
  { name: "Companies", path: "/en/entreprises" as const },
  { name: "Medical Equipment", path: "/en/entreprises" as const },
  {
    name: "QA Medical Public Step 9",
    path: "/en/entreprise/qa-medical-public-step-9" as const,
  },
];

describe("JSON-LD serialization", () => {
  it("cannot terminate its script element with provider-authored content", () => {
    const serialized = serializeJsonLd({
      name: "</script><script>alert('xss')</script>",
      text: "care & support",
    });

    assert.equal(serialized.includes("<"), false);
    assert.equal(serialized.includes(">"), false);
    assert.equal(serialized.includes("&"), false);
    assert.equal(serialized.includes("\\u003c/script\\u003e"), true);
  });
});

describe("public PostalAddress semantics", () => {
  it("omits professional and branch display labels from streetAddress", () => {
    assert.equal(publicStreetAddress("QA Nurse Step 9 — Agadir"), undefined);
    assert.equal(
      publicStreetAddress("QA Step 9 — Agadir branch (company public)"),
      undefined,
    );
  });

  it("emits genuine public street-address syntax and trims it", () => {
    assert.equal(
      publicStreetAddress("  12 Avenue Hassan II  "),
      "12 Avenue Hassan II",
    );
    assert.equal(
      publicStreetAddress("Rue Ibn Sina, Résidence X"),
      "Rue Ibn Sina, Résidence X",
    );
  });

  it("keeps locality, postal code, and country while omitting a missing street", () => {
    assert.deepEqual(
      buildPublicPostalAddress({
        addressLine1: "",
        postalCode: "80000",
        city: { name: "Agadir" },
      }),
      {
        "@type": "PostalAddress",
        postalCode: "80000",
        addressLocality: "Agadir",
        addressCountry: "MA",
      },
    );
  });
});

describe("Professional profile structured data", () => {
  it("omits a label-like street while retaining Person, locality, country, and distinct areaServed", () => {
    const [entity] = buildProfessionalJsonLd({
      professional: professional("QA Nurse Step 9 — Agadir"),
      canonicalPath: "/en/professionnel/qa-nurse-step-9",
      breadcrumbs: professionalBreadcrumbs,
    });

    assert.equal(entity["@type"], "Person");
    assert.deepEqual(entity.address, {
      "@type": "PostalAddress",
      postalCode: "80000",
      addressLocality: "Agadir",
      addressCountry: "MA",
    });
    assert.deepEqual(entity.areaServed, [
      { "@type": "Place", name: "Casablanca" },
    ]);
    assert.equal(
      entity.url,
      "https://www.annuairesante.ma/en/professionnel/qa-nurse-step-9",
    );
  });

  it("emits a genuine public street address and never reads private enrichment fields", () => {
    const fixture = professional(
      "12 Avenue Hassan II",
    ) as PublicProfessionalProfile & {
      privateAddress?: string;
    };
    fixture.privateAddress = "Private home address";
    const [entity] = buildProfessionalJsonLd({
      professional: fixture,
      canonicalPath: "/en/professionnel/qa-nurse-step-9",
      breadcrumbs: professionalBreadcrumbs,
    });
    const serialized = JSON.stringify(entity);

    assert.equal(entity.address?.streetAddress, "12 Avenue Hassan II");
    assert.equal(serialized.includes("Private home address"), false);
  });
});

describe("Company profile structured data", () => {
  it("omits a branch label while retaining Organization, locality, country, and distinct areaServed", () => {
    const [entity] = buildCompanyJsonLd({
      company: company("QA Step 9 — Agadir branch (company public)"),
      canonicalPath: "/en/entreprise/qa-medical-public-step-9",
      breadcrumbs: companyBreadcrumbs,
    });

    assert.equal(entity["@type"], "Organization");
    assert.deepEqual(entity.address, {
      "@type": "PostalAddress",
      addressLocality: "Agadir",
      addressCountry: "MA",
    });
    assert.deepEqual(entity.areaServed, [
      { "@type": "Place", name: "Casablanca" },
    ]);
  });

  it("does not invent unsupported enrichment fields", () => {
    const [entity] = buildCompanyJsonLd({
      company: company("Rue Ibn Sina, Résidence X"),
      canonicalPath: "/en/entreprise/qa-medical-public-step-9",
      breadcrumbs: companyBreadcrumbs,
    });

    assert.equal(entity.address?.streetAddress, "Rue Ibn Sina, Résidence X");
    for (const field of [
      "aggregateRating",
      "review",
      "offers",
      "priceRange",
      "openingHours",
      "geo",
    ]) {
      assert.equal(field in entity, false);
    }
  });
});

const weekdayHours = {
  weekly: {
    mon: { kind: "intervals" as const, intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] },
    tue: { kind: "intervals" as const, intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] },
    wed: { kind: "closed" as const },
    thu: { kind: "closed" as const },
    fri: { kind: "closed" as const },
    sat: { kind: "open24h" as const },
    sun: { kind: "closed" as const },
  },
  note: null,
};

describe("profile image and opening hours structured data", () => {
  it("adds the photo and the practice location's opening hours to a Person", () => {
    const fixture = professional("12 Avenue Hassan II");
    fixture.profileImage = { url: "https://happy-otter-123.convex.cloud/api/storage/abc", width: 400, height: 400 };
    fixture.locations[0]!.openingHours = weekdayHours;
    const [entity] = buildProfessionalJsonLd({
      professional: fixture,
      canonicalPath: "/en/professionnel/qa-nurse-step-9",
      breadcrumbs: professionalBreadcrumbs,
    }) as [Record<string, unknown>];
    assert.equal(entity.image, "https://happy-otter-123.convex.cloud/api/storage/abc");
    assert.equal("openingHoursSpecification" in entity, false);
    const workLocation = entity.workLocation as { "@type": string; openingHoursSpecification: unknown[] };
    assert.equal(workLocation["@type"], "Place");
    assert.deepEqual(workLocation.openingHoursSpecification, [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["https://schema.org/Monday", "https://schema.org/Tuesday"], opens: "09:00", closes: "12:30" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["https://schema.org/Monday", "https://schema.org/Tuesday"], opens: "15:00", closes: "19:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["https://schema.org/Saturday"], opens: "00:00", closes: "23:59" },
    ]);
  });

  it("adds the logo and branch hours to an Organization", () => {
    const fixture = company("Rue Ibn Sina");
    fixture.profileImage = { url: "https://happy-otter-123.convex.cloud/api/storage/logo", width: 512, height: 256 };
    fixture.branches[0]!.location.openingHours = weekdayHours;
    const [entity] = buildCompanyJsonLd({
      company: fixture,
      canonicalPath: "/en/entreprise/qa-medical-public-step-9",
      breadcrumbs: companyBreadcrumbs,
    }) as [Record<string, unknown>];
    assert.equal(entity.logo, "https://happy-otter-123.convex.cloud/api/storage/logo");
    const location = entity.location as { openingHoursSpecification: unknown[] };
    assert.equal(location.openingHoursSpecification.length, 3);
  });

  it("omits image and hours when the listing has none", () => {
    const [entity] = buildProfessionalJsonLd({
      professional: professional("12 Avenue Hassan II"),
      canonicalPath: "/en/professionnel/qa-nurse-step-9",
      breadcrumbs: professionalBreadcrumbs,
    }) as [Record<string, unknown>];
    assert.equal("image" in entity, false);
    assert.equal("workLocation" in entity, false);
  });
});

describe("profile BreadcrumbList semantics", () => {
  it("omits unsupported Profession and Company Category crumbs and keeps positions valid", () => {
    const absoluteUrl = (path: `/${string}`) => `https://example.test${path}`;
    const professionalItems = buildProfileBreadcrumbListItems({
      breadcrumbs: professionalBreadcrumbs,
      unsupportedClassificationName: "Nurse",
      absoluteUrl,
    });
    const companyItems = buildProfileBreadcrumbListItems({
      breadcrumbs: companyBreadcrumbs,
      unsupportedClassificationName: "Medical Equipment",
      absoluteUrl,
    });

    assert.deepEqual(
      professionalItems.map(({ position, name }) => ({ position, name })),
      [
        { position: 1, name: "Home" },
        { position: 2, name: "Healthcare Professionals" },
        { position: 3, name: "QA Nurse Step 9" },
      ],
    );
    assert.deepEqual(
      companyItems.map(({ position, name }) => ({ position, name })),
      [
        { position: 1, name: "Home" },
        { position: 2, name: "Companies" },
        { position: 3, name: "QA Medical Public Step 9" },
      ],
    );
  });
});
