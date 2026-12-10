import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import { hasPermission } from "../authorization/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import {
  PREVIEW_ROW_LIMIT,
  assertRowCount,
  checkListingImportRows,
  listingImportError,
  requireListingImporter,
} from "./helpers";
import {
  listingImportBatchStatusValidator,
  listingImportInputRowValidator,
  listingImportIssueValidator,
  listingImportKindValidator,
  listingImportRowOutcomeValidator,
} from "./validators";

export const getListingImportAccess = query({
  args: {},
  returns: v.object({ professional: v.boolean(), company: v.boolean() }),
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const [professional, company] = await Promise.all([
      hasPermission(ctx, countryUser._id, "professionals.manage"),
      hasPermission(ctx, countryUser._id, "companies.manage"),
    ]);
    if (!professional && !company) listingImportError("FORBIDDEN", "You cannot import listings.");
    return { professional, company };
  },
});

/** Dry run: validates every row without writing anything. */
export const previewListingImport = query({
  args: { kind: listingImportKindValidator, rows: v.array(listingImportInputRowValidator) },
  returns: v.object({
    rows: v.array(v.object({
      rowNumber: v.number(),
      valid: v.boolean(),
      issues: v.array(listingImportIssueValidator),
    })),
    validCount: v.number(),
    errorCount: v.number(),
    warningCount: v.number(),
  }),
  handler: async (ctx, args) => {
    await requireListingImporter(ctx, args.kind);
    assertRowCount(args.rows, PREVIEW_ROW_LIMIT);
    const checked = await checkListingImportRows(ctx, args.kind, args.rows);
    const rows = checked.map((row) => ({ rowNumber: row.rowNumber, valid: row.normalized !== null, issues: row.issues }));
    return {
      rows,
      validCount: rows.filter((row) => row.valid).length,
      errorCount: rows.filter((row) => !row.valid).length,
      warningCount: rows.filter((row) => row.issues.some((issue) => issue.severity === "warning")).length,
    };
  },
});

const batchValidator = v.object({
  _id: v.id("listingImportBatches"),
  kind: listingImportKindValidator,
  fileName: v.string(),
  actorName: v.union(v.string(), v.null()),
  status: listingImportBatchStatusValidator,
  totalRows: v.number(),
  createdCount: v.number(),
  skippedCount: v.number(),
  warningCount: v.number(),
  createdAt: v.number(),
  completedAt: v.union(v.number(), v.null()),
});

export const listListingImports = query({
  args: { kind: listingImportKindValidator, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(batchValidator),
  handler: async (ctx, args) => {
    await requireListingImporter(ctx, args.kind);
    const page = await ctx.db.query("listingImportBatches")
      .withIndex("by_kind_and_created", (q) => q.eq("kind", args.kind))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: await Promise.all(page.page.map(async (batch) => {
        const actor = await ctx.db.get("countryUsers", batch.actorCountryUserId);
        return {
          _id: batch._id,
          kind: batch.kind,
          fileName: batch.fileName,
          actorName: actor?.displayName || actor?.email || null,
          status: batch.status,
          totalRows: batch.totalRows,
          createdCount: batch.createdCount,
          skippedCount: batch.skippedCount,
          warningCount: batch.warningCount,
          createdAt: batch.createdAt,
          completedAt: batch.completedAt ?? null,
        };
      })),
    };
  },
});

export const listListingImportRows = query({
  args: { batchId: v.id("listingImportBatches"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(v.object({
    _id: v.id("listingImportRows"),
    rowNumber: v.number(),
    outcome: listingImportRowOutcomeValidator,
    slug: v.union(v.string(), v.null()),
    displayName: v.union(v.string(), v.null()),
    issues: v.array(listingImportIssueValidator),
  })),
  handler: async (ctx, args) => {
    const batch = await ctx.db.get("listingImportBatches", args.batchId);
    if (batch === null) listingImportError("IMPORT_NOT_FOUND", "Import was not found.");
    await requireListingImporter(ctx, batch.kind);
    const page = await ctx.db.query("listingImportRows")
      .withIndex("by_batch_and_row", (q) => q.eq("batchId", batch._id))
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: page.page.map((row) => ({
        _id: row._id,
        rowNumber: row.rowNumber,
        outcome: row.outcome,
        slug: row.slug ?? null,
        displayName: row.displayName ?? null,
        issues: row.issues,
      })),
    };
  },
});
