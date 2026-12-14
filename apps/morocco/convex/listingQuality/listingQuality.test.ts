/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const page = { numItems: 50, cursor: null };
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T09:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: email.split("@")[0] }));
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  return { authenticated, countryUser };
}

async function grant(t: TestBackend, countryUserId: Id<"countryUsers">, keys: PermissionKey[]) {
  await t.run(async (ctx) => {
    for (const key of keys) {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", key)).unique();
      if (permission === null) throw new Error(`Missing permission ${key}`);
      await ctx.db.insert("permissionAssignments", { countryUserId, permissionId: permission._id, grantedBy: countryUserId, createdAt: Date.now() });
    }
  });
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
  await t.mutation(internal.geography.seed.seedGeography, {});
  const admin = await createUser(t, "quality-admin@example.ma");
  await grant(t, admin.countryUser._id, ["professionals.manage", "professionals.publish", "companies.manage"]);
  const companyOnly = await createUser(t, "company-only@example.ma");
  await grant(t, companyOnly.countryUser._id, ["companies.manage"]);
  const outsider = await createUser(t, "outsider@example.ma");
  return { t, admin, companyOnly, outsider };
}

async function settle(t: TestBackend) {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
}

// The recommended photo and opening-hours issues are covered in listingMedia.test.ts.
const RECOMMENDED = new Set(["missing_profile_image", "missing_opening_hours"]);

async function issuesOf(t: TestBackend, professionalId: Id<"professionals">) {
  const rows = await t.run((ctx) => ctx.db.query("listingQualityIssues").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).collect());
  return rows.map((row) => row.issue).filter((issue) => !RECOMMENDED.has(issue)).sort();
}

async function importProfessionals(t: TestBackend, admin: Awaited<ReturnType<typeof createUser>>, rows: Record<string, string>[]) {
  const batchId = await admin.authenticated.mutation(api.listingImports.mutations.startListingImport, {
    kind: "professional", fileName: "q.csv", totalRows: rows.length,
  });
  await admin.authenticated.mutation(api.listingImports.mutations.importListingRows, {
    batchId,
    rows: rows.map((values, index) => ({ rowNumber: index + 2, values: { profession: "medecin", city: "casablanca", phone: "0522123456", ...values } })),
  });
  await settle(t);
  return await t.run(async (ctx) => Object.fromEntries(await Promise.all(rows.map(async (row) => [
    row.slug!,
    (await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", row.slug!)).unique())!._id,
  ])))) as Record<string, Id<"professionals">>;
}

describe("listing quality maintenance", () => {
  it("flags a new bare draft and clears issues as listing writes fill it in", async () => {
    const { t, admin } = await setup();
    const professionalId = await admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
      slug: "dr-bare", displayName: "Dr Bare",
    });
    await settle(t);
    expect(await issuesOf(t, professionalId)).toEqual(["missing_description", "missing_location", "missing_primary_taxonomy", "no_contact"]);

    await admin.authenticated.mutation(api.professionals.contacts.addContactMethod, {
      professionalId, type: "phone", value: "+212522000000", isPublic: true,
    });
    await admin.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, { professionalId, bioFr: "Une bio." });
    await settle(t);
    expect(await issuesOf(t, professionalId)).toEqual(["missing_location", "missing_primary_taxonomy"]);
  });

  it("flags possible duplicates by normalized name and city on both listings and clears them on rename", async () => {
    const { t, admin } = await setup();
    const ids = await importProfessionals(t, admin, [
      { slug: "dr-twin-a", display_name: "Dr Samir Idrissi", bio_fr: "Bio" },
      { slug: "dr-twin-b", display_name: "samir IDRISSI", bio_fr: "Bio" },
      { slug: "dr-elsewhere", display_name: "Samir Idrissi", city: "rabat", bio_fr: "Bio" },
    ]);
    expect(await issuesOf(t, ids["dr-twin-a"]!)).toEqual(["possible_duplicate"]);
    expect(await issuesOf(t, ids["dr-twin-b"]!)).toEqual(["possible_duplicate"]);
    expect(await issuesOf(t, ids["dr-elsewhere"]!)).toEqual([]);

    await admin.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId: ids["dr-twin-b"]!, displayName: "Dr Samira Idrissi",
    });
    await settle(t);
    expect(await issuesOf(t, ids["dr-twin-a"]!)).toEqual([]);
    expect(await issuesOf(t, ids["dr-twin-b"]!)).toEqual([]);
  });

  it("flags published listings missing required fields and drops archived listings", async () => {
    const { t, admin } = await setup();
    const professionalId = await t.run((ctx) => ctx.db.insert("professionals", {
      slug: "dr-published-bare", displayName: "Dr Published", bioFr: "Bio", profileStatus: "published",
      verificationStatus: "unverified", publishedAt: Date.now(), updatedAt: Date.now(),
    }));
    await t.mutation(internal.listingQuality.refresh.refreshListingQuality, { ref: { kind: "professional", id: professionalId }, cascade: true });
    expect(await issuesOf(t, professionalId)).toEqual(["missing_location", "missing_primary_taxonomy", "no_contact", "published_incomplete"]);

    await admin.authenticated.mutation(api.professionals.mutations.archiveProfessional, { professionalId, reason: "Closed practice" });
    await settle(t);
    expect(await issuesOf(t, professionalId)).toEqual([]);
  });

  it("backfills listings written before the quality tables existed", async () => {
    const { t } = await setup();
    const [professionalId, companyId] = await t.run(async (ctx) => [
      await ctx.db.insert("professionals", { slug: "dr-legacy", displayName: "Dr Legacy", profileStatus: "draft", verificationStatus: "unverified", updatedAt: Date.now() }),
      await ctx.db.insert("companies", { slug: "legacy-co", displayName: "Legacy Co", profileStatus: "draft", verificationStatus: "unverified", updatedAt: Date.now() }),
    ] as const);
    await t.mutation(internal.listingQuality.refresh.backfillListingQuality, {});
    await settle(t);
    expect(await issuesOf(t, professionalId)).toContain("no_contact");
    const companyIssues = await t.run((ctx) => ctx.db.query("listingQualityIssues").withIndex("by_company", (q) => q.eq("companyId", companyId)).collect());
    expect(companyIssues.map((row) => row.issue)).toContain("missing_primary_taxonomy");
  });
});

