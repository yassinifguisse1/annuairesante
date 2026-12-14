import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import {
  canViewCompanyVerification,
  canViewProfessionalVerification,
  listCompanyEvidence,
  listCompanyRevocationEvents,
  listCompanyVerificationRequests,
  listProfessionalEvidence,
  listProfessionalRevocationEvents,
  listProfessionalVerificationRequests,
  presentEvidence,
  requireVerificationReviewer,
  verificationError,
} from "./helpers";
import {
  companyEvidenceKindValidator,
  companyVerificationLevelValidator,
  professionalEvidenceKindValidator,
  professionalVerificationLevelValidator,
  verificationRequestStatusValidator,
  type VerificationRequestStatus,
} from "./validators";

const professionalEvidenceItemValidator = v.object({
  evidenceId: v.id("professionalVerificationEvidence"),
  kind: professionalEvidenceKindValidator,
  fileName: v.string(),
  contentType: v.string(),
  byteSize: v.number(),
  uploadedAt: v.number(),
});

const companyEvidenceItemValidator = v.object({
  evidenceId: v.id("companyVerificationEvidence"),
  kind: companyEvidenceKindValidator,
  fileName: v.string(),
  contentType: v.string(),
  byteSize: v.number(),
  uploadedAt: v.number(),
});

const requestSummaryFields = {
  status: verificationRequestStatusValidator,
  applicantStatement: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
  submittedAt: v.optional(v.number()),
  requestedInfoMessage: v.optional(v.string()),
  requestedInfoAt: v.optional(v.number()),
  applicantResponse: v.optional(v.string()),
  applicantRespondedAt: v.optional(v.number()),
  decisionReason: v.optional(v.string()),
  withdrawnAt: v.optional(v.number()),
  approvedAt: v.optional(v.number()),
  rejectedAt: v.optional(v.number()),
};

function optionalTimestamp<T extends Record<string, unknown>>(
  row: T,
  key: keyof T,
) {
  const value = row[key];
  return value === undefined ? {} : { [key]: value };
}

function presentRequestLifecycle<
  T extends {
    status: VerificationRequestStatus;
    applicantStatement: string;
    createdAt: number;
    updatedAt: number;
    submittedAt?: number;
    requestedInfoMessage?: string;
    requestedInfoAt?: number;
    applicantResponse?: string;
    applicantRespondedAt?: number;
    decisionReason?: string;
    withdrawnAt?: number;
    approvedAt?: number;
    rejectedAt?: number;
  },
>(request: T) {
  return {
    status: request.status as VerificationRequestStatus,
    applicantStatement: request.applicantStatement,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    ...optionalTimestamp(request, "submittedAt"),
    ...optionalTimestamp(request, "requestedInfoMessage"),
    ...optionalTimestamp(request, "requestedInfoAt"),
    ...optionalTimestamp(request, "applicantResponse"),
    ...optionalTimestamp(request, "applicantRespondedAt"),
    ...optionalTimestamp(request, "decisionReason"),
    ...optionalTimestamp(request, "withdrawnAt"),
    ...optionalTimestamp(request, "approvedAt"),
    ...optionalTimestamp(request, "rejectedAt"),
  };
}

const professionalWorkspaceRequestValidator = v.object({
  requestId: v.id("professionalVerificationRequests"),
  requestedLevel: professionalVerificationLevelValidator,
  evidence: v.optional(v.array(professionalEvidenceItemValidator)),
  ...requestSummaryFields,
});

const companyWorkspaceRequestValidator = v.object({
  requestId: v.id("companyVerificationRequests"),
  requestedLevel: companyVerificationLevelValidator,
  evidence: v.optional(v.array(companyEvidenceItemValidator)),
  ...requestSummaryFields,
});

export const getMyProfessionalVerification = query({
  args: { professionalId: v.id("professionals") },
  returns: v.object({
    verificationStatus: v.union(
      v.literal("unverified"),
      v.literal("identity_verified"),
      v.literal("professional_verified"),
    ),
    isOwner: v.boolean(),
    isArchived: v.boolean(),
    requests: v.array(professionalWorkspaceRequestValidator),
  }),
  handler: async (ctx, args) => {
    const { isOwner } = await canViewProfessionalVerification(
      ctx,
      args.professionalId,
    );
    const professional = await ctx.db.get("professionals", args.professionalId);
    if (professional === null) {
      verificationError(
        "VERIFICATION_TARGET_NOT_FOUND",
        "Professional not found.",
      );
    }
    const requests = await listProfessionalVerificationRequests(
      ctx,
      professional._id,
    );
    return {
      verificationStatus: professional.verificationStatus,
      isOwner,
      isArchived: professional.profileStatus === "archived",
      requests: await Promise.all(
        requests
          .sort((left, right) => right.updatedAt - left.updatedAt)
          .map(async (request) => ({
            requestId: request._id,
            requestedLevel: request.requestedLevel,
            ...presentRequestLifecycle(request),
            ...(isOwner
              ? {
                  evidence: (await listProfessionalEvidence(ctx, request._id)).map(
                    presentEvidence,
                  ),
                }
              : {}),
          })),
      ),
    };
  },
});

