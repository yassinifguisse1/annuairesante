import { v, type Infer } from "convex/values";

import { listingProfileStatusValidator } from "../providers/validators";

export const listingQualityKindValidator = v.union(v.literal("professional"), v.literal("company"));

export const listingQualityIssueTypeValidator = v.union(
  v.literal("missing_primary_taxonomy"),
  v.literal("missing_location"),
  v.literal("no_contact"),
  v.literal("missing_description"),
  v.literal("possible_duplicate"),
  v.literal("published_incomplete"),
  v.literal("missing_profile_image"),
  v.literal("missing_opening_hours"),
);

/** One open problem of one listing; maintained from listing write paths and the backfill. */
export const listingQualityIssueDocumentValidator = v.object({
  issue: listingQualityIssueTypeValidator,
  listingKind: listingQualityKindValidator,
  professionalId: v.optional(v.id("professionals")),
  companyId: v.optional(v.id("companies")),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: listingProfileStatusValidator,
  listingUpdatedAt: v.number(),
  detectedAt: v.number(),
});

/** Normalized name per city of each listing, used to find possible duplicates through an index. */
export const listingNameKeyDocumentValidator = v.object({
  listingKind: listingQualityKindValidator,
  professionalId: v.optional(v.id("professionals")),
  companyId: v.optional(v.id("companies")),
  nameKey: v.string(),
  cityId: v.id("cities"),
});

export const listingRefValidator = v.union(
  v.object({ kind: v.literal("professional"), id: v.id("professionals") }),
  v.object({ kind: v.literal("company"), id: v.id("companies") }),
);

export type ListingRef = Infer<typeof listingRefValidator>;
