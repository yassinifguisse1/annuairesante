/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { jpegHeader, pngHeader, webpLossyHeader } from "../../lib/image-fixtures";
import type { OpeningHours } from "../../lib/opening-hours";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { UNATTACHED_UPLOAD_RETENTION_MS } from "../verification/helpers";
import { MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR } from "./helpers";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>;
type Target = { kind: "professional"; professionalId: Id<"professionals"> } | { kind: "company"; companyId: Id<"companies"> };

const HOUR = 60 * 60 * 1000;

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
  await t.mutation(internal.geography.seed.seedGeography, {});
  const owner = await createUser(t, "owner@example.ma");
  const outsider = await createUser(t, "outsider@example.ma");
  const admin = await createUser(t, "admin@example.ma");
  await grant(t, admin.countryUser._id, ["professionals.manage", "companies.manage"]);
  const professionalId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("professionals", {
      slug: "dr-amina", displayName: "Dr Amina Alaoui", profileStatus: "published",
      verificationStatus: "professional_verified", publishedAt: Date.now(), updatedAt: Date.now(),
    });
    await ctx.db.insert("professionalMembers", {
      professionalId: id, countryUserId: owner.countryUser._id, role: "owner", status: "active", updatedAt: Date.now(),
    });
    return id;
  });
  const companyId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("companies", {
      slug: "medica", displayName: "Medica", profileStatus: "published",
      verificationStatus: "company_verified", publishedAt: Date.now(), updatedAt: Date.now(),
    });
    await ctx.db.insert("companyMembers", {
      companyId: id, countryUserId: owner.countryUser._id, role: "owner", status: "active", updatedAt: Date.now(),
    });
    return id;
  });
  const professional: Target = { kind: "professional", professionalId };
  const company: Target = { kind: "company", companyId };
  return { t, owner, outsider, admin, professionalId, companyId, professional, company };
}

async function settle(t: TestBackend) {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
}

async function upload(t: TestBackend, user: TestUser, target: Target, bytes: Uint8Array, type = "image/png") {
  await user.authenticated.mutation(api.listingMedia.mutations.generateProfileImageUploadUrl, { target });
  const storageId = await t.run((ctx) => ctx.storage.store(new Blob([bytes as BlobPart], { type })));
  return storageId;
}

function blobExists(t: TestBackend, storageId: Id<"_storage">) {
  return t.run(async (ctx) => (await ctx.db.system.get(storageId)) !== null);
}

function mediaEvents(t: TestBackend, professionalId: Id<"professionals">) {
  return t.run((ctx) => ctx.db.query("listingMediaEvents")
    .withIndex("by_professional_and_created", (q) => q.eq("professionalId", professionalId)).collect());
}

async function issuesOf(t: TestBackend, professionalId: Id<"professionals">) {
  const rows = await t.run((ctx) => ctx.db.query("listingQualityIssues").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).collect());
  return rows.map((row) => row.issue);
}

