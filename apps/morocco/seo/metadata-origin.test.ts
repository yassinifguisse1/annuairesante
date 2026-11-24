import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Metadata } from "next";
import type { SeoDocument } from "@annuaire-sante/seo/contracts";

import { resolveSiteOrigin } from "../routing/site.ts";
import { buildHreflang } from "./hreflang.ts";
import { metadataWithFilters } from "./page-metadata.ts";

const LOCAL_ORIGIN = "http://localhost:3000";
const DIRECTORY_PATH = "/professionnels-de-sante";

type ResolvedAlternates = {
  canonical?: string | URL | null;
  languages?: Record<string, string | URL | null>;
};

function alternates(metadata: Metadata): ResolvedAlternates {
  return metadata.alternates as ResolvedAlternates;
}

function directoryDocument(locale: "en" | "fr" | "ar"): SeoDocument {
  const canonicalPath = `/${locale}${DIRECTORY_PATH}` as `/${string}`;
  return {
    title: "Professionals",
    description: "Published healthcare professionals in Morocco.",
    canonicalPath,
    robots: { index: true, follow: true },
    openGraphType: "website",
    hreflang: buildHreflang(canonicalPath),
    breadcrumbs: [],
    structuredData: { entityType: "hub", breadcrumbs: [] },
  };
}

async function filteredMetadata(
  locale: "en" | "fr" | "ar",
  origin = LOCAL_ORIGIN,
) {
  return await metadataWithFilters(
    directoryDocument(locale),
    Promise.resolve({ city: "agadir", serviceArea: "casablanca" }),
    origin,
  );
}

describe("Step 9.5 metadata origin", () => {
  it("strips filtered-directory query parameters from the canonical URL", async () => {
    const metadata = await filteredMetadata("en");
    assert.equal(
      alternates(metadata).canonical,
      `${LOCAL_ORIGIN}/en${DIRECTORY_PATH}`,
    );
  });

  it("keeps filtered directories noindex, follow", async () => {
    const metadata = await filteredMetadata("en");
    assert.deepEqual(metadata.robots, { index: false, follow: true });
  });

  for (const locale of ["en", "fr", "ar"] as const) {
    it(`uses the configured local origin for the ${locale.toUpperCase()} canonical`, async () => {
      const metadata = await filteredMetadata(locale);
      assert.equal(
        alternates(metadata).canonical,
        `${LOCAL_ORIGIN}/${locale}${DIRECTORY_PATH}`,
      );
    });
  }

  it("uses one configured origin for every EN, FR, and AR hreflang", async () => {
    const languages = alternates(await filteredMetadata("en")).languages;
    assert.deepEqual(languages, {
      "fr-MA": `${LOCAL_ORIGIN}/fr${DIRECTORY_PATH}`,
      "ar-MA": `${LOCAL_ORIGIN}/ar${DIRECTORY_PATH}`,
      "en-MA": `${LOCAL_ORIGIN}/en${DIRECTORY_PATH}`,
      "x-default": `${LOCAL_ORIGIN}/fr${DIRECTORY_PATH}`,
    });
  });

  it("does not leak the obsolete localhost:3003 origin", async () => {
    const metadata = await filteredMetadata("en");
    assert.equal(JSON.stringify(metadata).includes("localhost:3003"), false);
    assert.equal(resolveSiteOrigin({}), LOCAL_ORIGIN);
    assert.equal(resolveSiteOrigin({ PORT: "3100" }), "http://localhost:3100");
  });

  it("preserves an explicitly configured production canonical origin", async () => {
    const productionOrigin = resolveSiteOrigin({
      NEXT_PUBLIC_SITE_URL: "https://www.annuairesante.ma/",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "fallback.vercel.app",
    });
    const metadata = await filteredMetadata("fr", productionOrigin);
    assert.equal(productionOrigin, "https://www.annuairesante.ma");
    assert.equal(
      alternates(metadata).canonical,
      `https://www.annuairesante.ma/fr${DIRECTORY_PATH}`,
    );
  });

  it("uses the active Vercel deployment host when no canonical origin is configured", () => {
    assert.equal(
      resolveSiteOrigin({
        VERCEL_ENV: "preview",
        VERCEL_URL: "morocco-git-step-9.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL: "www.annuairesante.ma",
      }),
      "https://morocco-git-step-9.vercel.app",
    );
    assert.equal(
      resolveSiteOrigin({
        VERCEL_ENV: "production",
        VERCEL_URL: "morocco-random.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL: "www.annuairesante.ma",
      }),
      "https://www.annuairesante.ma",
    );
  });
});
