import { v } from "convex/values";

export const affiliationStatusValidator = v.union(
  v.literal("pending_professional"),
  v.literal("pending_company"),
  v.literal("active"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("ended"),
);

export const affiliationSideValidator = v.union(
  v.literal("professional"),
  v.literal("company"),
  v.literal("admin"),
);

const lifecycleFields = {
  status: affiliationStatusValidator,
  initiatedBySide: affiliationSideValidator,
  requestedByCountryUserId: v.optional(v.id("countryUsers")),
  respondedByCountryUserId: v.optional(v.id("countryUsers")),
  endedByCountryUserId: v.optional(v.id("countryUsers")),
  requestedAt: v.number(),
  respondedAt: v.optional(v.number()),
  endedAt: v.optional(v.number()),
  updatedAt: v.number(),
};

export const professionalCompanyAffiliationFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  companyId: v.id("companies"),
  ...lifecycleFields,
});

export const professionalAffiliationBranchFieldsValidator = v.object({
  affiliationId: v.id("professionalCompanyAffiliations"),
  branchId: v.id("companyBranches"),
  ...lifecycleFields,
});

export type AffiliationStatus =
  | "pending_professional"
  | "pending_company"
  | "active"
  | "declined"
  | "cancelled"
  | "ended";
export type AffiliationSide = "professional" | "company" | "admin";