describe("profile image upload", () => {
  it("validates bytes, attaches the image, replaces it and deletes the old blob", async () => {
    const { t, owner, professional, professionalId } = await setup();
    const first = await upload(t, owner, professional, pngHeader(400, 300));
    await owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId: first });

    const stored = await t.run(async (ctx) => (await ctx.db.get("professionals", professionalId))!);
    expect(stored.profileImage).toMatchObject({ storageId: first, contentType: "image/png", width: 400, height: 300 });
    // The image is presentation, not identity: verification is unchanged.
    expect(stored.verificationStatus).toBe("professional_verified");

    const card = await t.query(api.professionals.queries.getPublishedProfessionalCardBySlug, { slug: "dr-amina", locale: "fr" });
    expect(card?.profileImage).toMatchObject({ width: 400, height: 300, url: expect.any(String) });

    const second = await upload(t, owner, professional, jpegHeader(800, 800), "image/jpeg");
    await owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId: second });
    expect(await blobExists(t, first)).toBe(false);
    expect(await blobExists(t, second)).toBe(true);
    expect((await mediaEvents(t, professionalId)).map((event) => [event.action, event.actorKind])).toEqual([
      ["set", "provider"],
      ["replaced", "provider"],
    ]);
  });

  it("accepts WebP logos for companies", async () => {
    const { t, owner, company, companyId } = await setup();
    const storageId = await upload(t, owner, company, webpLossyHeader(512, 256), "image/webp");
    await owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: company, storageId });
    const stored = await t.run(async (ctx) => (await ctx.db.get("companies", companyId))!);
    expect(stored.profileImage?.contentType).toBe("image/webp");
    expect(stored.verificationStatus).toBe("company_verified");
  });

  it("refuses SVG, mislabelled, tiny and oversized files and deletes them", async () => {
    const { t, owner, professional, professionalId } = await setup();
    const cases: [Uint8Array, string, string][] = [
      [new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'), "image/svg+xml", "PROFILE_IMAGE_INVALID_TYPE"],
      [new TextEncoder().encode("not really a png"), "image/png", "PROFILE_IMAGE_INVALID_TYPE"],
      [pngHeader(32, 32), "image/png", "PROFILE_IMAGE_INVALID_DIMENSIONS"],
      [pngHeader(7000, 100), "image/png", "PROFILE_IMAGE_INVALID_DIMENSIONS"],
    ];
    for (const [bytes, type, code] of cases) {
      const storageId = await upload(t, owner, professional, bytes, type);
      await expect(owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId }))
        .rejects.toThrow(code);
      expect(await blobExists(t, storageId)).toBe(false);
    }
    const huge = new Uint8Array(5 * 1024 * 1024 + 1);
    huge.set(pngHeader(400, 400));
    const storageId = await upload(t, owner, professional, huge);
    await expect(owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId }))
      .rejects.toThrow("PROFILE_IMAGE_TOO_LARGE");
    expect(await blobExists(t, storageId)).toBe(false);
    const stored = await t.run(async (ctx) => (await ctx.db.get("professionals", professionalId))!);
    expect(stored.profileImage).toBeUndefined();
  });

  it("limits upload URLs per account per hour", async () => {
    const { t, owner, professional } = await setup();
    for (let index = 0; index < MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR; index += 1) {
      await owner.authenticated.mutation(api.listingMedia.mutations.generateProfileImageUploadUrl, { target: professional });
    }
    await expect(owner.authenticated.mutation(api.listingMedia.mutations.generateProfileImageUploadUrl, { target: professional }))
      .rejects.toThrow("PROFILE_IMAGE_RATE_LIMITED");
    vi.setSystemTime(Date.now() + HOUR + 1);
    await expect(owner.authenticated.mutation(api.listingMedia.mutations.generateProfileImageUploadUrl, { target: professional }))
      .resolves.toEqual(expect.any(String));
    void t;
  });
});

describe("profile image permissions", () => {
  it("refuses outsiders and blobs uploaded for another listing, without deleting them", async () => {
    const { t, owner, outsider, professional, company } = await setup();
    await expect(outsider.authenticated.mutation(api.listingMedia.mutations.generateProfileImageUploadUrl, { target: professional }))
      .rejects.toThrow();

    const ownersBlob = await upload(t, owner, professional, pngHeader(300, 300));
    await expect(outsider.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId: ownersBlob }))
      .rejects.toThrow();
    // A grant minted for the Company does not cover the Professional.
    const companyBlob = await upload(t, owner, company, pngHeader(300, 300));
    await t.run(async (ctx) => {
      const grants = await ctx.db.query("profileImageUploadGrants").collect();
      for (const row of grants) if (row.target.kind === "professional") await ctx.db.patch("profileImageUploadGrants", row._id, { consumedStorageId: ownersBlob });
    });
    await expect(owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId: companyBlob }))
      .rejects.toThrow("not uploaded for this listing");
    expect(await blobExists(t, ownersBlob)).toBe(true);
    expect(await blobExists(t, companyBlob)).toBe(true);
    await expect(outsider.authenticated.mutation(api.listingMedia.mutations.removeProfileImage, { target: professional }))
      .rejects.toThrow();
  });

  it("lets an administrator set and remove the image, recorded in the listing history", async () => {
    const { t, owner, admin, professional, professionalId } = await setup();
    const storageId = await upload(t, owner, professional, pngHeader(300, 300));
    await owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId });

    await admin.authenticated.mutation(api.listingMedia.mutations.removeProfileImage, { target: professional });
    expect(await blobExists(t, storageId)).toBe(false);
    const stored = await t.run(async (ctx) => (await ctx.db.get("professionals", professionalId))!);
    expect(stored.profileImage).toBeUndefined();
    expect(stored.verificationStatus).toBe("professional_verified");

    const history = await admin.authenticated.query(api.professionals.queries.listProfessionalHistoryAdmin, {
      professionalId, kind: "media", paginationOpts: { numItems: 10, cursor: null },
    });
    expect(history.page.map((row) => row.kind === "media" && [row.action, row.actorKind])).toEqual([
      ["removed", "administrator"],
      ["set", "provider"],
    ]);

    const adminBlob = await upload(t, admin, professional, pngHeader(300, 300));
    await admin.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId: adminBlob });
    expect((await mediaEvents(t, professionalId)).at(-1)).toMatchObject({ action: "set", actorKind: "administrator" });
  });
});

