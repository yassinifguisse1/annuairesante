import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  claimVerificationUpload,
  findOpenCompanyVerificationRequest,
  findOpenProfessionalVerificationRequest,
  isMutableEvidenceStatus,
  isOpenVerificationStatus,
  listCompanyEvidence,
  listProfessionalEvidence,
  MAXIMUM_EVIDENCE_FILES_PER_REQUEST,
  nextCompanyVerificationStatus,
  nextProfessionalVerificationStatus,
  companyLevelRank,
  companyStatusRank,
  professionalLevelRank,
  professionalStatusRank,
  readStorageMetadata,
  recordVerificationUploadGrant,
  requestMoreCompanyVerificationInformation,
  requestMoreProfessionalVerificationInformation,
  requiredEvidenceKindForCompanyLevel,
  requiredEvidenceKindForProfessionalLevel,
  requireCompanyVerificationOwner,
  requireProfessionalVerificationOwner,
  requireVerificationReviewer,
  revokeCompanyListingVerification,
  revokeProfessionalListingVerification,
  sanitizeEvidenceFileName,
  sanitizeVerificationMessage,
  sanitizeVerificationResponse,
  sanitizeVerificationStatement,
  verificationError,
} from "./helpers";
import {
  companyEvidenceKindValidator,
  companyVerificationLevelValidator,
  professionalEvidenceKindValidator,
  professionalVerificationLevelValidator,
} from "./validators";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { LeadProviderRef } from "../leads/validators";
import { scheduleListingNotification, scheduleListingOwnersNotification } from "../notifications/delivery";

const requestIdResult = v.object({
  created: v.boolean(),
  status: v.union(
    v.literal("draft"),
    v.literal("pending_review"),
    v.literal("needs_more_information"),
  ),
});

function assertRequiredProfessionalEvidence(
  level: "identity" | "professional",
  kinds: readonly string[],
) {
  const required = requiredEvidenceKindForProfessionalLevel(level);
  if (!kinds.includes(required)) {
    verificationError(
      "VERIFICATION_EVIDENCE_REQUIRED",
      `Attach at least one ${required.replaceAll("_", " ")} before submitting.`,
    );
  }
}

function assertRequiredCompanyEvidence(
  level: "identity" | "company",
  kinds: readonly string[],
) {
  const required = requiredEvidenceKindForCompanyLevel(level);
  if (!kinds.includes(required)) {
    verificationError(
      "VERIFICATION_EVIDENCE_REQUIRED",
      `Attach at least one ${required.replaceAll("_", " ")} before submitting.`,
    );
  }
}

/** Emails the person who submitted a Verification request about its outcome (S2). */
async function notifyVerificationRequester(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
  provider: LeadProviderRef,
  requestId: string,
  decision: "approved" | "rejected" | "information_requested",
  now: number,
  reason?: string,
) {
  await scheduleListingNotification(ctx, countryUserId, provider, (listing) => ({
    type: "verification_decision", decision, listing, ...(reason ? { reason } : {}),
  }), `verification/${requestId}/${decision}/${now}`);
}

export const generateVerificationUploadUrl = mutation({
  args: {
    target: v.union(
      v.object({
        kind: v.literal("professional"),
        requestId: v.id("professionalVerificationRequests"),
      }),
      v.object({
        kind: v.literal("company"),
        requestId: v.id("companyVerificationRequests"),
      }),
    ),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    if (args.target.kind === "professional") {
      const request = await ctx.db.get(
        "professionalVerificationRequests",
        args.target.requestId,
      );
      if (request === null || !isMutableEvidenceStatus(request.status)) {
        verificationError(
          "VERIFICATION_ACTION_FORBIDDEN",
          "Evidence can only be uploaded to a draft or information-request.",
        );
      }
      const { countryUser } = await requireProfessionalVerificationOwner(
        ctx,
        request.professionalId,
      );
      await recordVerificationUploadGrant(ctx, countryUser._id, args.target);
    } else {
      const request = await ctx.db.get(
        "companyVerificationRequests",
        args.target.requestId,
      );
      if (request === null || !isMutableEvidenceStatus(request.status)) {
        verificationError(
          "VERIFICATION_ACTION_FORBIDDEN",
          "Evidence can only be uploaded to a draft or information-request.",
        );
      }
      const { countryUser } = await requireCompanyVerificationOwner(
        ctx,
        request.companyId,
      );
      await recordVerificationUploadGrant(ctx, countryUser._id, args.target);
    }
    return await ctx.storage.generateUploadUrl();
  },
});

