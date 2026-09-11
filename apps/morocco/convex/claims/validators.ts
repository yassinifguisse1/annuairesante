import { v } from "convex/values";

export const claimStatusValidator = v.union(
  v.literal("pending_review"),
  v.literal("needs_more_information"),
  v.literal("approved"),
  v.literal("rejected"),
  v.literal("withdrawn"),
  v.literal("superseded"),
);

export const companyClaimantRelationshipValidator = v.union(
  v.literal("owner"),
  v.literal("manager"),
  v.literal("authorized_representative"),
);

const claimLifecycleFields = {
  claimantCountryUserId: v.id("countryUsers"),
  status: claimStatusValidator,
  claimantStatement: v.string(),
  contactEmail: v.optional(v.string()),
  contactPhone: v.optional(v.string()),
  submittedAt: v.number(),
  updatedAt: v.number(),
  requestedInfoMessage: v.optional(v.string()),
  requestedInfoAt: v.optional(v.number()),
  requestedInfoByCountryUserId: v.optional(v.id("countryUsers")),
  claimantResponse: v.optional(v.string()),
  claimantRespondedAt: v.optional(v.number()),
  reviewedByCountryUserId: v.optional(v.id("countryUsers")),
  reviewedAt: v.optional(v.number()),
  decisionReason: v.optional(v.string()),
  withdrawnAt: v.optional(v.number()),
  approvedAt: v.optional(v.number()),
  rejectedAt: v.optional(v.number()),
  supersededAt: v.optional(v.number()),
};

export const professionalClaimFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  claimantSelfAttestation: v.literal(true),
  ...claimLifecycleFields,
});

export const companyClaimFieldsValidator = v.object({
  companyId: v.id("companies"),
  claimantRelationship: companyClaimantRelationshipValidator,
  ...claimLifecycleFields,
});

export type ClaimStatus =
  | "pending_review"
  | "needs_more_information"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "superseded";

export type CompanyClaimantRelationship =
  "owner" | "manager" | "authorized_representative";
