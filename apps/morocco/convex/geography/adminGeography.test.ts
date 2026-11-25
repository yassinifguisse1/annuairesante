import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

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