export const startProfessionalVerification = mutation({
  args: {
    professionalId: v.id("professionals"),
    requestedLevel: professionalVerificationLevelValidator,
    applicantStatement: v.string(),
  },
  returns: requestIdResult.extend({
    requestId: v.id("professionalVerificationRequests"),
  }),
  handler: async (ctx, args) => {
    const { professional, countryUser } =
      await requireProfessionalVerificationOwner(ctx, args.professionalId);
    if (
      professionalLevelRank(args.requestedLevel) <=
      professionalStatusRank(professional.verificationStatus)
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "This Professional already has this verification level or higher.",
      );
    }
    const open = await findOpenProfessionalVerificationRequest(
      ctx,
      professional._id,
    );
    if (open !== null && isOpenVerificationStatus(open.status)) {
      return {
        requestId: open._id,
        created: false,
        status: open.status,
      };
    }

    const now = Date.now();
    const requestId = await ctx.db.insert("professionalVerificationRequests", {
      professionalId: professional._id,
      submittedByCountryUserId: countryUser._id,
      requestedLevel: args.requestedLevel,
      status: "draft",
      applicantStatement: sanitizeVerificationStatement(args.applicantStatement),
      createdAt: now,
      updatedAt: now,
    });
    return { requestId, created: true, status: "draft" as const };
  },
});

export const startCompanyVerification = mutation({
  args: {
    companyId: v.id("companies"),
    requestedLevel: companyVerificationLevelValidator,
    applicantStatement: v.string(),
  },
  returns: requestIdResult.extend({
    requestId: v.id("companyVerificationRequests"),
  }),
  handler: async (ctx, args) => {
    const { company, countryUser } = await requireCompanyVerificationOwner(
      ctx,
      args.companyId,
    );
    if (
      companyLevelRank(args.requestedLevel) <=
      companyStatusRank(company.verificationStatus)
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "This Company already has this verification level or higher.",
      );
    }
    const open = await findOpenCompanyVerificationRequest(ctx, company._id);
    if (open !== null && isOpenVerificationStatus(open.status)) {
      return {
        requestId: open._id,
        created: false,
        status: open.status,
      };
    }

    const now = Date.now();
    const requestId = await ctx.db.insert("companyVerificationRequests", {
      companyId: company._id,
      submittedByCountryUserId: countryUser._id,
      requestedLevel: args.requestedLevel,
      status: "draft",
      applicantStatement: sanitizeVerificationStatement(args.applicantStatement),
      createdAt: now,
      updatedAt: now,
    });
    return { requestId, created: true, status: "draft" as const };
  },
});

