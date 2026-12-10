/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const page = { numItems: 50, cursor: null };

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
  const importer = await createUser(t, "importer@example.ma");
  await grant(t, importer.countryUser._id, ["professionals.manage"]);
  const companyImporter = await createUser(t, "company-importer@example.ma");
  await grant(t, companyImporter.countryUser._id, ["companies.manage"]);
  const outsider = await createUser(t, "outsider@example.ma");
  return { t, importer, companyImporter, outsider };
}

function professionalRow(rowNumber: number, values: Record<string, string> = {}) {
  return {
    rowNumber,
    values: {
      slug: `dr-import-${rowNumber}`,
      display_name: `Dr Import ${rowNumber}`,
      profession: "medecin",
      specialty: "cardiologue",
      city: "casablanca",
      phone: "0522123456",
      ...values,
    },
  };
}

function codes(row: { issues: { code: string }[] }) {
  return row.issues.map((issue) => issue.code);
}

describe("listing import permissions", () => {
  it("requires the manage permission of the imported kind", async () => {
    const { importer, companyImporter, outsider } = await setup();
    const rows = [professionalRow(2)];
    await expect(outsider.authenticated.query(api.listingImports.queries.previewListingImport, { kind: "professional", rows }))
      .rejects.toThrow("FORBIDDEN");
    await expect(companyImporter.authenticated.query(api.listingImports.queries.previewListingImport, { kind: "professional", rows }))
      .rejects.toThrow("FORBIDDEN");
    await expect(importer.authenticated.mutation(api.listingImports.mutations.startListingImport, { kind: "company", fileName: "c.csv", totalRows: 1 }))
      .rejects.toThrow("FORBIDDEN");
    await expect(outsider.authenticated.query(api.listingImports.queries.getListingImportAccess, {})).rejects.toThrow("FORBIDDEN");
    expect(await importer.authenticated.query(api.listingImports.queries.getListingImportAccess, {}))
      .toEqual({ professional: true, company: false });
  });
});

