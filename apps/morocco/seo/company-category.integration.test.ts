// @vitest-environment node
import type { FunctionReference } from "convex/server";
import type { Metadata } from "next";
import { beforeEach, describe, expect, it, vi } from "vitest";

import schema from "@/convex/schema";
import { createConvexTest } from "@/convex/test.setup";

// The pages and the sitemap run against the real queries on a test backend.
const mocks = vi.hoisted(() => ({ fetchQuery: vi.fn() }));
vi.mock("convex/nextjs", () => ({ fetchQuery: mocks.fetchQuery }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  permanentRedirect: vi.fn(),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(),
  setRequestLocale: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({ Link: "a", getPathname: vi.fn() }));
// Presentation is not under test, and it pulls in client-only navigation.
vi.mock("@/components/public-directory/public-directory-pages", () => ({}));
vi.mock("@/components/public-directory/specialty-discovery", () => ({}));
vi.mock("@/components/public-directory/company-category-discovery", () => ({}));
vi.mock("@/components/loading/public-skeletons", () => ({}));

import * as cityPage from "@/app/[locale]/entreprises/[categorie]/[ville]/page";
import * as categoryPage from "@/app/[locale]/entreprises/[categorie]/page";
import { getLandingCompanyCards } from "@/lib/public-directory";
import { getIndexableSitemapEntries } from "@/seo/sitemap-entries";

const updatedAt = 1_800_000_000_000;
const active = { status: "active" as const, updatedAt };

async function setup() {
  const t = createConvexTest(schema);
  mocks.fetchQuery.mockImplementation(
    (reference: FunctionReference<"query">, args: Record<string, unknown>) =>
      t.query(reference, args),
  );
  await t.run(async (ctx) => {
    const category = (slug: string, status: "active" | "inactive" = "active") =>
      ctx.db.insert("companyCategories", {
        key: slug, slug, nameFr: `Nom ${slug}`, nameAr: `اسم ${slug}`, nameEn: `Name ${slug}`, ...active, status,
      });
    const care = await category("soins-domicile");
    const clinics = await category("cliniques-centres");
    await category("vide");
    const retired = await category("ancienne", "inactive");
    const regionId = await ctx.db.insert("regions", {
      code: "R", slug: "region", nameFr: "Région", nameAr: "جهة", ...active,
    });
    const provincePrefectureId = await ctx.db.insert("provincesPrefectures", {
      regionId, code: "P", type: "prefecture", slug: "prefecture", nameFr: "Préfecture", nameAr: "عمالة", ...active,
    });
    const city = (slug: string) =>
      ctx.db.insert("cities", {
        regionId, provincePrefectureId, slug, nameFr: slug, nameAr: slug, nameEn: slug, ...active,
      });
    const casablanca = await city("casablanca");
    const rabat = await city("rabat");
    let index = 0;
    const company = async (
      categoryIds: (typeof care)[],
      cityId: typeof rabat,
      profileStatus: "published" | "draft" = "published",
    ) => {
      index += 1;
      const companyId = await ctx.db.insert("companies", {
        slug: `company-${index}`, displayName: `Company ${index}`, profileStatus, verificationStatus: "unverified", updatedAt,
      });
      for (const companyCategoryId of categoryIds) {
        await ctx.db.insert("companyCategoryLinks", { companyId, companyCategoryId, isPrimary: false, ...active });
      }
      const locationId = await ctx.db.insert("locations", { addressLine1: "1 rue", regionId, provincePrefectureId, cityId, ...active });
      await ctx.db.insert("companyBranches", { companyId, locationId, isPrimary: true, isPublic: true, ...active });
    };
    // Drafts and Casablanca come first, so the first reads find nothing in Rabat.
    for (let i = 0; i < 2; i += 1) await company([care], rabat, "draft");
    for (let i = 0; i < 30; i += 1) await company([care], casablanca);
    for (let i = 0; i < 3; i += 1) await company([care, retired], rabat);
    for (let i = 0; i < 2; i += 1) await company([clinics], rabat);
  });
}

const indexed = (metadata: Metadata) =>
  typeof metadata.robots === "object" && metadata.robots?.index === true;

async function categoryMetadata(categorie: string, searchParams = {}, locale = "fr") {
  return await categoryPage.generateMetadata({
    params: Promise.resolve({ locale, categorie }),
    searchParams: Promise.resolve(searchParams),
  });
}

async function cityMetadata(categorie: string, ville: string) {
  return await cityPage.generateMetadata({
    params: Promise.resolve({ locale: "fr", categorie, ville }),
    searchParams: Promise.resolve({}),
  });
}

beforeEach(() => {
  mocks.fetchQuery.mockReset();
});

describe("Company Category landings", () => {
  it("index the same pages in robots and in the sitemap", async () => {
    await setup();
    const sitemap = new Set((await getIndexableSitemapEntries()).map(({ path }) => path));
    const expected = {
      "soins-domicile": true,
      "cliniques-centres": true,
      vide: false,
    };
    for (const [slug, index] of Object.entries(expected)) {
      expect(indexed(await categoryMetadata(slug)), slug).toBe(index);
      for (const locale of ["fr", "ar", "en"]) {
        expect(sitemap.has(`/${locale}/entreprises/${slug}`), slug).toBe(index);
      }
    }
    for (const [slug, city, index] of [
      ["soins-domicile", "casablanca", true],
      ["soins-domicile", "rabat", true],
      // Two Companies: below the threshold of three.
      ["cliniques-centres", "rabat", false],
      ["cliniques-centres", "casablanca", false],
    ] as const) {
      expect(indexed(await cityMetadata(slug, city)), `${slug}/${city}`).toBe(index);
      expect(sitemap.has(`/fr/entreprises/${slug}/${city}`), `${slug}/${city}`).toBe(index);
    }
    expect([...sitemap].some((path) => path.includes("ancienne"))).toBe(false);
  });

  it("are canonical and localized, and filtered URLs stay out of the index", async () => {
    await setup();
    const metadata = await categoryMetadata("soins-domicile", {}, "en");
    expect(JSON.stringify(metadata.title)).toContain("Name soins-domicile: Companies in Morocco");
    expect(String(metadata.alternates?.canonical)).toMatch(/\/en\/entreprises\/soins-domicile$/);
    expect(Object.keys(metadata.alternates?.languages ?? {}).sort()).toEqual(["ar-MA", "en-MA", "fr-MA", "x-default"]);

    const filtered = await categoryMetadata("soins-domicile", { delivery: "true" });
    expect(indexed(filtered)).toBe(false);
    expect(String(filtered.alternates?.canonical)).toMatch(/\/fr\/entreprises\/soins-domicile$/);
  });

  it("answer 404 for unknown or inactive slugs, in metadata and page", async () => {
    await setup();
    for (const slug of ["inconnue", "ancienne", "Pas Un Slug"]) {
      await expect(categoryMetadata(slug), slug).rejects.toThrow("NOT_FOUND");
      await expect(
        categoryPage.default({
          params: Promise.resolve({ locale: "fr", categorie: slug }),
          searchParams: Promise.resolve({}),
        }),
      ).rejects.toThrow("NOT_FOUND");
      await expect(cityMetadata(slug, "rabat"), slug).rejects.toThrow("NOT_FOUND");
    }
    await expect(cityMetadata("soins-domicile", "inconnue")).rejects.toThrow("NOT_FOUND");
  });

  it("show every Company once across pages, starting with a page that is not empty", async () => {
    await setup();
    const filters = {
      categorySlug: "soins-domicile",
      verified: false, sale: false, rental: false, delivery: false, installation: false, maintenance: false,
    };
    const rabat = await getLandingCompanyCards({ locale: "fr", filters: { ...filters, physicalCitySlug: "rabat" } });
    expect(rabat.items).toHaveLength(3);
    expect(rabat.isDone).toBe(true);

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 10; page += 1) {
      const result = await getLandingCompanyCards({ locale: "fr", filters, ...(cursor ? { cursor } : {}) });
      seen.push(...result.items.map(({ slug }) => slug));
      if (result.isDone) break;
      cursor = result.continueCursor;
    }
    expect(seen).toHaveLength(33);
    expect(new Set(seen).size).toBe(33);
  });
});
