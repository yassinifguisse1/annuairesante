import { v } from "convex/values";

export const verificationRequestStatusValidator = v.union(
  v.literal("draft"),
  v.literal("pending_review"),
  v.literal("needs_more_information"),
  v.literal("approved"),
  v.literal("rejected"),
  v.literal("withdrawn"),
);

export const professionalVerificationLevelValidator = v.union(
  v.literal("identity"),
  v.literal("professional"),
);

export const companyVerificationLevelValidator = v.union(
  v.literal("identity"),
  v.literal("company"),
);

export const professionalEvidenceKindValidator = v.union(
  v.literal("identity_document"),
  v.literal("professional_license"),
  v.literal("supporting_document"),
);

export const companyEvidenceKindValidator = v.union(
  v.literal("identity_document"),
  v.literal("company_registration"),
  v.literal("supporting_document"),
);

const verificationRequestLifecycleFields = {
  submittedByCountryUserId: v.id("countryUsers"),
  status: verificationRequestStatusValidator,
  applicantStatement: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
  submittedAt: v.optional(v.number()),
  requestedInfoMessage: v.optional(v.string()),
  requestedInfoAt: v.optional(v.number()),
  requestedInfoByCountryUserId: v.optional(v.id("countryUsers")),
  applicantResponse: v.optional(v.string()),
  applicantRespondedAt: v.optional(v.number()),
  reviewedByCountryUserId: v.optional(v.id("countryUsers")),
  reviewedAt: v.optional(v.number()),
  decisionReason: v.optional(v.string()),
  withdrawnAt: v.optional(v.number()),
  approvedAt: v.optional(v.number()),
  rejectedAt: v.optional(v.number()),
};

export const professionalVerificationRequestFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  requestedLevel: professionalVerificationLevelValidator,
  ...verificationRequestLifecycleFields,
});

export const companyVerificationRequestFieldsValidator = v.object({
  companyId: v.id("companies"),
  requestedLevel: companyVerificationLevelValidator,
  ...verificationRequestLifecycleFields,
});

const verificationEvidenceFields = {
  storageId: v.id("_storage"),
  fileName: v.string(),
  contentType: v.string(),
  byteSize: v.number(),
  uploadedByCountryUserId: v.id("countryUsers"),
  uploadedAt: v.number(),
};

export const professionalVerificationEvidenceFieldsValidator = v.object({
  requestId: v.id("professionalVerificationRequests"),
  kind: professionalEvidenceKindValidator,
  ...verificationEvidenceFields,
});

export const companyVerificationEvidenceFieldsValidator = v.object({
  requestId: v.id("companyVerificationRequests"),
  kind: companyEvidenceKindValidator,
  ...verificationEvidenceFields,
});

/**
 * `revocation`: an administrator revoked the Verification Status.
 * `identity_edit`: a verification-sensitive identity field changed (display
 * name, primary Profession, primary Company Category), which lowered the
 * Verification Status automatically.
 */
export const verificationEventTypeValidator = v.union(
  v.literal("revocation"),
  v.literal("identity_edit"),
);

export const identityEditFieldValidator = v.union(
  v.literal("display_name"),
  v.literal("primary_profession"),
  v.literal("primary_category"),
);

export type IdentityEditField = "display_name" | "primary_profession" | "primary_category";

const verificationEventFields = {
  eventType: verificationEventTypeValidator,
  actorCountryUserId: v.id("countryUsers"),
  reason: v.string(),
  /** Set on `identity_edit` events: the field whose change lowered the status. */
  changedField: v.optional(identityEditFieldValidator),
  createdAt: v.number(),
};

export const professionalVerificationEventFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  previousStatus: v.union(
    v.literal("identity_verified"),
    v.literal("professional_verified"),
  ),
  newStatus: v.union(v.literal("unverified"), v.literal("identity_verified")),
  ...verificationEventFields,
});

export const companyVerificationEventFieldsValidator = v.object({
  companyId: v.id("companies"),
  previousStatus: v.union(
    v.literal("identity_verified"),
    v.literal("company_verified"),
  ),
  newStatus: v.union(v.literal("unverified"), v.literal("identity_verified")),
  ...verificationEventFields,
});

export type VerificationRequestStatus =
  | "draft"
  | "pending_review"
  | "needs_more_information"
  | "approved"
  | "rejected"
  | "withdrawn";

export type ProfessionalVerificationLevel = "identity" | "professional";
export type CompanyVerificationLevel = "identity" | "company";
export type ProfessionalEvidenceKind =
  | "identity_document"
  | "professional_license"
  | "supporting_document";
export type CompanyEvidenceKind =
  | "identity_document"
  | "company_registration"
  | "supporting_document";