describe("unattached upload sweep", () => {
  it("deletes abandoned profile image uploads but keeps attached images", async () => {
    const { t, owner, professional } = await setup();
    const attached = await upload(t, owner, professional, pngHeader(300, 300));
    await owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId: attached });
    const abandoned = await upload(t, owner, professional, pngHeader(300, 300));

    vi.setSystemTime(Date.now() + UNATTACHED_UPLOAD_RETENTION_MS + HOUR);
    await t.mutation(internal.verification.cleanup.sweepUnattachedVerificationUploads, {});
    expect(await blobExists(t, attached)).toBe(true);
    expect(await blobExists(t, abandoned)).toBe(false);
  });
});

const splitWeek: OpeningHours = {
  weekly: {
    mon: { kind: "intervals", intervals: [{ start: 900, end: 1140 }, { start: 540, end: 750 }] },
    tue: { kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] },
    wed: { kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] },
    thu: { kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] },
    fri: { kind: "intervals", intervals: [{ start: 540, end: 720 }, { start: 870, end: 1140 }] },
    sat: { kind: "intervals", intervals: [{ start: 540, end: 780 }] },
    sun: { kind: "closed" },
  },
  noteFr: "  Fermé les   jours fériés ",
};

async function addLocation(t: TestBackend, professionalId: Id<"professionals">, isPrimary = true) {
  return await t.run(async (ctx) => {
    const city = (await ctx.db.query("cities").withIndex("by_slug", (q) => q.eq("slug", "casablanca")).first())!;
    const locationId = await ctx.db.insert("locations", {
      regionId: city.regionId, provincePrefectureId: city.provincePrefectureId, cityId: city._id,
      addressLine1: "12 Bd Anfa", status: "active", updatedAt: Date.now(),
    });
    return await ctx.db.insert("professionalLocations", {
      professionalId, locationId, isPrimary, status: "active", updatedAt: Date.now(),
    });
  });
}

describe("opening hours", () => {
  it("stores normalized default hours and shows them publicly", async () => {
    const { t, owner, professional, professionalId } = await setup();
    await owner.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
      target: professional, place: { kind: "listing" }, hours: splitWeek,
    });
    const stored = await t.run(async (ctx) => (await ctx.db.get("professionals", professionalId))!);
    expect(stored.openingHours?.weekly.mon).toEqual({ kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] });
    expect(stored.openingHours?.noteFr).toBe("Fermé les jours fériés");
    expect(stored.verificationStatus).toBe("professional_verified");

    const profile = await t.query(api.professionals.queries.getPublishedProfessionalBySlug, { slug: "dr-amina", locale: "en" });
    expect(profile?.openingHours?.weekly.sun).toEqual({ kind: "closed" });
    // No English note: falls back to French.
    expect(profile?.openingHours?.note).toBe("Fermé les jours fériés");
  });

  it("rejects overlaps, more than four ranges and ranges past midnight", async () => {
    const { owner, professional } = await setup();
    const bad: OpeningHours["weekly"]["mon"][] = [
      { kind: "intervals", intervals: [{ start: 540, end: 780 }, { start: 720, end: 900 }] },
      { kind: "intervals", intervals: [0, 1, 2, 3, 4].map((hour) => ({ start: hour * 120, end: hour * 120 + 60 })) },
      { kind: "intervals", intervals: [{ start: 1200, end: 120 }] },
      { kind: "intervals", intervals: [] },
    ];
    for (const mon of bad) {
      await expect(owner.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
        target: professional, place: { kind: "listing" }, hours: { weekly: { ...splitWeek.weekly, mon } },
      })).rejects.toThrow("OPENING_HOURS_INVALID");
    }
  });

  it("lets a location override the default and refuses another listing's location", async () => {
    const { t, owner, outsider, professional, professionalId } = await setup();
    const locationId = await addLocation(t, professionalId);
    await owner.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
      target: professional, place: { kind: "listing" }, hours: splitWeek,
    });
    let profile = await t.query(api.professionals.queries.getPublishedProfessionalBySlug, { slug: "dr-amina", locale: "fr" });
    // Without its own hours, the location shows the default.
    expect(profile?.locations[0]?.openingHours?.weekly.sat).toEqual(splitWeek.weekly.sat);

    const allDay: OpeningHours = { weekly: { ...splitWeek.weekly, sat: { kind: "open24h" } } };
    await owner.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
      target: professional, place: { kind: "professionalLocation", id: locationId }, hours: allDay,
    });
    profile = await t.query(api.professionals.queries.getPublishedProfessionalBySlug, { slug: "dr-amina", locale: "fr" });
    expect(profile?.locations[0]?.openingHours?.weekly.sat).toEqual({ kind: "open24h" });
    const card = await t.query(api.professionals.queries.getPublishedProfessionalCardBySlug, { slug: "dr-amina", locale: "fr" });
    expect(card?.openingHours?.weekly.sat).toEqual({ kind: "open24h" });

    const managed = await owner.authenticated.query(api.openingHours.queries.getManagedOpeningHours, { target: professional });
    expect(managed?.places).toHaveLength(1);
    expect(await outsider.authenticated.query(api.openingHours.queries.getManagedOpeningHours, { target: professional })).toBeNull();
    await expect(outsider.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
      target: professional, place: { kind: "listing" }, hours: splitWeek,
    })).rejects.toThrow();

    const other = await t.run((ctx) => ctx.db.insert("professionals", {
      slug: "dr-other", displayName: "Dr Other", profileStatus: "draft", verificationStatus: "unverified", updatedAt: Date.now(),
    }));
    const foreignLocation = await addLocation(t, other);
    await expect(owner.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
      target: professional, place: { kind: "professionalLocation", id: foreignLocation }, hours: splitWeek,
    })).rejects.toThrow("OPENING_HOURS_PLACE_NOT_FOUND");
  });
});