export const updateProfessionalVerificationDraft = mutation({
  args: {
    requestId: v.id("professionalVerificationRequests"),
    requestedLevel: professionalVerificationLevelValidator,
    applicantStatement: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "draft") {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "Only a draft verification request can be updated.",
      );
    }
    const { professional } = await requireProfessionalVerificationOwner(
      ctx,
      request.professionalId,
    );
    if (
      professionalLevelRank(args.requestedLevel) <=
      professionalStatusRank(professional.verificationStatus)
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "This Professional already has this verification level or higher.",
      );
    }
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      requestedLevel: args.requestedLevel,
      applicantStatement: sanitizeVerificationStatement(args.applicantStatement),
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const updateCompanyVerificationDraft = mutation({
  args: {
    requestId: v.id("companyVerificationRequests"),
    requestedLevel: companyVerificationLevelValidator,
    applicantStatement: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "draft") {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "Only a draft verification request can be updated.",
      );
    }
    const { company } = await requireCompanyVerificationOwner(
      ctx,
      request.companyId,
    );
    if (
      companyLevelRank(args.requestedLevel) <=
      companyStatusRank(company.verificationStatus)
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "This Company already has this verification level or higher.",
      );
    }
    await ctx.db.patch("companyVerificationRequests", request._id, {
      requestedLevel: args.requestedLevel,
      applicantStatement: sanitizeVerificationStatement(args.applicantStatement),
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const attachProfessionalVerificationEvidence = mutation({
  args: {
    requestId: v.id("professionalVerificationRequests"),
    storageId: v.id("_storage"),
    kind: professionalEvidenceKindValidator,
    fileName: v.string(),
    contentType: v.string(),
  },
  returns: v.id("professionalVerificationEvidence"),
  handler: async (ctx, args) => {
    const { grant, blob } = await claimVerificationUpload(ctx, args.storageId, {
      kind: "professional",
      requestId: args.requestId,
    });
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || !isMutableEvidenceStatus(request.status)) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "Evidence can only be attached to a draft or information-request.",
      );
    }
    const { countryUser } = await requireProfessionalVerificationOwner(
      ctx,
      request.professionalId,
    );
    const existing = await listProfessionalEvidence(ctx, request._id);
    if (existing.length >= MAXIMUM_EVIDENCE_FILES_PER_REQUEST) {
      verificationError(
        "VERIFICATION_EVIDENCE_LIMIT",
        "This request already has the maximum number of evidence files.",
      );
    }
    const metadata = readStorageMetadata(blob, args.contentType);
    await ctx.db.patch("verificationUploadGrants", grant._id, {
      consumedStorageId: args.storageId,
    });
    const now = Date.now();
    const evidenceId = await ctx.db.insert("professionalVerificationEvidence", {
      requestId: request._id,
      storageId: args.storageId,
      kind: args.kind,
      fileName: sanitizeEvidenceFileName(args.fileName),
      contentType: metadata.contentType,
      byteSize: metadata.byteSize,
      uploadedByCountryUserId: countryUser._id,
      uploadedAt: now,
    });
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      updatedAt: now,
    });
    return evidenceId;
  },
});

export const attachCompanyVerificationEvidence = mutation({
  args: {
    requestId: v.id("companyVerificationRequests"),
    storageId: v.id("_storage"),
    kind: companyEvidenceKindValidator,
    fileName: v.string(),
    contentType: v.string(),
  },
  returns: v.id("companyVerificationEvidence"),
  handler: async (ctx, args) => {
    const { grant, blob } = await claimVerificationUpload(ctx, args.storageId, {
      kind: "company",
      requestId: args.requestId,
    });
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || !isMutableEvidenceStatus(request.status)) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "Evidence can only be attached to a draft or information-request.",
      );
    }
    const { countryUser } = await requireCompanyVerificationOwner(
      ctx,
      request.companyId,
    );
    const existing = await listCompanyEvidence(ctx, request._id);
    if (existing.length >= MAXIMUM_EVIDENCE_FILES_PER_REQUEST) {
      verificationError(
        "VERIFICATION_EVIDENCE_LIMIT",
        "This request already has the maximum number of evidence files.",
      );
    }
    const metadata = readStorageMetadata(blob, args.contentType);
    await ctx.db.patch("verificationUploadGrants", grant._id, {
      consumedStorageId: args.storageId,
    });
    const now = Date.now();
    const evidenceId = await ctx.db.insert("companyVerificationEvidence", {
      requestId: request._id,
      storageId: args.storageId,
      kind: args.kind,
      fileName: sanitizeEvidenceFileName(args.fileName),
      contentType: metadata.contentType,
      byteSize: metadata.byteSize,
      uploadedByCountryUserId: countryUser._id,
      uploadedAt: now,
    });
    await ctx.db.patch("companyVerificationRequests", request._id, {
      updatedAt: now,
    });
    return evidenceId;
  },
});

