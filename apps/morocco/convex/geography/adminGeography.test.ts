import { isValidSlug } from "@annuaire-sante/seo/slug";
import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import {
  REVIEWED_CITIES,
  REVIEWED_PROVINCES_PREFECTURES,
  REVIEWED_REGIONS,
} from "./data/reviewed";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const mutations = api.geography.mutations;
const queries = api.geography.queries;

async function createUser(t: TestBackend, name: string, key?: PermissionKey) {
  const authId = await t.run((ctx) => ctx.db.insert("users", { email: `${name}@example.ma`, name }));
  const caller = t.withIdentity({ issuer: "https://test.convex.local", subject: `${authId}|test-session` });
  const user = await caller.mutation(api.users.mutations.ensureCurrentUser, {});
  if (key) {
    await t.run(async (ctx) => {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", key)).unique();
      if (!permission) throw new Error("Permission not seeded");
      await ctx.db.insert("permissionAssignments", {
        countryUserId: user._id,
        permissionId: permission._id,
        grantedBy: user._id,
        createdAt: 1,
      });
    });
  }
  return { caller, userId: user._id };
}

function labels(slug: string) {
  return { slug, nameFr: slug, nameAr: "اختبار", nameEn: slug, status: "active" as const };
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const { caller: admin, userId } = await createUser(t, "geography-admin", "geography.manage");
  const regionId = await admin.mutation(mutations.createRegion, labels("test-region"));
  const provincePrefectureId = await admin.mutation(mutations.createProvincePrefecture, {
    ...labels("test-prefecture"),
    regionId,
    type: "prefecture",
  });
  const cityId = await admin.mutation(mutations.createCity, {
    ...labels("test-city"),
    nameFr: "Cité de test",
    nameAr: "مدينة تجريبية",
    nameEn: "Test City",
    regionId,
    provincePrefectureId,
  });
  return { t, admin, userId, regionId, provincePrefectureId, cityId };
}