export const getMyCompanyVerification = query({
  args: { companyId: v.id("companies") },
  returns: v.object({
    verificationStatus: v.union(
      v.literal("unverified"),
      v.literal("identity_verified"),
      v.literal("company_verified"),
    ),
    isOwner: v.boolean(),
    isArchived: v.boolean(),
    requests: v.array(companyWorkspaceRequestValidator),
  }),
  handler: async (ctx, args) => {
    const { isOwner } = await canViewCompanyVerification(ctx, args.companyId);
    const company = await ctx.db.get("companies", args.companyId);
    if (company === null) {
      verificationError("VERIFICATION_TARGET_NOT_FOUND", "Company not found.");
    }
    const requests = await listCompanyVerificationRequests(ctx, company._id);
    return {
      verificationStatus: company.verificationStatus,
      isOwner,
      isArchived: company.profileStatus === "archived",
      requests: await Promise.all(
        requests
          .sort((left, right) => right.updatedAt - left.updatedAt)
          .map(async (request) => ({
            requestId: request._id,
            requestedLevel: request.requestedLevel,
            ...presentRequestLifecycle(request),
            ...(isOwner
              ? {
                  evidence: (await listCompanyEvidence(ctx, request._id)).map(
                    presentEvidence,
                  ),
                }
              : {}),
          })),
      ),
    };
  },
});

export const getMyVerificationAdminAccess = query({
  args: {},
  returns: v.object({ displayName: v.string() }),
  handler: async (ctx) => {
    const user = await requireVerificationReviewer(ctx);
    return { displayName: user.displayName };
  },
});

const professionalRevocationEventValidator = v.object({
  previousStatus: v.union(
    v.literal("identity_verified"),
    v.literal("professional_verified"),
  ),
  newStatus: v.union(v.literal("unverified"), v.literal("identity_verified")),
  reason: v.string(),
  createdAt: v.number(),
  actorDisplayName: v.optional(v.string()),
});

const companyRevocationEventValidator = v.object({
  previousStatus: v.union(
    v.literal("identity_verified"),
    v.literal("company_verified"),
  ),
  newStatus: v.union(v.literal("unverified"), v.literal("identity_verified")),
  reason: v.string(),
  createdAt: v.number(),
  actorDisplayName: v.optional(v.string()),
});

const adminProfessionalRequestValidator = v.object({
  type: v.literal("professional"),
  requestId: v.id("professionalVerificationRequests"),
  professionalId: v.id("professionals"),
  requestedLevel: professionalVerificationLevelValidator,
  slug: v.string(),
  displayName: v.string(),
  listingVerificationStatus: v.union(
    v.literal("unverified"),
    v.literal("identity_verified"),
    v.literal("professional_verified"),
  ),
  listingRevocationEvents: v.array(professionalRevocationEventValidator),
  submitterDisplayName: v.string(),
  submitterAccountEmail: v.string(),
  registrationNumbers: v.array(
    v.object({
      key: v.union(v.literal("inpe"), v.literal("ordreNumber")),
      value: v.string(),
    }),
  ),
  evidence: v.array(professionalEvidenceItemValidator),
  ...requestSummaryFields,
});

const adminCompanyRequestValidator = v.object({
  type: v.literal("company"),
  requestId: v.id("companyVerificationRequests"),
  companyId: v.id("companies"),
  requestedLevel: companyVerificationLevelValidator,
  slug: v.string(),
  displayName: v.string(),
  listingVerificationStatus: v.union(
    v.literal("unverified"),
    v.literal("identity_verified"),
    v.literal("company_verified"),
  ),
  listingRevocationEvents: v.array(companyRevocationEventValidator),
  submitterDisplayName: v.string(),
  submitterAccountEmail: v.string(),
  registrationNumbers: v.array(
    v.object({
      key: v.union(v.literal("ice"), v.literal("rcNumber")),
      value: v.string(),
    }),
  ),
  evidence: v.array(companyEvidenceItemValidator),
  ...requestSummaryFields,
});

const adminStatusFilter = v.union(
  v.literal("pending_review"),
  v.literal("needs_more_information"),
  v.literal("approved"),
  v.literal("rejected"),
  v.literal("withdrawn"),
);

