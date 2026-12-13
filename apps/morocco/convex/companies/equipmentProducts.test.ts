/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pngHeader } from "../../lib/image-fixtures";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { UNATTACHED_UPLOAD_RETENTION_MS } from "../verification/helpers";
import { MAXIMUM_EQUIPMENT_IMAGES } from "./equipmentHelpers";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>["authenticated"];

const { equipment, equipmentImages, selfService } = api.companies;
const { queries: directory } = api.publicDirectory;
const forSale = {
  offersSale: true,
  offersRental: false,
  offersDelivery: false,
  offersInstallation: false,
  offersMaintenance: false,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T09:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: "Test" }));
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  return { authenticated, countryUser };
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const { authenticated: owner, countryUser } = await createUser(t, "owner@example.ma");
  const { authenticated: outsider } = await createUser(t, "outsider@example.ma");
  const ids = await t.run(async (ctx) => {
    const active = { status: "active" as const, updatedAt: Date.now() };
    const equipmentCategoryId = await ctx.db.insert("equipmentCategories", {
      key: "mobility", slug: "mobilite", nameFr: "Mobilité", nameAr: "الحركة", ...active,
    });
    const wheelchair = await ctx.db.insert("equipmentTypes", {
      equipmentCategoryId, key: "wheelchair", slug: "fauteuil-roulant", nameFr: "Fauteuil roulant", nameAr: "كرسي متحرك", ...active,
    });
    const companyId = await ctx.db.insert("companies", {
      slug: "medica", displayName: "Medica", profileStatus: "published",
      verificationStatus: "unverified", publishedAt: Date.now(), updatedAt: Date.now(),
    });
    await ctx.db.insert("companyMembers", {
      companyId, countryUserId: countryUser._id, role: "owner", ...active,
    });
    return { companyId, wheelchair };
  });
  const add = (details: { name?: string; salePrice?: number; rentalPrice?: number; descriptionFr?: string } = {}) =>
    owner.mutation(equipment.createCompanyEquipment, {
      companyId: ids.companyId, equipmentTypeId: ids.wheelchair, capabilities: forSale, details,
    });
  const product = (productSlug: string) =>
    t.query(directory.getPublishedProduct, { companySlug: "medica", productSlug, locale: "fr" });
  return { t, owner, outsider, add, product, ...ids };
}

async function upload(
  t: TestBackend,
  user: TestUser,
  equipmentId: Id<"companyEquipment">,
  bytes: Uint8Array = pngHeader(400, 300),
) {
  await user.mutation(equipmentImages.generateEquipmentImageUploadUrl, { equipmentId });
  return await t.run((ctx) =>
    ctx.storage.store(new Blob([bytes as BlobPart], { type: "image/png" })),
  );
}

async function addImage(t: TestBackend, user: TestUser, equipmentId: Id<"companyEquipment">) {
  const storageId = await upload(t, user, equipmentId);
  const imageId = await user.action(equipmentImages.addCompanyEquipmentImage, { equipmentId, storageId });
  return { imageId, storageId };
}

const blobExists = (t: TestBackend, storageId: Id<"_storage">) =>
  t.run(async (ctx) => (await ctx.db.system.get("_storage", storageId)) !== null);

