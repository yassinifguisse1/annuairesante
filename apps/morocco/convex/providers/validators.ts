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
