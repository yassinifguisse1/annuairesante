import { v } from "convex/values";

export const providerRelationshipStatusValidator = v.union(
  v.literal("active"),
  v.literal("archived"),
);

export const providerContactTypeValidator = v.union(
  v.literal("phone"),
  v.literal("whatsapp"),
  v.literal("email"),
  v.literal("website"),
);

export const providerServiceAreaScopeLevelValidator = v.union(
  v.literal("region"),
  v.literal("province_prefecture"),
  v.literal("city"),
  v.literal("neighborhood"),
);

export type ProviderRelationshipStatus = "active" | "archived";
export type ProviderContactType = "phone" | "whatsapp" | "email" | "website";
export type ProviderServiceAreaScopeLevel =
  "region" | "province_prefecture" | "city" | "neighborhood";

/** The administrative listing-status change recorded in a listing's status history. */
export const listingStatusActionValidator = v.union(
  v.literal("published"),
  v.literal("unpublished"),
  v.literal("suspended"),
  v.literal("archived"),
);

export const listingProfileStatusValidator = v.union(
  v.literal("draft"),
  v.literal("pending_review"),
  v.literal("published"),
  v.literal("suspended"),
  v.literal("archived"),
);

const listingStatusEventFields = {
  action: listingStatusActionValidator,
  previousStatus: listingProfileStatusValidator,
  newStatus: listingProfileStatusValidator,
  reason: v.optional(v.string()),
  actorCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
};

export const professionalStatusEventFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  ...listingStatusEventFields,
});

export const companyStatusEventFieldsValidator = v.object({
  companyId: v.id("companies"),
  ...listingStatusEventFields,
});

export type ListingStatusAction = "published" | "unpublished" | "suspended" | "archived";
export type ListingProfileStatus =
  "draft" | "pending_review" | "published" | "suspended" | "archived";