export const removeProfessionalVerificationEvidence = mutation({
  args: { evidenceId: v.id("professionalVerificationEvidence") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const evidence = await ctx.db.get(
      "professionalVerificationEvidence",
      args.evidenceId,
    );
    if (evidence === null) {
      verificationError("VERIFICATION_ACTION_FORBIDDEN", "Evidence not found.");
    }
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      evidence.requestId,
    );
    if (request === null || !isMutableEvidenceStatus(request.status)) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "Evidence can only be removed before review is complete.",
      );
    }
    await requireProfessionalVerificationOwner(ctx, request.professionalId);
    await ctx.storage.delete(evidence.storageId);
    await ctx.db.delete(evidence._id);
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const removeCompanyVerificationEvidence = mutation({
  args: { evidenceId: v.id("companyVerificationEvidence") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const evidence = await ctx.db.get(
      "companyVerificationEvidence",
      args.evidenceId,
    );
    if (evidence === null) {
      verificationError("VERIFICATION_ACTION_FORBIDDEN", "Evidence not found.");
    }
    const request = await ctx.db.get(
      "companyVerificationRequests",
      evidence.requestId,
    );
    if (request === null || !isMutableEvidenceStatus(request.status)) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "Evidence can only be removed before review is complete.",
      );
    }
    await requireCompanyVerificationOwner(ctx, request.companyId);
    await ctx.storage.delete(evidence.storageId);
    await ctx.db.delete(evidence._id);
    await ctx.db.patch("companyVerificationRequests", request._id, {
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const submitProfessionalVerification = mutation({
  args: { requestId: v.id("professionalVerificationRequests") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "draft") {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only a draft verification request can be submitted.",
      );
    }
    const { professional } = await requireProfessionalVerificationOwner(
      ctx,
      request.professionalId,
    );
    if (
      professionalLevelRank(request.requestedLevel) <=
      professionalStatusRank(professional.verificationStatus)
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "This Professional already has this verification level or higher.",
      );
    }
    const evidence = await listProfessionalEvidence(ctx, request._id);
    assertRequiredProfessionalEvidence(
      request.requestedLevel,
      evidence.map((row) => row.kind),
    );
    const now = Date.now();
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      status: "pending_review",
      submittedAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const submitCompanyVerification = mutation({
  args: { requestId: v.id("companyVerificationRequests") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "draft") {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only a draft verification request can be submitted.",
      );
    }
    const { company } = await requireCompanyVerificationOwner(
      ctx,
      request.companyId,
    );
    if (
      companyLevelRank(request.requestedLevel) <=
      companyStatusRank(company.verificationStatus)
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "This Company already has this verification level or higher.",
      );
    }
    const evidence = await listCompanyEvidence(ctx, request._id);
    assertRequiredCompanyEvidence(
      request.requestedLevel,
      evidence.map((row) => row.kind),
    );
    const now = Date.now();
    await ctx.db.patch("companyVerificationRequests", request._id, {
      status: "pending_review",
      submittedAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const respondToProfessionalVerification = mutation({
  args: {
    requestId: v.id("professionalVerificationRequests"),
    response: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "needs_more_information") {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "This verification request cannot be updated.",
      );
    }
    await requireProfessionalVerificationOwner(ctx, request.professionalId);
    const evidence = await listProfessionalEvidence(ctx, request._id);
    assertRequiredProfessionalEvidence(
      request.requestedLevel,
      evidence.map((row) => row.kind),
    );
    const now = Date.now();
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      status: "pending_review",
      applicantResponse: sanitizeVerificationResponse(args.response),
      applicantRespondedAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const respondToCompanyVerification = mutation({
  args: {
    requestId: v.id("companyVerificationRequests"),
    response: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "needs_more_information") {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "This verification request cannot be updated.",
      );
    }
    await requireCompanyVerificationOwner(ctx, request.companyId);
    const evidence = await listCompanyEvidence(ctx, request._id);
    assertRequiredCompanyEvidence(
      request.requestedLevel,
      evidence.map((row) => row.kind),
    );
    const now = Date.now();
    await ctx.db.patch("companyVerificationRequests", request._id, {
      status: "pending_review",
      applicantResponse: sanitizeVerificationResponse(args.response),
      applicantRespondedAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const withdrawProfessionalVerification = mutation({
  args: { requestId: v.id("professionalVerificationRequests") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || !isOpenVerificationStatus(request.status)) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "This verification request cannot be withdrawn.",
      );
    }
    await requireProfessionalVerificationOwner(ctx, request.professionalId);
    const now = Date.now();
    if (request.status === "draft") {
      const evidence = await listProfessionalEvidence(ctx, request._id);
      await Promise.all(
        evidence.map(async (row) => {
          await ctx.storage.delete(row.storageId);
          await ctx.db.delete(row._id);
        }),
      );
    }
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      status: "withdrawn",
      withdrawnAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const withdrawCompanyVerification = mutation({
  args: { requestId: v.id("companyVerificationRequests") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || !isOpenVerificationStatus(request.status)) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "This verification request cannot be withdrawn.",
      );
    }
    await requireCompanyVerificationOwner(ctx, request.companyId);
    const now = Date.now();
    if (request.status === "draft") {
      const evidence = await listCompanyEvidence(ctx, request._id);
      await Promise.all(
        evidence.map(async (row) => {
          await ctx.storage.delete(row.storageId);
          await ctx.db.delete(row._id);
        }),
      );
    }
    await ctx.db.patch("companyVerificationRequests", request._id, {
      status: "withdrawn",
      withdrawnAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const requestProfessionalVerificationInformation = mutation({
  args: {
    requestId: v.id("professionalVerificationRequests"),
    message: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "pending_review") {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only a pending verification request can require more information.",
      );
    }
    const now = Date.now();
    await requestMoreProfessionalVerificationInformation(
      ctx,
      request,
      reviewer._id,
      args.message,
      now,
    );
    await notifyVerificationRequester(ctx, request.submittedByCountryUserId, { kind: "professional", id: request.professionalId }, request._id, "information_requested", now, sanitizeVerificationMessage(args.message, "message"));
    return null;
  },
});

export const requestCompanyVerificationInformation = mutation({
  args: {
    requestId: v.id("companyVerificationRequests"),
    message: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "pending_review") {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only a pending verification request can require more information.",
      );
    }
    const now = Date.now();
    await requestMoreCompanyVerificationInformation(
      ctx,
      request,
      reviewer._id,
      args.message,
      now,
    );
    await notifyVerificationRequester(ctx, request.submittedByCountryUserId, { kind: "company", id: request.companyId }, request._id, "information_requested", now, sanitizeVerificationMessage(args.message, "message"));
    return null;
  },
});

export const rejectProfessionalVerification = mutation({
  args: {
    requestId: v.id("professionalVerificationRequests"),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (
      request === null ||
      (request.status !== "pending_review" &&
        request.status !== "needs_more_information")
    ) {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only an open submitted verification request can be rejected.",
      );
    }
    const now = Date.now();
    const reason = sanitizeVerificationMessage(args.reason, "reason");
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      status: "rejected",
      decisionReason: reason,
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      rejectedAt: now,
      updatedAt: now,
    });
    await notifyVerificationRequester(ctx, request.submittedByCountryUserId, { kind: "professional", id: request.professionalId }, request._id, "rejected", now, reason);
    return null;
  },
});

export const rejectCompanyVerification = mutation({
  args: {
    requestId: v.id("companyVerificationRequests"),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (
      request === null ||
      (request.status !== "pending_review" &&
        request.status !== "needs_more_information")
    ) {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only an open submitted verification request can be rejected.",
      );
    }
    const now = Date.now();
    const reason = sanitizeVerificationMessage(args.reason, "reason");
    await ctx.db.patch("companyVerificationRequests", request._id, {
      status: "rejected",
      decisionReason: reason,
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      rejectedAt: now,
      updatedAt: now,
    });
    await notifyVerificationRequester(ctx, request.submittedByCountryUserId, { kind: "company", id: request.companyId }, request._id, "rejected", now, reason);
    return null;
  },
});

export const approveProfessionalVerification = mutation({
  args: { requestId: v.id("professionalVerificationRequests") },
  returns: v.object({
    verificationStatus: v.union(
      v.literal("identity_verified"),
      v.literal("professional_verified"),
    ),
  }),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "pending_review") {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only a pending verification request can be approved.",
      );
    }
    const professional = await ctx.db.get(
      "professionals",
      request.professionalId,
    );
    if (professional === null || professional.profileStatus === "archived") {
      verificationError(
        "VERIFICATION_TARGET_UNAVAILABLE",
        "The Professional is no longer available.",
      );
    }
    const submitter = await ctx.db.get(
      "countryUsers",
      request.submittedByCountryUserId,
    );
    if (submitter === null || submitter.status !== "active") {
      verificationError(
        "VERIFICATION_SUBMITTER_INACTIVE",
        "The submitter must be an active Morocco Country User.",
      );
    }
    const evidence = await listProfessionalEvidence(ctx, request._id);
    assertRequiredProfessionalEvidence(
      request.requestedLevel,
      evidence.map((row) => row.kind),
    );
    const now = Date.now();
    const verificationStatus = nextProfessionalVerificationStatus(
      professional.verificationStatus,
      request.requestedLevel,
    );
    await ctx.db.patch("professionals", professional._id, {
      verificationStatus,
      updatedAt: now,
    });
    await ctx.db.patch("professionalVerificationRequests", request._id, {
      status: "approved",
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      approvedAt: now,
      updatedAt: now,
    });
    await notifyVerificationRequester(ctx, request.submittedByCountryUserId, { kind: "professional", id: request.professionalId }, request._id, "approved", now);
    if (
      verificationStatus !== "identity_verified" &&
      verificationStatus !== "professional_verified"
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "Approval must raise verification status.",
      );
    }
    return { verificationStatus };
  },
});