describe("Admin Geography", () => {
  it("requires a live geography grant for admin reads and writes", async () => {
    const { t, cityId, userId, admin } = await setup();
    const { caller: taxonomy } = await createUser(t, "taxonomy-admin", "taxonomy.manage");

    await expect(t.query(queries.listGeographyAdmin, { kind: "cities", locale: "en" })).rejects.toThrow();
    await expect(taxonomy.query(queries.listGeographyAdmin, { kind: "cities", locale: "en" })).rejects.toThrow();
    await expect(taxonomy.query(queries.getGeographyUsageAdmin, { target: { kind: "cities", id: cityId } })).rejects.toThrow();
    await expect(taxonomy.mutation(mutations.createRegion, labels("denied-region"))).rejects.toThrow();
    await expect(taxonomy.mutation(mutations.updateCity, { cityId, nameEn: "Denied" })).rejects.toThrow();
    await expect(taxonomy.mutation(mutations.archiveCity, { cityId })).rejects.toThrow();

    await t.run((ctx) => ctx.db.patch("countryUsers", userId, { status: "suspended" }));
    await expect(admin.query(queries.listGeographyAdmin, { kind: "cities", locale: "en" })).rejects.toThrow();
    await expect(admin.mutation(mutations.updateCity, { cityId, status: "inactive" })).rejects.toThrow();
    await expect(t.query(queries.getCityBySlug, { slug: "test-city" })).resolves.toMatchObject({ _id: cityId, nameEn: "Test City" });
  });

  it("filters localized labels across all three locales and checks the hierarchy", async () => {
    const { admin, cityId, regionId, provincePrefectureId } = await setup();
    const anotherRegion = await admin.mutation(mutations.createRegion, labels("another-region"));

    for (const search of ["cite", "تجريبية", "test city", "test-city"]) {
      const result = await admin.query(queries.listGeographyAdmin, { kind: "cities", locale: "ar", search, regionId, provincePrefectureId });
      expect(result.records.map(({ _id }) => _id)).toEqual([cityId]);
    }
    const mismatched = await admin.query(queries.listGeographyAdmin, { kind: "cities", locale: "en", regionId: anotherRegion, provincePrefectureId });
    expect(mismatched.records).toEqual([]);
    await expect(admin.mutation(mutations.createCity, {
      ...labels("mismatched-city"),
      regionId: anotherRegion,
      provincePrefectureId,
    })).rejects.toThrow(/supplied|match/i);

    await expect(admin.mutation(mutations.updateRegion, { regionId, status: "inactive" })).rejects.toThrow();
    await expect(admin.mutation(mutations.updateProvincePrefecture, { provincePrefectureId, status: "inactive" })).rejects.toThrow();
    await expect(admin.mutation(mutations.archiveRegion, { regionId })).rejects.toThrow();
    await expect(admin.mutation(mutations.archiveProvincePrefecture, { provincePrefectureId })).rejects.toThrow();
  });

  it("deactivates and reactivates unused records without changing IDs, slugs or parent links", async () => {
    const { t, admin, cityId, regionId, provincePrefectureId } = await setup();
    const initial = await t.query(queries.getCityBySlug, { slug: "test-city" });
    if (!initial) throw new Error("City fixture was not created");

    await admin.mutation(mutations.updateCity, {
      cityId,
      nameEn: "Renamed Test City",
      expectedUpdatedAt: initial.updatedAt,
    });
    await expect(admin.mutation(mutations.updateCity, {
      cityId,
      nameEn: "Stale write",
      expectedUpdatedAt: initial.updatedAt,
    })).rejects.toThrow(/changed/i);

    await admin.mutation(mutations.updateCity, { cityId, status: "inactive" });
    await expect(t.query(queries.getCityBySlug, { slug: "test-city" })).resolves.toBeNull();
    await expect(admin.query(queries.listGeographyAdmin, { kind: "cities", status: "inactive", locale: "en" }))
      .resolves.toMatchObject({ records: [{ _id: cityId, nameEn: "Renamed Test City", regionId, provincePrefectureId, slug: "test-city" }] });
    await expect(admin.mutation(mutations.createCity, {
      ...labels("test-city"),
      regionId,
      provincePrefectureId,
    })).rejects.toThrow(/already in use/i);
    await admin.mutation(mutations.updateProvincePrefecture, { provincePrefectureId, status: "inactive" });
    await expect(admin.mutation(mutations.updateCity, { cityId, status: "active" })).rejects.toThrow(/active/i);
    await admin.mutation(mutations.updateProvincePrefecture, { provincePrefectureId, status: "active" });
    await admin.mutation(mutations.updateCity, { cityId, status: "active" });
    await expect(t.query(queries.getCityBySlug, { slug: "test-city" }))
      .resolves.toMatchObject({ _id: cityId, nameEn: "Renamed Test City" });
  });

  it("corrects unused parent relationships without moving referenced records", async () => {
    const { t, admin, cityId, regionId, provincePrefectureId } = await setup();
    const nextRegionId = await admin.mutation(mutations.createRegion, labels("corrected-region"));
    const nextProvinceId = await admin.mutation(mutations.createProvincePrefecture, {
      ...labels("corrected-province"), regionId: nextRegionId, type: "province",
    });
    const [city, province] = await t.run((ctx) => Promise.all([
      ctx.db.get("cities", cityId),
      ctx.db.get("provincesPrefectures", provincePrefectureId),
    ]));
    if (!city || !province) throw new Error("Missing geography fixtures");

    await expect(admin.mutation(mutations.updateCity, { cityId, provincePrefectureId: nextProvinceId }))
      .rejects.toThrow(/changed/i);
    await expect(admin.mutation(mutations.updateProvincePrefecture, {
      provincePrefectureId, regionId: nextRegionId, expectedUpdatedAt: province.updatedAt,
    })).rejects.toThrow(/parent cannot be changed/i);
    await admin.mutation(mutations.updateCity, {
      cityId, provincePrefectureId: nextProvinceId, expectedUpdatedAt: city.updatedAt,
    });
    await expect(t.query(queries.getCityBySlug, { slug: "test-city" }))
      .resolves.toMatchObject({ _id: cityId, regionId: nextRegionId, provincePrefectureId: nextProvinceId });
    await admin.mutation(mutations.updateProvincePrefecture, {
      provincePrefectureId, regionId: nextRegionId, expectedUpdatedAt: province.updatedAt,
    });
    await expect(admin.query(queries.listGeographyAdmin, { kind: "provinces", locale: "en", regionId }))
      .resolves.toMatchObject({ records: [] });

    const locationId = await admin.mutation(mutations.createLocation, {
      regionId: nextRegionId,
      provincePrefectureId: nextProvinceId,
      cityId,
      addressLine1: "Test physical location",
      status: "inactive",
    });
    await expect(admin.query(queries.getGeographyUsageAdmin, { target: { kind: "cities", id: cityId } })).resolves.toMatchObject({
      canChangeParent: false,
      references: expect.arrayContaining([{ kind: "locations", count: 1, capped: false }]),
    });
    const movedCity = await t.run((ctx) => ctx.db.get("cities", cityId));
    if (!movedCity) throw new Error("Missing city fixture");
    await expect(admin.mutation(mutations.updateCity, {
      cityId, provincePrefectureId, expectedUpdatedAt: movedCity.updatedAt,
    })).rejects.toThrow(/parent cannot be changed/i);
    await expect(t.run((ctx) => ctx.db.get("locations", locationId)))
      .resolves.toMatchObject({ regionId: nextRegionId, provincePrefectureId: nextProvinceId, cityId });
  });

  it("protects Provider references, editorial discovery links and curated public cities", async () => {
    const { t, admin, cityId, regionId, provincePrefectureId } = await setup();
    const areaId = await t.run(async (ctx) => {
      const companyId = await ctx.db.insert("companies", {
        displayName: "Reference Company",
        slug: "reference-company",
        profileStatus: "published",
        verificationStatus: "unverified",
        updatedAt: 1,
      });
      return ctx.db.insert("companyServiceAreas", {
        companyId, regionId, provincePrefectureId, cityId, scopeLevel: "city", status: "active", updatedAt: 1,
      });
    });
    const target = { kind: "cities", id: cityId } as const;
    await expect(admin.query(queries.getGeographyUsageAdmin, { target })).resolves.toMatchObject({
      protectedPublicUrl: false,
      references: expect.arrayContaining([{ kind: "companyServiceAreas", count: 1, capped: false }]),
    });
    await expect(admin.mutation(mutations.updateCity, { cityId, status: "inactive" })).rejects.toThrow(/referenced/i);
    await expect(admin.mutation(mutations.archiveCity, { cityId })).rejects.toThrow(/referenced/i);

    await t.run(async (ctx) => {
      await ctx.db.patch("companyServiceAreas", areaId, { status: "archived" });
      const categoryId = await ctx.db.insert("editorialCategories", {
        stablePublicSlug: "test-editorial-category", status: "active", sortOrder: 1, createdAt: 1, updatedAt: 1,
      });
      const contentId = await ctx.db.insert("editorialContents", {
        stablePublicSlug: "test-editorial-guide", role: "standalone", categoryId, featured: false, createdAt: 1, updatedAt: 1,
      });
      await ctx.db.insert("editorialDiscoveryLinks", {
        contentId, relationKey: "test-city-link", priority: "primary", target: { kind: "city", cityId },
        sortOrder: 1, createdAt: 1, updatedAt: 1,
      });
    });
    await expect(admin.query(queries.getGeographyUsageAdmin, { target })).resolves.toMatchObject({
      references: expect.arrayContaining([{ kind: "editorialLinks", count: 1, capped: false }]),
    });
    await expect(admin.mutation(mutations.updateCity, { cityId, status: "inactive" })).rejects.toThrow(/referenced/i);
    await expect(t.query(queries.getCityBySlug, { slug: "test-city" })).resolves.toMatchObject({ _id: cityId });

    const reviewed = await admin.mutation(mutations.createCity, {
      ...labels("casablanca"), regionId, provincePrefectureId,
    });
    await expect(admin.query(queries.getGeographyUsageAdmin, { target: { kind: "cities", id: reviewed } }))
      .resolves.toMatchObject({ protectedPublicUrl: true });
    await expect(admin.mutation(mutations.updateCity, { cityId: reviewed, status: "inactive" })).rejects.toThrow(/protected public/i);
    await expect(t.query(queries.getCityBySlug, { slug: "casablanca" })).resolves.toMatchObject({ _id: reviewed });
  });
});