describe("listing quality queries", () => {
  it("requires the manage permission of the listed kind", async () => {
    const { companyOnly, outsider } = await setup();
    await expect(outsider.authenticated.query(api.listingQuality.queries.getListingQualityOverview, {})).rejects.toThrow("FORBIDDEN");
    await expect(companyOnly.authenticated.query(api.listingQuality.queries.listListingQualityIssues, {
      issue: "no_contact", kind: "professional", paginationOpts: page,
    })).rejects.toThrow("FORBIDDEN");
    expect((await companyOnly.authenticated.query(api.listingQuality.queries.getListingQualityOverview, {})).access)
      .toEqual({ professional: false, company: true });
  });

  it("lists issues and stale published listings through indexes and counts them", async () => {
    const { t, admin } = await setup();
    await admin.authenticated.mutation(api.professionals.mutations.createProfessional, { slug: "dr-no-contact", displayName: "Dr No Contact" });
    await settle(t);
    await t.run((ctx) => ctx.db.insert("professionals", {
      slug: "dr-stale", displayName: "Dr Stale", profileStatus: "published", verificationStatus: "unverified",
      publishedAt: Date.now() - 400 * DAY, updatedAt: Date.now() - 200 * DAY,
    }));

    const noContact = await admin.authenticated.query(api.listingQuality.queries.listListingQualityIssues, {
      issue: "no_contact", kind: "professional", paginationOpts: page,
    });
    expect(noContact.page).toMatchObject([{ slug: "dr-no-contact", profileStatus: "draft" }]);

    const stale = (days: number) => admin.authenticated.query(api.listingQuality.queries.listStaleListings, { kind: "professional", days, paginationOpts: page });
    expect((await stale(180)).page.map((row) => row.slug)).toEqual(["dr-stale"]);
    expect((await stale(365)).page).toEqual([]);
    await expect(stale(7)).rejects.toThrow("INVALID_STALE_DAYS");

    const overview = await admin.authenticated.query(api.listingQuality.queries.getListingQualityOverview, {});
    expect(overview.counts.find((row) => row.view === "no_contact")).toEqual({ view: "no_contact", count: 1, capped: false });
    expect(overview.counts.find((row) => row.view === "stale")).toEqual({ view: "stale", count: 1, capped: false });
    expect(await admin.authenticated.query(api.adminOverview.queries.getOverview, {}))
      .toMatchObject({ listingQuality: expect.arrayContaining([{ view: "stale", count: 1, capped: false }]) });
  });
});