export const approveCompanyVerification = mutation({
  args: { requestId: v.id("companyVerificationRequests") },
  returns: v.object({
    verificationStatus: v.union(
      v.literal("identity_verified"),
      v.literal("company_verified"),
    ),
  }),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const request = await ctx.db.get(
      "companyVerificationRequests",
      args.requestId,
    );
    if (request === null || request.status !== "pending_review") {
      verificationError(
        "INVALID_VERIFICATION_STATUS_TRANSITION",
        "Only a pending verification request can be approved.",
      );
    }
    const company = await ctx.db.get("companies", request.companyId);
    if (company === null || company.profileStatus === "archived") {
      verificationError(
        "VERIFICATION_TARGET_UNAVAILABLE",
        "The Company is no longer available.",
      );
    }
    const submitter = await ctx.db.get(
      "countryUsers",
      request.submittedByCountryUserId,
    );
    if (submitter === null || submitter.status !== "active") {
      verificationError(
        "VERIFICATION_SUBMITTER_INACTIVE",
        "The submitter must be an active Morocco Country User.",
      );
    }
    const evidence = await listCompanyEvidence(ctx, request._id);
    assertRequiredCompanyEvidence(
      request.requestedLevel,
      evidence.map((row) => row.kind),
    );
    const now = Date.now();
    const verificationStatus = nextCompanyVerificationStatus(
      company.verificationStatus,
      request.requestedLevel,
    );
    await ctx.db.patch("companies", company._id, {
      verificationStatus,
      updatedAt: now,
    });
    await ctx.db.patch("companyVerificationRequests", request._id, {
      status: "approved",
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      approvedAt: now,
      updatedAt: now,
    });
    await notifyVerificationRequester(ctx, request.submittedByCountryUserId, { kind: "company", id: request.companyId }, request._id, "approved", now);
    if (
      verificationStatus !== "identity_verified" &&
      verificationStatus !== "company_verified"
    ) {
      verificationError(
        "VERIFICATION_LEVEL_UNAVAILABLE",
        "Approval must raise verification status.",
      );
    }
    return { verificationStatus };
  },
});