export const listProfessionalVerificationsAdmin = query({
  args: {
    status: v.optional(adminStatusFilter),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminProfessionalRequestValidator),
  handler: async (ctx, args) => {
    await requireVerificationReviewer(ctx);
    const result =
      args.status === undefined
        ? await ctx.db
            .query("professionalVerificationRequests")
            .withIndex("by_status")
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("professionalVerificationRequests")
            .withIndex("by_status", (index) => index.eq("status", args.status!))
            .order("desc")
            .paginate(args.paginationOpts);

    const page = (
      await Promise.all(
        result.page.map(async (request) => {
          if (request.status === "draft") return null;
          const [target, submitter, evidence] = await Promise.all([
            ctx.db.get("professionals", request.professionalId),
            ctx.db.get("countryUsers", request.submittedByCountryUserId),
            listProfessionalEvidence(ctx, request._id),
          ]);
          if (target === null || submitter === null) {
            verificationError(
              "VERIFICATION_RELATION_BROKEN",
              "A verification target or submitter record is missing.",
            );
          }
          return {
            type: "professional" as const,
            ...presentRequestLifecycle(request),
            requestId: request._id,
            professionalId: target._id,
            requestedLevel: request.requestedLevel,
            slug: target.slug,
            displayName: target.displayName,
            listingVerificationStatus: target.verificationStatus,
            listingRevocationEvents: [] as Awaited<
              ReturnType<typeof listProfessionalRevocationEvents>
            >,
            submitterDisplayName: submitter.displayName,
            submitterAccountEmail: submitter.email,
            registrationNumbers: [
              ...(target.inpe ? [{ key: "inpe" as const, value: target.inpe }] : []),
              ...(target.ordreNumber
                ? [{ key: "ordreNumber" as const, value: target.ordreNumber }]
                : []),
            ],
            evidence: evidence.map(presentEvidence),
          };
        }),
      )
    ).filter((row) => row !== null);

    const uniqueProfessionalIds = [
      ...new Set(page.map((row) => row.professionalId)),
    ];
    const eventsByProfessional = new Map(
      await Promise.all(
        uniqueProfessionalIds.map(
          async (professionalId) =>
            [
              professionalId,
              await listProfessionalRevocationEvents(ctx, professionalId),
            ] as const,
        ),
      ),
    );

    return {
      ...result,
      page: page.map((row) => ({
        ...row,
        listingRevocationEvents:
          eventsByProfessional.get(row.professionalId) ?? [],
      })),
    };
  },
});

export const listCompanyVerificationsAdmin = query({
  args: {
    status: v.optional(adminStatusFilter),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminCompanyRequestValidator),
  handler: async (ctx, args) => {
    await requireVerificationReviewer(ctx);
    const result =
      args.status === undefined
        ? await ctx.db
            .query("companyVerificationRequests")
            .withIndex("by_status")
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("companyVerificationRequests")
            .withIndex("by_status", (index) => index.eq("status", args.status!))
            .order("desc")
            .paginate(args.paginationOpts);

    const page = (
      await Promise.all(
        result.page.map(async (request) => {
          if (request.status === "draft") return null;
          const [target, submitter, evidence] = await Promise.all([
            ctx.db.get("companies", request.companyId),
            ctx.db.get("countryUsers", request.submittedByCountryUserId),
            listCompanyEvidence(ctx, request._id),
          ]);
          if (target === null || submitter === null) {
            verificationError(
              "VERIFICATION_RELATION_BROKEN",
              "A verification target or submitter record is missing.",
            );
          }
          return {
            type: "company" as const,
            ...presentRequestLifecycle(request),
            requestId: request._id,
            companyId: target._id,
            requestedLevel: request.requestedLevel,
            slug: target.slug,
            displayName: target.displayName,
            listingVerificationStatus: target.verificationStatus,
            listingRevocationEvents: [] as Awaited<
              ReturnType<typeof listCompanyRevocationEvents>
            >,
            submitterDisplayName: submitter.displayName,
            submitterAccountEmail: submitter.email,
            registrationNumbers: [
              ...(target.ice ? [{ key: "ice" as const, value: target.ice }] : []),
              ...(target.rcNumber
                ? [{ key: "rcNumber" as const, value: target.rcNumber }]
                : []),
            ],
            evidence: evidence.map(presentEvidence),
          };
        }),
      )
    ).filter((row) => row !== null);

    const uniqueCompanyIds = [...new Set(page.map((row) => row.companyId))];
    const eventsByCompany = new Map(
      await Promise.all(
        uniqueCompanyIds.map(
          async (companyId) =>
            [
              companyId,
              await listCompanyRevocationEvents(ctx, companyId),
            ] as const,
        ),
      ),
    );

    return {
      ...result,
      page: page.map((row) => ({
        ...row,
        listingRevocationEvents: eventsByCompany.get(row.companyId) ?? [],
      })),
    };
  },
});