describe("listing import dry run", () => {
  it("reports unknown references, taken slugs, bad phones and likely duplicates per row", async () => {
    const { t, importer } = await setup();
    await importer.authenticated.mutation(api.listingImports.mutations.startListingImport, { kind: "professional", fileName: "seed.csv", totalRows: 1 })
      .then((batchId) => importer.authenticated.mutation(api.listingImports.mutations.importListingRows, {
        batchId, rows: [professionalRow(2, { slug: "dr-existing", display_name: "Dr Amina Alaoui" })],
      }));

    const preview = await importer.authenticated.query(api.listingImports.queries.previewListingImport, {
      kind: "professional",
      rows: [
        professionalRow(2),
        professionalRow(3, { profession: "astronaute" }),
        professionalRow(4, { specialty: "reeducation-sportive" }),
        professionalRow(5, { city: "atlantis" }),
        professionalRow(6, { slug: "dr-existing" }),
        professionalRow(7, { phone: "+33612345678" }),
        professionalRow(8, { slug: "dr-import-2" }),
        professionalRow(9, { display_name: "amina ALAOUI" }),
      ],
    });
    expect(preview.rows.map((row) => [row.rowNumber, row.valid, codes(row)])).toEqual([
      [2, true, []],
      [3, false, ["unknown_profession"]],
      [4, false, ["specialty_mismatch"]],
      [5, false, ["unknown_city"]],
      [6, false, ["slug_taken"]],
      [7, false, ["foreign_phone"]],
      [8, false, ["duplicate_slug_in_file"]],
      [9, true, ["likely_duplicate"]],
    ]);
    expect(preview).toMatchObject({ validCount: 2, errorCount: 6, warningCount: 1 });
    // A dry run writes nothing.
    expect(await t.run((ctx) => ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", "dr-import-2")).first())).toBeNull();
  });

  it("rejects oversized or malformed row sets", async () => {
    const { importer } = await setup();
    await expect(importer.authenticated.query(api.listingImports.queries.previewListingImport, { kind: "professional", rows: [] }))
      .rejects.toThrow("INVALID_IMPORT_ROW_COUNT");
    await expect(importer.authenticated.query(api.listingImports.queries.previewListingImport, {
      kind: "professional", rows: [professionalRow(2), professionalRow(2)],
    })).rejects.toThrow("INVALID_IMPORT_ROW_COUNT");
  });
});

describe("listing import commit", () => {
  it("creates valid rows as member-less drafts with relations and records every outcome", async () => {
    const { t, importer } = await setup();
    const batchId = await importer.authenticated.mutation(api.listingImports.mutations.startListingImport, {
      kind: "professional", fileName: "../pros.csv", totalRows: 2,
    });
    expect(await importer.authenticated.mutation(api.listingImports.mutations.importListingRows, {
      batchId, rows: [professionalRow(2, { email: "dr@example.ma" }), professionalRow(3, { city: "atlantis" })],
    })).toEqual({ created: 1, skipped: 1 });
    await importer.authenticated.mutation(api.listingImports.mutations.finishListingImport, { batchId });

    const created = await t.run(async (ctx) => {
      const professional = (await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", "dr-import-2")).unique())!;
      const id = professional._id;
      return {
        professional,
        members: await ctx.db.query("professionalMembers").withIndex("by_professional", (q) => q.eq("professionalId", id)).collect(),
        professions: await ctx.db.query("professionalProfessions").withIndex("by_professional", (q) => q.eq("professionalId", id)).collect(),
        specialties: await ctx.db.query("professionalSpecialties").withIndex("by_professional", (q) => q.eq("professionalId", id)).collect(),
        areas: await ctx.db.query("professionalServiceAreas").withIndex("by_professional", (q) => q.eq("professionalId", id)).collect(),
        contacts: await ctx.db.query("professionalContactMethods").withIndex("by_professional", (q) => q.eq("professionalId", id)).collect(),
      };
    });
    expect(created.professional).toMatchObject({ profileStatus: "draft", verificationStatus: "unverified", displayName: "Dr Import 2" });
    expect(created.members).toHaveLength(0);
    expect(created.professions).toMatchObject([{ isPrimary: true, status: "active" }]);
    expect(created.specialties).toMatchObject([{ isPrimary: true }]);
    expect(created.areas).toMatchObject([{ scopeLevel: "city" }]);
    expect(created.contacts.map((contact) => [contact.type, contact.value])).toEqual([
      ["phone", "+212522123456"],
      ["email", "dr@example.ma"],
    ]);

    const history = await importer.authenticated.query(api.listingImports.queries.listListingImports, { kind: "professional", paginationOpts: page });
    expect(history.page).toMatchObject([{
      fileName: ".. pros.csv",
      status: "completed", totalRows: 2, createdCount: 1, skippedCount: 1, actorName: expect.any(String),
    }]);
    const rows = await importer.authenticated.query(api.listingImports.queries.listListingImportRows, { batchId, paginationOpts: page });
    expect(rows.page.map((row) => [row.rowNumber, row.outcome, codes(row)])).toEqual([
      [2, "created", []],
      [3, "skipped", ["unknown_city"]],
    ]);
  });

  it("caps chunks at 100 rows, refuses re-imported rows and closed batches, and stays with its actor", async () => {
    const { t, importer } = await setup();
    const other = await createUser(t, "other-importer@example.ma");
    await grant(t, other.countryUser._id, ["professionals.manage"]);
    const batchId = await importer.authenticated.mutation(api.listingImports.mutations.startListingImport, {
      kind: "professional", fileName: "pros.csv", totalRows: 101,
    });
    const tooMany = Array.from({ length: 101 }, (_, index) => professionalRow(index + 2));
    await expect(importer.authenticated.mutation(api.listingImports.mutations.importListingRows, { batchId, rows: tooMany }))
      .rejects.toThrow("INVALID_IMPORT_ROW_COUNT");
    await importer.authenticated.mutation(api.listingImports.mutations.importListingRows, { batchId, rows: [professionalRow(2)] });
    await expect(importer.authenticated.mutation(api.listingImports.mutations.importListingRows, { batchId, rows: [professionalRow(2)] }))
      .rejects.toThrow("IMPORT_ROW_ALREADY_RECORDED");
    await expect(other.authenticated.mutation(api.listingImports.mutations.importListingRows, { batchId, rows: [professionalRow(3)] }))
      .rejects.toThrow("FORBIDDEN");
    await importer.authenticated.mutation(api.listingImports.mutations.finishListingImport, { batchId });
    await expect(importer.authenticated.mutation(api.listingImports.mutations.importListingRows, { batchId, rows: [professionalRow(3)] }))
      .rejects.toThrow("IMPORT_COMPLETED");
  });

  it("imports companies with their category and city", async () => {
    const { t, companyImporter } = await setup();
    const batchId = await companyImporter.authenticated.mutation(api.listingImports.mutations.startListingImport, {
      kind: "company", fileName: "companies.csv", totalRows: 1,
    });
    await companyImporter.authenticated.mutation(api.listingImports.mutations.importListingRows, {
      batchId,
      rows: [{ rowNumber: 2, values: { slug: "medica-casa", display_name: "Medica Casa", category: "materiel-medical", city: "casablanca", description_fr: "Vente de matériel." } }],
    });
    const company = await t.run(async (ctx) => {
      const found = (await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", "medica-casa")).unique())!;
      const links = await ctx.db.query("companyCategoryLinks").withIndex("by_company", (q) => q.eq("companyId", found._id)).collect();
      return { found, links };
    });
    expect(company.found).toMatchObject({ profileStatus: "draft", descriptionFr: "Vente de matériel." });
    expect(company.links).toMatchObject([{ isPrimary: true }]);
  });
});