const EXPECTED_PROVINCE_COUNTS_BY_REGION = {
  "casablanca-settat": 9,
  "rabat-sale-kenitra": 7,
  "marrakech-safi": 8,
  "souss-massa": 6,
  "tanger-tetouan-al-hoceima": 8,
  "fes-meknes": 9,
  oriental: 8,
  "beni-mellal-khenifra": 5,
  "draa-tafilalet": 5,
  "guelmim-oued-noun": 4,
  "laayoune-sakia-el-hamra": 4,
  "dakhla-oued-ed-dahab": 2,
} as const;

const SOUSS_MASSA_PROVINCE_SLUGS = [
  "agadir-ida-ou-tanane",
  "inezgane-ait-melloul",
  "chtouka-ait-baha",
  "taroudannt",
  "tiznit",
  "tata",
] as const;

describe("Morocco reviewed geography dataset", () => {
  it("contains all 12 official Moroccan regions and preserves existing slugs", () => {
    expect(REVIEWED_REGIONS).toHaveLength(12);

    const regionSlugs = REVIEWED_REGIONS.map((region) => region.slug);
    expect(new Set(regionSlugs).size).toBe(12);
    for (const region of REVIEWED_REGIONS) {
      expect(isValidSlug(region.slug)).toBe(true);
      expect(region.nameFr.trim().length).toBeGreaterThan(0);
      expect(region.nameAr.trim().length).toBeGreaterThan(0);
      expect(region.nameEn.trim().length).toBeGreaterThan(0);
    }

    expect(regionSlugs).toEqual(
      expect.arrayContaining([
        "casablanca-settat",
        "rabat-sale-kenitra",
        "marrakech-safi",
        "souss-massa",
        "tanger-tetouan-al-hoceima",
        "fes-meknes",
        "oriental",
        "beni-mellal-khenifra",
        "draa-tafilalet",
        "guelmim-oued-noun",
        "laayoune-sakia-el-hamra",
        "dakhla-oued-ed-dahab",
      ]),
    );
  });

  it("contains all 75 provinces and prefectures (13 prefectures, 62 provinces)", () => {
    expect(REVIEWED_PROVINCES_PREFECTURES).toHaveLength(75);

    const prefectures = REVIEWED_PROVINCES_PREFECTURES.filter(
      (entry) => entry.type === "prefecture",
    );
    const provinces = REVIEWED_PROVINCES_PREFECTURES.filter(
      (entry) => entry.type === "province",
    );
    expect(prefectures).toHaveLength(13);
    expect(provinces).toHaveLength(62);

    const regionSlugs = new Set<string>(
      REVIEWED_REGIONS.map((region) => region.slug),
    );
    const provinceSlugs = REVIEWED_PROVINCES_PREFECTURES.map(
      (entry) => entry.slug,
    );
    expect(new Set(provinceSlugs).size).toBe(75);

    const countsByRegion = new Map<string, number>();
    for (const entry of REVIEWED_PROVINCES_PREFECTURES) {
      expect(isValidSlug(entry.slug)).toBe(true);
      expect(regionSlugs.has(entry.regionSlug)).toBe(true);
      expect(entry.nameFr.trim().length).toBeGreaterThan(0);
      expect(entry.nameAr.trim().length).toBeGreaterThan(0);
      expect(entry.nameEn.trim().length).toBeGreaterThan(0);
      countsByRegion.set(
        entry.regionSlug,
        (countsByRegion.get(entry.regionSlug) ?? 0) + 1,
      );
    }

    for (const [regionSlug, expectedCount] of Object.entries(
      EXPECTED_PROVINCE_COUNTS_BY_REGION,
    )) {
      expect(countsByRegion.get(regionSlug)).toBe(expectedCount);
    }

    expect(provinceSlugs).toEqual(
      expect.arrayContaining([
        "casablanca",
        "rabat",
        "marrakech",
        "agadir-ida-ou-tanane",
        "tanger-assilah",
        "fes",
      ]),
    );

    const soussMassaProvinces = REVIEWED_PROVINCES_PREFECTURES.filter(
      (entry) => entry.regionSlug === "souss-massa",
    ).map((entry) => entry.slug);
    expect(soussMassaProvinces).toEqual([...SOUSS_MASSA_PROVINCE_SLUGS]);
  });

  it("covers every province and prefecture with at least one valid unique city", () => {
    expect(REVIEWED_CITIES.length).toBeGreaterThanOrEqual(75);
    expect(REVIEWED_CITIES.length).toBeLessThan(512);

    const provinceRegionBySlug = new Map<string, string>(
      REVIEWED_PROVINCES_PREFECTURES.map((entry) => [
        entry.slug,
        entry.regionSlug,
      ]),
    );
    const citySlugs = REVIEWED_CITIES.map((city) => city.slug);
    expect(new Set(citySlugs).size).toBe(REVIEWED_CITIES.length);

    const cityCountByProvince = new Map<string, number>();
    for (const city of REVIEWED_CITIES) {
      expect(isValidSlug(city.slug)).toBe(true);
      expect(provinceRegionBySlug.get(city.provincePrefectureSlug)).toBe(
        city.regionSlug,
      );
      expect(city.nameFr.trim().length).toBeGreaterThan(0);
      expect(city.nameAr.trim().length).toBeGreaterThan(0);
      expect(city.nameEn.trim().length).toBeGreaterThan(0);
      cityCountByProvince.set(
        city.provincePrefectureSlug,
        (cityCountByProvince.get(city.provincePrefectureSlug) ?? 0) + 1,
      );
    }

    for (const province of REVIEWED_PROVINCES_PREFECTURES) {
      expect(
        cityCountByProvince.get(province.slug) ?? 0,
        `Province ${province.slug} must have at least one city`,
      ).toBeGreaterThanOrEqual(1);
    }

    expect(REVIEWED_CITIES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slug: "casablanca", nameEn: "Casablanca" }),
        expect.objectContaining({ slug: "rabat", nameEn: "Rabat" }),
        expect.objectContaining({ slug: "marrakech", nameEn: "Marrakech" }),
        expect.objectContaining({ slug: "agadir", nameEn: "Agadir" }),
        expect.objectContaining({ slug: "tanger", nameEn: "Tangier" }),
        expect.objectContaining({ slug: "fes", nameEn: "Fez" }),
      ]),
    );
  });
});

