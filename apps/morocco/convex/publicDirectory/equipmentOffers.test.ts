/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api } from "../_generated/api";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

const updatedAt = 1_800_000_000_000;
const none = {
  sale: false,
  rental: false,
  delivery: false,
  installation: false,
  maintenance: false,
};

async function setup() {
  const t = createConvexTest(schema);
  await t.run(async (ctx) => {
    const active = { status: "active" as const, updatedAt };
    const equipmentCategoryId = await ctx.db.insert("equipmentCategories", {
      key: "mobility", slug: "mobilite", nameFr: "Mobilité", nameAr: "الحركة", ...active,
    });
    const wheelchair = await ctx.db.insert("equipmentTypes", {
      equipmentCategoryId, key: "wheelchair", slug: "fauteuil-roulant", nameFr: "Fauteuil roulant", nameAr: "كرسي متحرك", ...active,
    });
    const bed = await ctx.db.insert("equipmentTypes", {
      equipmentCategoryId, key: "bed", slug: "lit-medicalise", nameFr: "Lit médicalisé", nameAr: "سرير طبي", ...active,
    });
    const company = (slug: string) =>
      ctx.db.insert("companies", {
        slug, displayName: slug, profileStatus: "published", verificationStatus: "unverified", publishedAt: updatedAt, updatedAt,
      });
    const offer = { offersSale: false, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false, ...active };
    const seller = await company("sells-wheelchairs-rents-beds");
    await ctx.db.insert("companyEquipment", { ...offer, companyId: seller, equipmentTypeId: wheelchair, offersSale: true });
    await ctx.db.insert("companyEquipment", { ...offer, companyId: seller, equipmentTypeId: bed, offersRental: true });
    const renter = await company("rents-wheelchairs");
    await ctx.db.insert("companyEquipment", { ...offer, companyId: renter, equipmentTypeId: wheelchair, offersRental: true });
    const own = await company("maintains-own-equipment");
    await ctx.db.insert("companyEquipment", { ...offer, companyId: own, name: "Fauteuil roulant", slug: "fauteuil-roulant", offersMaintenance: true });
  });
  return async (capabilities: Partial<typeof none>, equipmentTypeSlug?: string) => {
    const result = await t.query(api.publicDirectory.queries.listPublishedCompanyCards, {
      locale: "fr",
      ...(equipmentTypeSlug ? { equipmentTypeSlug } : {}),
      capabilities: { ...none, ...capabilities },
      paginationOpts: { cursor: null, numItems: 12 },
    });
    return result.page.map(({ slug }) => slug).sort();
  };
}

describe("equipment sale and rental filters", () => {
  it("match the offer on the chosen equipment, not on another item", async () => {
    const search = await setup();
    expect(await search({ rental: true }, "fauteuil-roulant")).toEqual(["rents-wheelchairs"]);
    expect(await search({ sale: true }, "fauteuil-roulant")).toEqual(["sells-wheelchairs-rents-beds"]);
    expect(await search({}, "fauteuil-roulant")).toEqual(["rents-wheelchairs", "sells-wheelchairs-rents-beds"]);
  });

  it("match any equipment when none is chosen", async () => {
    const search = await setup();
    expect(await search({ rental: true })).toEqual(["rents-wheelchairs", "sells-wheelchairs-rents-beds"]);
  });

  it("count equipment missing from the catalogue, but never as an equipment type", async () => {
    const search = await setup();
    expect(await search({ maintenance: true })).toEqual(["maintains-own-equipment"]);
    expect(await search({ maintenance: true }, "fauteuil-roulant")).toEqual([]);
  });
});