export const revokeProfessionalVerification = mutation({
  args: {
    professionalId: v.id("professionals"),
    reason: v.string(),
  },
  returns: v.object({
    previousStatus: v.union(
      v.literal("identity_verified"),
      v.literal("professional_verified"),
    ),
    verificationStatus: v.literal("unverified"),
  }),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const result = await revokeProfessionalListingVerification(
      ctx,
      args.professionalId,
      reviewer._id,
      args.reason,
    );
    // Verification is owner-only, so the listing's owners are its requesters.
    const reason = sanitizeVerificationMessage(args.reason, "reason");
    await scheduleListingOwnersNotification(ctx, { kind: "professional", id: args.professionalId }, (listing) => ({
      type: "verification_decision", decision: "revoked", listing, ...(reason ? { reason } : {}),
    }), `verification-revoked/${args.professionalId}/${Date.now()}`);
    return result;
  },
});

export const revokeCompanyVerification = mutation({
  args: {
    companyId: v.id("companies"),
    reason: v.string(),
  },
  returns: v.object({
    previousStatus: v.union(
      v.literal("identity_verified"),
      v.literal("company_verified"),
    ),
    verificationStatus: v.literal("unverified"),
  }),
  handler: async (ctx, args) => {
    const reviewer = await requireVerificationReviewer(ctx);
    const result = await revokeCompanyListingVerification(
      ctx,
      args.companyId,
      reviewer._id,
      args.reason,
    );
    // Verification is owner-only, so the listing's owners are its requesters.
    const reason = sanitizeVerificationMessage(args.reason, "reason");
    await scheduleListingOwnersNotification(ctx, { kind: "company", id: args.companyId }, (listing) => ({
      type: "verification_decision", decision: "revoked", listing, ...(reason ? { reason } : {}),
    }), `verification-revoked/${args.companyId}/${Date.now()}`);
    return result;
  },
});