describe("company products", () => {
  it("lists several products of one type, each with a stable page", async () => {
    const { t, owner, add, product, companyId, wheelchair } = await setup();
    const plain = await add();
    await add({ name: "  Fauteuil X200 ", salePrice: 1500.456, rentalPrice: 90, descriptionFr: "Pliant." });
    await add({ name: "Fauteuil X200" });

    expect(await product("fauteuil-roulant")).toMatchObject({
      name: "Fauteuil roulant", salePrice: null, description: null, hasOwnContent: false, images: [],
    });
    // A rental price without a rental offer is never published.
    expect(await product("fauteuil-x200")).toMatchObject({
      name: "Fauteuil X200", typeName: "Fauteuil roulant", salePrice: 1500.46, rentalPrice: null,
      description: "Pliant.", hasOwnContent: true,
    });
    expect(await product("fauteuil-x200-2")).not.toBeNull();

    await owner.mutation(equipment.updateCompanyEquipment, {
      companyId, equipmentTypeId: wheelchair, capabilities: forSale, details: { name: "Renommé" },
      equipmentId: plain.equipmentId, expectedUpdatedAt: plain.updatedAt,
    });
    expect(await product("fauteuil-roulant")).toMatchObject({ name: "Renommé" });

    const cards = await t.query(directory.listPublishedCompanyCards, {
      locale: "fr", equipmentTypeSlug: "fauteuil-roulant", paginationOpts: { cursor: null, numItems: 12 },
      capabilities: { sale: true, rental: false, delivery: false, installation: false, maintenance: false },
    });
    expect(cards.page.map(({ slug }) => slug)).toEqual(["medica"]);
    expect(cards.page[0]?.equipment).toHaveLength(1);
    const sitemap = await t.query(directory.listPublishedCompanySitemapEntries, { paginationOpts: { cursor: null, numItems: 10 } });
    expect(sitemap.page[0]?.productSlugs.sort()).toEqual(["fauteuil-roulant", "fauteuil-x200", "fauteuil-x200-2"]);
    expect(await t.query(directory.listPublishedProductsOfType, { equipmentTypeSlug: "fauteuil-roulant", locale: "fr" })).toHaveLength(3);

    await t.run((ctx) => ctx.db.patch("companies", companyId, { profileStatus: "draft" }));
    expect(await product("fauteuil-roulant")).toBeNull();
    expect(await t.query(directory.listPublishedProductsOfType, { equipmentTypeSlug: "fauteuil-roulant", locale: "fr" })).toEqual([]);
  });

  it("keeps entries saved before products existed working", async () => {
    const { t, owner, product, companyId, wheelchair } = await setup();
    const equipmentId = await t.run((ctx) => ctx.db.insert("companyEquipment", {
      companyId, equipmentTypeId: wheelchair, ...forSale, status: "active", updatedAt: 1,
    }));
    expect(await product("fauteuil-roulant")).toMatchObject({ name: "Fauteuil roulant" });
    await owner.mutation(equipment.updateCompanyEquipment, {
      companyId, equipmentId, expectedUpdatedAt: 1, equipmentTypeId: wheelchair, capabilities: forSale, details: { name: "X1" },
    });
    expect(await product("fauteuil-roulant")).toMatchObject({ name: "X1" });
  });

  it("accepts equipment missing from the catalogue, named by the company", async () => {
    const { t, owner, outsider, product, companyId, wheelchair } = await setup();
    const custom = { companyId, capabilities: forSale };
    for (const details of [{}, { name: "   " }]) {
      await expect(owner.mutation(equipment.createCompanyEquipment, { ...custom, details })).rejects.toThrow("EQUIPMENT_NAME_REQUIRED");
    }
    await expect(outsider.mutation(equipment.createCompanyEquipment, { ...custom, details: { name: "X" } })).rejects.toThrow("FORBIDDEN");

    const table = await owner.mutation(equipment.createCompanyEquipment, { ...custom, details: { name: "Table de verticalisation", salePrice: 900 } });
    // Names that give no slug of their own still get a valid, unique one.
    for (const name of ["★★★", "轮椅"]) await owner.mutation(equipment.createCompanyEquipment, { ...custom, details: { name } });
    expect(await product("table-de-verticalisation")).toMatchObject({
      key: null, slug: null, typeName: null, name: "Table de verticalisation", salePrice: 900, hasOwnContent: true,
    });
    expect(await product("materiel")).toMatchObject({ name: "★★★" });
    expect(await product("materiel-2")).toMatchObject({ name: "轮椅" });

    const workspace = await owner.query(selfService.getCompanyWorkspaceBySlug, { slug: "medica" });
    expect(workspace?.equipment[0]).toMatchObject({ productSlug: "table-de-verticalisation", nameFr: "Table de verticalisation", nameAr: "Table de verticalisation" });
    expect(workspace?.equipment[0]).not.toHaveProperty("equipmentTypeId");
    const profile = await t.query(api.companies.queries.getPublishedCompanyBySlug, { slug: "medica", locale: "ar" });
    expect(profile?.equipment.map(({ name }) => name)).toEqual(["Table de verticalisation", "★★★", "轮椅"]);
    const sitemap = async () =>
      (await t.query(directory.listPublishedCompanySitemapEntries, { paginationOpts: { cursor: null, numItems: 10 } })).page[0];
    expect(await sitemap()).toMatchObject({ equipmentTypeSlugs: [], productSlugs: ["table-de-verticalisation", "materiel", "materiel-2"] });

    // Joining and leaving the catalogue keeps the address.
    const ofType = () => t.query(directory.listPublishedProductsOfType, { equipmentTypeSlug: "fauteuil-roulant", locale: "fr" });
    expect(await ofType()).toEqual([]);
    const edit = { companyId, capabilities: forSale, equipmentId: table.equipmentId };
    const typed = await owner.mutation(equipment.updateCompanyEquipment, {
      ...edit, equipmentTypeId: wheelchair, details: {}, expectedUpdatedAt: table.updatedAt,
    });
    expect(await product("table-de-verticalisation")).toMatchObject({ name: "Fauteuil roulant", slug: "fauteuil-roulant" });
    expect(await ofType()).toHaveLength(1);
    await expect(owner.mutation(equipment.updateCompanyEquipment, {
      ...edit, details: {}, expectedUpdatedAt: typed.updatedAt,
    })).rejects.toThrow("EQUIPMENT_NAME_REQUIRED");
    await owner.mutation(equipment.updateCompanyEquipment, {
      ...edit, details: { name: "Table" }, expectedUpdatedAt: typed.updatedAt,
    });
    expect(await product("table-de-verticalisation")).toMatchObject({ name: "Table", typeName: null });
    expect(await ofType()).toEqual([]);
  });

  it("keeps the address of an entry without a slug when it leaves the catalogue", async () => {
    const { t, owner, product, companyId, wheelchair } = await setup();
    const equipmentId = await t.run((ctx) => ctx.db.insert("companyEquipment", {
      companyId, equipmentTypeId: wheelchair, ...forSale, status: "active", updatedAt: 1,
    }));
    await owner.mutation(equipment.updateCompanyEquipment, {
      companyId, equipmentId, expectedUpdatedAt: 1, capabilities: forSale, details: { name: "Trottinette médicale" },
    });
    expect(await product("fauteuil-roulant")).toMatchObject({ name: "Trottinette médicale", typeName: null });
  });

  it("still hides a product whose equipment type was disabled", async () => {
    const { t, owner, add, product, wheelchair } = await setup();
    await add({ name: "Fauteuil X200" });
    await t.run((ctx) => ctx.db.patch("equipmentTypes", wheelchair, { status: "inactive" }));
    expect(await product("fauteuil-x200")).toBeNull();
    expect((await owner.query(selfService.getCompanyWorkspaceBySlug, { slug: "medica" }))?.equipment).toEqual([]);
    expect((await t.query(api.companies.queries.getPublishedCompanyBySlug, { slug: "medica", locale: "fr" }))?.equipment).toEqual([]);
    const sitemap = await t.query(directory.listPublishedCompanySitemapEntries, { paginationOpts: { cursor: null, numItems: 10 } });
    expect(sitemap.page[0]?.productSlugs).toEqual([]);
  });

  it("refuses bad prices and other users", async () => {
    const { owner, outsider, add, companyId, wheelchair } = await setup();
    await expect(add({ salePrice: -1 })).rejects.toThrow("INVALID_EQUIPMENT_PRICE");
    const { equipmentId } = await add();
    await expect(outsider.mutation(equipmentImages.generateEquipmentImageUploadUrl, { equipmentId })).rejects.toThrow("FORBIDDEN");
    await expect(outsider.mutation(equipmentImages.arrangeCompanyEquipmentImages, { equipmentId, imageIds: [] })).rejects.toThrow("FORBIDDEN");
    await expect(outsider.query(equipmentImages.listCompanyEquipmentImages, { equipmentId })).rejects.toThrow("FORBIDDEN");
    await owner.mutation(equipment.archiveCompanyEquipment, { companyId, equipmentId });
    await expect(owner.mutation(equipment.updateCompanyEquipment, {
      companyId, equipmentId, expectedUpdatedAt: 0, equipmentTypeId: wheelchair, capabilities: forSale, details: {},
    })).rejects.toThrow("SETTINGS_ENTRY_CHANGED");
  });
});

