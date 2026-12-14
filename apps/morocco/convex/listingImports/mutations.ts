import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { mutation } from "../listingQuality/trackedMutation";
import type { CheckedListingImportRow } from "./helpers";
import {
  COMMIT_ROW_LIMIT,
  PREVIEW_ROW_LIMIT,
  assertRowCount,
  checkListingImportRows,
  listingImportError,
  requireListingImporter,
} from "./helpers";
import {
  listingImportInputRowValidator,
  listingImportKindValidator,
  type ListingImportKind,
} from "./validators";

const MAXIMUM_FILE_NAME_LENGTH = 200;

function sanitizeFileName(value: string) {
  const name = value.replace(/[\u0000-\u001f\\/]+/g, " ").trim().slice(0, MAXIMUM_FILE_NAME_LENGTH);
  return name.length === 0 ? "import.csv" : name;
}

export const startListingImport = mutation({
  args: { kind: listingImportKindValidator, fileName: v.string(), totalRows: v.number() },
  returns: v.id("listingImportBatches"),
  handler: async (ctx, args) => {
    const actor = await requireListingImporter(ctx, args.kind);
    if (!Number.isInteger(args.totalRows) || args.totalRows < 1 || args.totalRows > PREVIEW_ROW_LIMIT) {
      listingImportError("INVALID_IMPORT_ROW_COUNT", `An import holds between 1 and ${PREVIEW_ROW_LIMIT} rows.`);
    }
    const now = Date.now();
    return await ctx.db.insert("listingImportBatches", {
      kind: args.kind,
      fileName: sanitizeFileName(args.fileName),
      actorCountryUserId: actor._id,
      status: "running",
      totalRows: args.totalRows,
      createdCount: 0,
      skippedCount: 0,
      warningCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  },
});

async function insertProfessional(ctx: MutationCtx, row: CheckedListingImportRow, now: number) {
  const data = row.normalized!;
  const city = row.references.city!;
  const professionalId = await ctx.db.insert("professionals", {
    slug: data.slug,
    displayName: data.displayName,
    ...(data.firstName === undefined ? {} : { firstName: data.firstName }),
    ...(data.lastName === undefined ? {} : { lastName: data.lastName }),
    ...(data.headlineFr === undefined ? {} : { headlineFr: data.headlineFr }),
    ...(data.longTextFr === undefined ? {} : { bioFr: data.longTextFr }),
    ...(data.openingHours === undefined ? {} : { openingHours: { ...data.openingHours, updatedAt: now } }),
    profileStatus: "draft",
    verificationStatus: "unverified",
    updatedAt: now,
  });
  const professionId = row.references.taxonomyId as Id<"professions">;
  await ctx.db.insert("professionalProfessions", {
    professionalId, professionId, isPrimary: true, status: "active", updatedAt: now,
  });
  if (row.references.specialtyId !== undefined) {
    await ctx.db.insert("professionalSpecialties", {
      professionalId, professionId, specialtyId: row.references.specialtyId, isPrimary: true, status: "active", updatedAt: now,
    });
  }
  await ctx.db.insert("professionalServiceAreas", {
    professionalId,
    scopeLevel: "city",
    regionId: city.regionId,
    provincePrefectureId: city.provincePrefectureId,
    cityId: city._id,
    status: "active",
    updatedAt: now,
  });
  let sortOrder = 0;
  for (const type of ["phone", "whatsapp", "email", "website"] as const) {
    const value = data[type];
    if (value === undefined) continue;
    await ctx.db.insert("professionalContactMethods", {
      professionalId, type, value, isPrimary: true, isPublic: true, status: "active", sortOrder: sortOrder++, updatedAt: now,
    });
  }
  return { professionalId };
}

async function insertCompany(ctx: MutationCtx, row: CheckedListingImportRow, now: number) {
  const data = row.normalized!;
  const city = row.references.city!;
  const companyId = await ctx.db.insert("companies", {
    slug: data.slug,
    displayName: data.displayName,
    ...(data.headlineFr === undefined ? {} : { headlineFr: data.headlineFr }),
    ...(data.longTextFr === undefined ? {} : { descriptionFr: data.longTextFr }),
    ...(data.openingHours === undefined ? {} : { openingHours: { ...data.openingHours, updatedAt: now } }),
    profileStatus: "draft",
    verificationStatus: "unverified",
    updatedAt: now,
  });
  await ctx.db.insert("companyCategoryLinks", {
    companyId,
    companyCategoryId: row.references.taxonomyId as Id<"companyCategories">,
    isPrimary: true,
    status: "active",
    updatedAt: now,
  });
  await ctx.db.insert("companyServiceAreas", {
    companyId,
    scopeLevel: "city",
    regionId: city.regionId,
    provincePrefectureId: city.provincePrefectureId,
    cityId: city._id,
    status: "active",
    updatedAt: now,
  });
  let sortOrder = 0;
  for (const type of ["phone", "whatsapp", "email", "website"] as const) {
    const value = data[type];
    if (value === undefined) continue;
    await ctx.db.insert("companyContactMethods", {
      companyId, type, value, isPrimary: true, isPublic: true, status: "active", sortOrder: sortOrder++, updatedAt: now,
    });
  }
  return { companyId };
}

/**
 * Commits one chunk of at most 100 rows. Every row is re-validated here; rows with an error are
 * recorded as skipped with their issues, the rest become draft listings with no members.
 */
export const importListingRows = mutation({
  args: {
    batchId: v.id("listingImportBatches"),
    rows: v.array(listingImportInputRowValidator),
  },
  returns: v.object({ created: v.number(), skipped: v.number() }),
  handler: async (ctx, args) => {
    const batch = await ctx.db.get("listingImportBatches", args.batchId);
    if (batch === null) listingImportError("IMPORT_NOT_FOUND", "Import was not found.");
    const actor = await requireListingImporter(ctx, batch.kind);
    if (batch.actorCountryUserId !== actor._id) listingImportError("FORBIDDEN", "Only the administrator who started an import can add rows.");
    if (batch.status !== "running") listingImportError("IMPORT_COMPLETED", "This import is already complete.");
    assertRowCount(args.rows, COMMIT_ROW_LIMIT);
    for (const row of args.rows) {
      const recorded = await ctx.db.query("listingImportRows")
        .withIndex("by_batch_and_row", (q) => q.eq("batchId", batch._id).eq("rowNumber", row.rowNumber))
        .first();
      if (recorded !== null) listingImportError("IMPORT_ROW_ALREADY_RECORDED", `Row ${row.rowNumber} was already imported.`);
    }

    const checked = await checkListingImportRows(ctx, batch.kind, args.rows);
    const now = Date.now();
    let created = 0;
    let skipped = 0;
    let warnings = 0;
    for (const row of checked) {
      const input = args.rows.find((candidate) => candidate.rowNumber === row.rowNumber)!;
      const label = {
        ...(input.values.slug ? { slug: input.values.slug.trim().slice(0, 120) } : {}),
        ...(input.values.display_name ? { displayName: input.values.display_name.trim().slice(0, 160) } : {}),
      };
      if (row.issues.some((issue) => issue.severity === "warning")) warnings += 1;
      if (row.normalized === null) {
        skipped += 1;
        await ctx.db.insert("listingImportRows", {
          batchId: batch._id, rowNumber: row.rowNumber, outcome: "skipped", ...label, issues: row.issues, createdAt: now,
        });
        continue;
      }
      const target = batch.kind === "professional"
        ? await insertProfessional(ctx, row, now)
        : await insertCompany(ctx, row, now);
      created += 1;
      await ctx.db.insert("listingImportRows", {
        batchId: batch._id, rowNumber: row.rowNumber, outcome: "created", ...label, ...target, issues: row.issues, createdAt: now,
      });
    }
    await ctx.db.patch("listingImportBatches", batch._id, {
      createdCount: batch.createdCount + created,
      skippedCount: batch.skippedCount + skipped,
      warningCount: batch.warningCount + warnings,
      updatedAt: now,
    });
    return { created, skipped };
  },
});

export const finishListingImport = mutation({
  args: { batchId: v.id("listingImportBatches") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const batch = await ctx.db.get("listingImportBatches", args.batchId);
    if (batch === null) listingImportError("IMPORT_NOT_FOUND", "Import was not found.");
    const actor = await requireListingImporter(ctx, batch.kind as ListingImportKind);
    if (batch.actorCountryUserId !== actor._id) listingImportError("FORBIDDEN", "Only the administrator who started an import can finish it.");
    if (batch.status === "completed") return null;
    const now = Date.now();
    await ctx.db.patch("listingImportBatches", batch._id, { status: "completed", completedAt: now, updatedAt: now });
    return null;
  },
});
