import { v, type Infer } from "convex/values";

export const listingImportKindValidator = v.union(v.literal("professional"), v.literal("company"));
export const listingImportBatchStatusValidator = v.union(v.literal("running"), v.literal("completed"));
export const listingImportRowOutcomeValidator = v.union(v.literal("created"), v.literal("skipped"));

export const listingImportIssueValidator = v.object({
  code: v.string(),
  severity: v.union(v.literal("error"), v.literal("warning")),
  column: v.optional(v.string()),
});

export const listingImportInputRowValidator = v.object({
  rowNumber: v.number(),
  values: v.record(v.string(), v.string()),
});

export const listingImportBatchDocumentValidator = v.object({
  kind: listingImportKindValidator,
  fileName: v.string(),
  actorCountryUserId: v.id("countryUsers"),
  status: listingImportBatchStatusValidator,
  totalRows: v.number(),
  createdCount: v.number(),
  skippedCount: v.number(),
  warningCount: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
  completedAt: v.optional(v.number()),
});

export const listingImportRowDocumentValidator = v.object({
  batchId: v.id("listingImportBatches"),
  rowNumber: v.number(),
  outcome: listingImportRowOutcomeValidator,
  slug: v.optional(v.string()),
  displayName: v.optional(v.string()),
  professionalId: v.optional(v.id("professionals")),
  companyId: v.optional(v.id("companies")),
  issues: v.array(listingImportIssueValidator),
  createdAt: v.number(),
});

export type ListingImportKind = Infer<typeof listingImportKindValidator>;
export type ListingImportInputRow = Infer<typeof listingImportInputRowValidator>;