describe("product photos", () => {
  it("adds, orders and deletes photos, and removes them with the product", async () => {
    const { t, owner, add, product, companyId } = await setup();
    const { equipmentId } = await add();
    const first = await addImage(t, owner, equipmentId);
    const second = await addImage(t, owner, equipmentId);
    const third = await addImage(t, owner, equipmentId);
    await owner.mutation(equipmentImages.arrangeCompanyEquipmentImages, {
      equipmentId, imageIds: [third.imageId, first.imageId],
    });
    const listed = await owner.query(equipmentImages.listCompanyEquipmentImages, { equipmentId });
    expect(listed.map(({ imageId }) => imageId)).toEqual([third.imageId, first.imageId]);
    expect(await blobExists(t, second.storageId)).toBe(false);
    const page = await product("fauteuil-roulant");
    expect(page?.images).toHaveLength(2);
    expect(page?.image).toEqual(page?.images[0]);
    const workspace = await owner.query(selfService.getCompanyWorkspaceBySlug, { slug: "medica" });
    expect(workspace?.equipment[0]?.image).toEqual(page?.images[0]);

    await owner.mutation(equipment.archiveCompanyEquipment, { companyId, equipmentId });
    expect(await blobExists(t, first.storageId)).toBe(false);
    expect(await blobExists(t, third.storageId)).toBe(false);
  });

  it("are deleted with a draft company", async () => {
    const { t, owner, add, companyId } = await setup();
    await t.run((ctx) => ctx.db.replace("companies", companyId, {
      slug: "medica", displayName: "Medica", profileStatus: "draft", verificationStatus: "unverified", updatedAt: Date.now(),
    }));
    const { equipmentId } = await add();
    const { storageId } = await addImage(t, owner, equipmentId);
    await owner.mutation(api.companies.listingControl.deleteMyDraftCompany, { companyId });
    expect(await blobExists(t, storageId)).toBe(false);
    expect(await t.run((ctx) => ctx.db.query("companyEquipmentImages").collect())).toEqual([]);
  });

  it("checks the bytes, the uploader's grant and the limit", async () => {
    const { t, owner, add } = await setup();
    const { equipmentId } = await add();
    const fake = await upload(t, owner, equipmentId, new TextEncoder().encode("<svg/>"));
    await expect(owner.action(equipmentImages.addCompanyEquipmentImage, { equipmentId, storageId: fake })).rejects.toThrow("PROFILE_IMAGE_INVALID_TYPE");
    expect(await blobExists(t, fake)).toBe(false);

    const foreign = await t.run((ctx) => ctx.storage.store(new Blob([pngHeader(400, 300) as BlobPart], { type: "image/png" })));
    await expect(owner.action(equipmentImages.addCompanyEquipmentImage, { equipmentId, storageId: foreign })).rejects.toThrow("PROFILE_IMAGE_UPLOAD_NOT_FOUND");
    expect(await blobExists(t, foreign)).toBe(true);

    const used = await addImage(t, owner, equipmentId);
    const other = await add();
    await owner.mutation(equipmentImages.generateEquipmentImageUploadUrl, { equipmentId: other.equipmentId });
    await expect(owner.action(equipmentImages.addCompanyEquipmentImage, { equipmentId: other.equipmentId, storageId: used.storageId })).rejects.toThrow("INVALID_EVIDENCE_FILE");

    for (let count = 1; count < MAXIMUM_EQUIPMENT_IMAGES; count += 1) await addImage(t, owner, equipmentId);
    await expect(owner.mutation(equipmentImages.generateEquipmentImageUploadUrl, { equipmentId })).rejects.toThrow("EQUIPMENT_IMAGE_LIMIT");
  });

  it("the upload sweep keeps attached photos and deletes abandoned ones", async () => {
    const { t, owner, add } = await setup();
    const { equipmentId } = await add();
    const attached = await addImage(t, owner, equipmentId);
    const abandoned = await upload(t, owner, equipmentId);
    vi.setSystemTime(Date.now() + UNATTACHED_UPLOAD_RETENTION_MS + 60_000);
    await t.mutation(internal.verification.cleanup.sweepUnattachedVerificationUploads, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await blobExists(t, attached.storageId)).toBe(true);
    expect(await blobExists(t, abandoned)).toBe(false);
  });
});