describe("Morocco geography seeding and queries", () => {
  it("seeds all regions, provinces/prefectures, and cities idempotently without duplicates", async () => {
    const t = createConvexTest(schema);

    const first = await t.mutation(internal.geography.seed.seedGeography, {});
    expect(first).toEqual({
      regions: { created: 12, updated: 0, skipped: 0 },
      provincesPrefectures: { created: 75, updated: 0, skipped: 0 },
      cities: { created: REVIEWED_CITIES.length, updated: 0, skipped: 0 },
    });

    const second = await t.mutation(internal.geography.seed.seedGeography, {});
    expect(second).toEqual({
      regions: { created: 0, updated: 0, skipped: 12 },
      provincesPrefectures: { created: 0, updated: 0, skipped: 75 },
      cities: { created: 0, updated: 0, skipped: REVIEWED_CITIES.length },
    });

    const counts = await t.run(async (ctx) => {
      const [regions, provincesPrefectures, cities] = await Promise.all([
        ctx.db.query("regions").collect(),
        ctx.db.query("provincesPrefectures").collect(),
        ctx.db.query("cities").collect(),
      ]);
      return {
        regions: regions.length,
        provincesPrefectures: provincesPrefectures.length,
        cities: cities.length,
      };
    });

    expect(counts).toEqual({
      regions: 12,
      provincesPrefectures: 75,
      cities: REVIEWED_CITIES.length,
    });
  });

  it("returns all 6 Souss-Massa provinces/prefectures and active cities for every province/prefecture", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.geography.seed.seedGeography, {});

    const activeRegions = await t.query(api.geography.queries.listActiveRegions, {});
    expect(activeRegions).toHaveLength(12);

    const soussMassa = await t.query(api.geography.queries.getRegionBySlug, {
      slug: "souss-massa",
    });
    expect(soussMassa).not.toBeNull();
    if (!soussMassa) throw new Error("Expected souss-massa region");

    const soussMassaProvinces = await t.query(
      api.geography.queries.listProvincesByRegion,
      {
        regionId: soussMassa._id,
        paginationOpts: { numItems: 100, cursor: null },
      },
    );
    expect(soussMassaProvinces.isDone).toBe(true);
    expect(soussMassaProvinces.page).toHaveLength(6);
    expect(soussMassaProvinces.page.map((entry) => entry.slug).sort()).toEqual(
      [...SOUSS_MASSA_PROVINCE_SLUGS].sort(),
    );

    const allProvinces = await Promise.all(
      activeRegions.map((region) =>
        t.query(api.geography.queries.listProvincesByRegion, {
          regionId: region._id,
          paginationOpts: { numItems: 100, cursor: null },
        }),
      ),
    );
    const flatProvinces = allProvinces.flatMap((result) => {
      expect(result.isDone).toBe(true);
      return result.page;
    });
    expect(flatProvinces).toHaveLength(75);

    const citiesByProvince = await Promise.all(
      flatProvinces.map((province) =>
        t.query(api.geography.queries.listCitiesByProvincePrefecture, {
          provincePrefectureId: province._id,
          paginationOpts: { numItems: 100, cursor: null },
        }),
      ),
    );
    for (const [index, result] of citiesByProvince.entries()) {
      expect(result.isDone).toBe(true);
      expect(
        result.page.length,
        `Seeded province ${flatProvinces[index]?.slug} must have at least one active city`,
      ).toBeGreaterThanOrEqual(1);
    }

    const activeCities = await t.query(api.geography.queries.listActiveCities, {});
    expect(activeCities).toHaveLength(REVIEWED_CITIES.length);
  });

  it("syncReviewedCatalogs upgrades partial pre-existing geography without overwriting admin edits", async () => {
    const t = createConvexTest(schema);
    await t.run(async (ctx) => {
      const soussId = await ctx.db.insert("regions", {
        slug: "souss-massa",
        nameFr: "Souss-Massa",
        nameAr: "سوس-ماسة",
        nameEn: "Souss-Massa Custom",
        status: "active",
        sortOrder: 40,
        updatedAt: 1,
      });
      const agadirPrefId = await ctx.db.insert("provincesPrefectures", {
        regionId: soussId,
        type: "prefecture",
        slug: "agadir-ida-ou-tanane",
        nameFr: "Agadir-Ida-Ou-Tanane",
        nameAr: "أكادير إداوتنان",
        nameEn: "Agadir-Ida-Ou-Tanane",
        status: "active",
        sortOrder: 40,
        updatedAt: 1,
      });
      await ctx.db.insert("cities", {
        regionId: soussId,
        provincePrefectureId: agadirPrefId,
        slug: "agadir",
        nameFr: "Agadir",
        nameAr: "أكادير",
        nameEn: "Agadir Ocean",
        status: "active",
        sortOrder: 40,
        updatedAt: 1,
      });
    });

    const synced = await t.action(
      internal.catalogs.sync.syncReviewedCatalogs,
      {},
    );
    expect(synced.geography.regions).toEqual({
      created: 11,
      updated: 0,
      skipped: 1,
    });
    expect(synced.geography.provincesPrefectures).toEqual({
      created: 74,
      updated: 0,
      skipped: 1,
    });
    expect(synced.geography.cities).toEqual({
      created: REVIEWED_CITIES.length - 1,
      updated: 0,
      skipped: 1,
    });
    expect(synced.languages.created).toBe(13);

    const souss = await t.query(api.geography.queries.getRegionBySlug, {
      slug: "souss-massa",
    });
    expect(souss?.nameEn).toBe("Souss-Massa Custom");

    const agadir = await t.query(api.geography.queries.getCityBySlug, {
      slug: "agadir",
    });
    expect(agadir?.nameEn).toBe("Agadir Ocean");

    if (!souss) throw new Error("Expected souss-massa region");
    const provinces = await t.query(
      api.geography.queries.listProvincesByRegion,
      {
        regionId: souss._id,
        paginationOpts: { numItems: 100, cursor: null },
      },
    );
    expect(provinces.page).toHaveLength(6);
  });
});