describe("presentation quality issues", () => {
  it("flags missing photo and hours, and clears them as they are added", async () => {
    const { t, owner, professional, professionalId } = await setup();
    await t.mutation(internal.listingQuality.refresh.refreshListingQuality, { ref: { kind: "professional", id: professionalId }, cascade: false });
    expect(await issuesOf(t, professionalId)).toEqual(expect.arrayContaining(["missing_profile_image", "missing_opening_hours"]));
    // Recommended only: never part of "published but incomplete" on their own.
    expect(await owner.authenticated.query(api.listingMedia.queries.getListingPresentationStatus, { target: professional }))
      .toEqual({ hasProfileImage: false, hasOpeningHours: false });

    const storageId = await upload(t, owner, professional, pngHeader(300, 300));
    await owner.authenticated.action(api.listingMedia.actions.setProfileImage, { target: professional, storageId });
    // Hours only on a location also count.
    const locationId = await addLocation(t, professionalId);
    await owner.authenticated.mutation(api.openingHours.mutations.setOpeningHours, {
      target: professional, place: { kind: "professionalLocation", id: locationId }, hours: splitWeek,
    });
    await settle(t);
    const issues = await issuesOf(t, professionalId);
    expect(issues).not.toContain("missing_profile_image");
    expect(issues).not.toContain("missing_opening_hours");

    await owner.authenticated.mutation(api.listingMedia.mutations.removeProfileImage, { target: professional });
    await settle(t);
    expect(await issuesOf(t, professionalId)).toContain("missing_profile_image");
  });
});

describe("CSV import opening hours", () => {
  it("stores the opening_hours column as the listing default hours", async () => {
    const { t, admin } = await setup();
    await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
    await grant(t, admin.countryUser._id, ["professionals.publish"]);
    const batchId = await admin.authenticated.mutation(api.listingImports.mutations.startListingImport, {
      kind: "professional", fileName: "hours.csv", totalRows: 1,
    });
    await admin.authenticated.mutation(api.listingImports.mutations.importListingRows, {
      batchId,
      rows: [{
        rowNumber: 2,
        values: {
          slug: "dr-hours", display_name: "Dr Hours", profession: "medecin", city: "casablanca",
          opening_hours: "mon-fri 09:00-12:30,15:00-19:00; sat 09:00-13:00; sun closed",
        },
      }],
    });
    const imported = await t.run((ctx) => ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", "dr-hours")).unique());
    expect(imported?.openingHours?.weekly.fri).toEqual({ kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] });
    expect(imported?.openingHours?.weekly.sun).toEqual({ kind: "closed" });
  });
});
