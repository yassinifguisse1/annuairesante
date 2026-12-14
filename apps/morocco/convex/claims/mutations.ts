import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { LeadProviderRef } from "../leads/validators";
import { scheduleListingNotification } from "../notifications/delivery";

import { mutation } from "../listingQuality/trackedMutation";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import {
  assertClaimantOpenClaimCapacity,
  claimError,
  enforceClaimNetworkLimit,
  MAXIMUM_OPEN_CLAIMS_PER_TARGET,
  findLatestCompanyClaim,
  findLatestProfessionalClaim,
  grantCompanyOwnerMembership,
  grantProfessionalOwnerMembership,
  hasActiveCompanyMembership,
  hasActiveProfessionalMembership,
  isOpenClaimStatus,
  listOpenCompanyClaims,
  listOpenProfessionalClaims,
  normalizeClaimSlug,
  requestMoreCompanyClaimInformation,
  requestMoreProfessionalClaimInformation,
  requireClaimant,
  requireClaimsManager,
  sanitizeClaimMessage,
  sanitizeClaimResponse,
  sanitizeClaimStatement,
  sanitizeOptionalClaimEmail,
  sanitizeOptionalClaimPhone,
  serializeCompanyClaimDecision,
  serializeProfessionalClaimDecision,
} from "./helpers";
import { companyClaimantRelationshipValidator } from "./validators";

const submissionArgs = {
  slug: v.string(),
  claimantStatement: v.string(),
  contactEmail: v.optional(v.string()),
  contactPhone: v.optional(v.string()),
};

const submissionResult = v.object({
  created: v.boolean(),
  status: v.union(
    v.literal("pending_review"),
    v.literal("needs_more_information"),
  ),
});

/** Emails the Claimant about a decision or an information request (S2). */
async function notifyClaimant(
  ctx: MutationCtx,
  claimantCountryUserId: Id<"countryUsers">,
  provider: LeadProviderRef,
  claimId: string,
  decision: "approved" | "rejected" | "information_requested",
  now: number,
  reason?: string,
) {
  await scheduleListingNotification(ctx, claimantCountryUserId, provider, (listing) => ({
    type: "claim_decision", decision, listing, ...(reason ? { reason } : {}),
  }), `claim/${claimId}/${decision}/${now}`);
}

export const submitProfessionalClaim = mutation({
  args: {
    ...submissionArgs,
    claimantSelfAttestation: v.boolean(),
  },
  returns: submissionResult.extend({ claimId: v.id("professionalClaims") }),
  handler: async (ctx, args) => {
    const claimant = await requireClaimant(ctx);
    await assertCanHoldProviderMembership(ctx, claimant._id);
    if (!args.claimantSelfAttestation) {
      claimError(
        "PROFESSIONAL_SELF_ATTESTATION_REQUIRED",
        "Confirm that you are the person represented by this listing.",
      );
    }
    const slug = normalizeClaimSlug(args.slug);
    if (slug === null) {
      claimError("CLAIM_TARGET_NOT_FOUND", "Published listing not found.");
    }
    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (professional === null || professional.profileStatus !== "published") {
      claimError("CLAIM_TARGET_NOT_FOUND", "Published listing not found.");
    }
    if (await hasActiveProfessionalMembership(ctx, professional._id)) {
      claimError(
        "CLAIM_TARGET_MANAGED",
        "This listing is already managed and cannot be claimed.",
      );
    }

    const latest = await findLatestProfessionalClaim(
      ctx,
      claimant._id,
      professional._id,
    );
    if (latest !== null && isOpenClaimStatus(latest.status)) {
      return { claimId: latest._id, created: false, status: latest.status };
    }
    await assertClaimantOpenClaimCapacity(ctx, "professionalClaims", claimant._id);
    const openClaims = await listOpenProfessionalClaims(ctx, professional._id);
    if (openClaims.length >= MAXIMUM_OPEN_CLAIMS_PER_TARGET) {
      claimError(
        "CLAIM_TARGET_LIMIT",
        "This listing has reached the open-claim review limit.",
      );
    }

    const now = Date.now();
    const contactEmail = sanitizeOptionalClaimEmail(args.contactEmail);
    const contactPhone = sanitizeOptionalClaimPhone(args.contactPhone);
    await enforceClaimNetworkLimit(ctx, professional._id, now);
    const claimId = await ctx.db.insert("professionalClaims", {
      professionalId: professional._id,
      claimantCountryUserId: claimant._id,
      claimantSelfAttestation: true,
      status: "pending_review",
      claimantStatement: sanitizeClaimStatement(args.claimantStatement),
      ...(contactEmail === undefined ? {} : { contactEmail }),
      ...(contactPhone === undefined ? {} : { contactPhone }),
      submittedAt: now,
      updatedAt: now,
    });
    return { claimId, created: true, status: "pending_review" as const };
  },
});

export const submitCompanyClaim = mutation({
  args: {
    ...submissionArgs,
    claimantRelationship: companyClaimantRelationshipValidator,
  },
  returns: submissionResult.extend({ claimId: v.id("companyClaims") }),
  handler: async (ctx, args) => {
    const claimant = await requireClaimant(ctx);
    await assertCanHoldProviderMembership(ctx, claimant._id);
    const slug = normalizeClaimSlug(args.slug);
    if (slug === null) {
      claimError("CLAIM_TARGET_NOT_FOUND", "Published listing not found.");
    }
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (company === null || company.profileStatus !== "published") {
      claimError("CLAIM_TARGET_NOT_FOUND", "Published listing not found.");
    }
    if (await hasActiveCompanyMembership(ctx, company._id)) {
      claimError(
        "CLAIM_TARGET_MANAGED",
        "This listing is already managed and cannot be claimed.",
      );
    }

    const latest = await findLatestCompanyClaim(ctx, claimant._id, company._id);
    if (latest !== null && isOpenClaimStatus(latest.status)) {
      return { claimId: latest._id, created: false, status: latest.status };
    }
    await assertClaimantOpenClaimCapacity(ctx, "companyClaims", claimant._id);
    const openClaims = await listOpenCompanyClaims(ctx, company._id);
    if (openClaims.length >= MAXIMUM_OPEN_CLAIMS_PER_TARGET) {
      claimError(
        "CLAIM_TARGET_LIMIT",
        "This listing has reached the open-claim review limit.",
      );
    }

    const now = Date.now();
    const contactEmail = sanitizeOptionalClaimEmail(args.contactEmail);
    const contactPhone = sanitizeOptionalClaimPhone(args.contactPhone);
    await enforceClaimNetworkLimit(ctx, company._id, now);
    const claimId = await ctx.db.insert("companyClaims", {
      companyId: company._id,
      claimantCountryUserId: claimant._id,
      claimantRelationship: args.claimantRelationship,
      status: "pending_review",
      claimantStatement: sanitizeClaimStatement(args.claimantStatement),
      ...(contactEmail === undefined ? {} : { contactEmail }),
      ...(contactPhone === undefined ? {} : { contactPhone }),
      submittedAt: now,
      updatedAt: now,
    });
    return { claimId, created: true, status: "pending_review" as const };
  },
});

export const withdrawProfessionalClaim = mutation({
  args: { claimId: v.id("professionalClaims") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claimant = await requireClaimant(ctx);
    const claim = await ctx.db.get("professionalClaims", args.claimId);
    if (
      claim === null ||
      claim.claimantCountryUserId !== claimant._id ||
      !isOpenClaimStatus(claim.status)
    ) {
      claimError("CLAIM_ACTION_FORBIDDEN", "This claim cannot be withdrawn.");
    }
    const now = Date.now();
    await ctx.db.patch("professionalClaims", claim._id, {
      status: "withdrawn",
      withdrawnAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const withdrawCompanyClaim = mutation({
  args: { claimId: v.id("companyClaims") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claimant = await requireClaimant(ctx);
    const claim = await ctx.db.get("companyClaims", args.claimId);
    if (
      claim === null ||
      claim.claimantCountryUserId !== claimant._id ||
      !isOpenClaimStatus(claim.status)
    ) {
      claimError("CLAIM_ACTION_FORBIDDEN", "This claim cannot be withdrawn.");
    }
    const now = Date.now();
    await ctx.db.patch("companyClaims", claim._id, {
      status: "withdrawn",
      withdrawnAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const respondToProfessionalClaim = mutation({
  args: { claimId: v.id("professionalClaims"), response: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claimant = await requireClaimant(ctx);
    const claim = await ctx.db.get("professionalClaims", args.claimId);
    if (
      claim === null ||
      claim.claimantCountryUserId !== claimant._id ||
      claim.status !== "needs_more_information"
    ) {
      claimError("CLAIM_ACTION_FORBIDDEN", "This claim cannot be updated.");
    }
    const now = Date.now();
    await ctx.db.patch("professionalClaims", claim._id, {
      status: "pending_review",
      claimantResponse: sanitizeClaimResponse(args.response),
      claimantRespondedAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const respondToCompanyClaim = mutation({
  args: { claimId: v.id("companyClaims"), response: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claimant = await requireClaimant(ctx);
    const claim = await ctx.db.get("companyClaims", args.claimId);
    if (
      claim === null ||
      claim.claimantCountryUserId !== claimant._id ||
      claim.status !== "needs_more_information"
    ) {
      claimError("CLAIM_ACTION_FORBIDDEN", "This claim cannot be updated.");
    }
    const now = Date.now();
    await ctx.db.patch("companyClaims", claim._id, {
      status: "pending_review",
      claimantResponse: sanitizeClaimResponse(args.response),
      claimantRespondedAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export const requestProfessionalClaimInformation = mutation({
  args: { claimId: v.id("professionalClaims"), message: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireClaimsManager(ctx);
    const claim = await ctx.db.get("professionalClaims", args.claimId);
    if (claim === null || claim.status !== "pending_review") {
      claimError(
        "INVALID_CLAIM_STATUS_TRANSITION",
        "Only a pending claim can require more information.",
      );
    }
    const now = Date.now();
    await requestMoreProfessionalClaimInformation(
      ctx,
      claim,
      reviewer._id,
      args.message,
      now,
    );
    await notifyClaimant(ctx, claim.claimantCountryUserId, { kind: "professional", id: claim.professionalId }, claim._id, "information_requested", now, sanitizeClaimMessage(args.message, "message"));
    return null;
  },
});

export const requestCompanyClaimInformation = mutation({
  args: { claimId: v.id("companyClaims"), message: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireClaimsManager(ctx);
    const claim = await ctx.db.get("companyClaims", args.claimId);
    if (claim === null || claim.status !== "pending_review") {
      claimError(
        "INVALID_CLAIM_STATUS_TRANSITION",
        "Only a pending claim can require more information.",
      );
    }
    const now = Date.now();
    await requestMoreCompanyClaimInformation(
      ctx,
      claim,
      reviewer._id,
      args.message,
      now,
    );
    await notifyClaimant(ctx, claim.claimantCountryUserId, { kind: "company", id: claim.companyId }, claim._id, "information_requested", now, sanitizeClaimMessage(args.message, "message"));
    return null;
  },
});

export const rejectProfessionalClaim = mutation({
  args: { claimId: v.id("professionalClaims"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireClaimsManager(ctx);
    const claim = await ctx.db.get("professionalClaims", args.claimId);
    if (claim === null || !isOpenClaimStatus(claim.status)) {
      claimError(
        "INVALID_CLAIM_STATUS_TRANSITION",
        "Only an open claim can be rejected.",
      );
    }
    const now = Date.now();
    const reason = sanitizeClaimMessage(args.reason, "reason");
    await ctx.db.patch("professionalClaims", claim._id, {
      status: "rejected",
      decisionReason: reason,
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      rejectedAt: now,
      updatedAt: now,
    });
    await notifyClaimant(ctx, claim.claimantCountryUserId, { kind: "professional", id: claim.professionalId }, claim._id, "rejected", now, reason);
    return null;
  },
});

export const rejectCompanyClaim = mutation({
  args: { claimId: v.id("companyClaims"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const reviewer = await requireClaimsManager(ctx);
    const claim = await ctx.db.get("companyClaims", args.claimId);
    if (claim === null || !isOpenClaimStatus(claim.status)) {
      claimError(
        "INVALID_CLAIM_STATUS_TRANSITION",
        "Only an open claim can be rejected.",
      );
    }
    const now = Date.now();
    const reason = sanitizeClaimMessage(args.reason, "reason");
    await ctx.db.patch("companyClaims", claim._id, {
      status: "rejected",
      decisionReason: reason,
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      rejectedAt: now,
      updatedAt: now,
    });
    await notifyClaimant(ctx, claim.claimantCountryUserId, { kind: "company", id: claim.companyId }, claim._id, "rejected", now, reason);
    return null;
  },
});

const professionalApprovalResult = v.object({
  outcome: v.union(v.literal("approved"), v.literal("superseded")),
  membershipId: v.union(v.id("professionalMembers"), v.null()),
});

export const approveProfessionalClaim = mutation({
  args: { claimId: v.id("professionalClaims") },
  returns: professionalApprovalResult,
  handler: async (ctx, args) => {
    const reviewer = await requireClaimsManager(ctx);
    const claim = await ctx.db.get("professionalClaims", args.claimId);
    if (claim === null || claim.status !== "pending_review") {
      claimError(
        "INVALID_CLAIM_STATUS_TRANSITION",
        "Only a pending claim can be approved.",
      );
    }
    const professional = await ctx.db.get(
      "professionals",
      claim.professionalId,
    );
    if (professional === null || professional.profileStatus !== "published") {
      claimError(
        "CLAIM_TARGET_UNAVAILABLE",
        "The published Professional is no longer available.",
      );
    }
    const now = Date.now();
    await serializeProfessionalClaimDecision(ctx, professional._id, now);
    const openClaims = await listOpenProfessionalClaims(ctx, professional._id);
    if (await hasActiveProfessionalMembership(ctx, professional._id)) {
      await Promise.all(
        openClaims.map((openClaim) =>
          ctx.db.patch("professionalClaims", openClaim._id, {
            status: "superseded",
            reviewedByCountryUserId: reviewer._id,
            reviewedAt: now,
            supersededAt: now,
            updatedAt: now,
          }),
        ),
      );
      return { outcome: "superseded" as const, membershipId: null };
    }
    const claimant = await ctx.db.get(
      "countryUsers",
      claim.claimantCountryUserId,
    );
    if (claimant === null || claimant.status !== "active") {
      claimError(
        "CLAIMANT_INACTIVE",
        "The claimant must be an active Morocco Country User.",
      );
    }
    const membershipId = await grantProfessionalOwnerMembership(
      ctx,
      professional._id,
      claimant,
    );
    await ctx.db.patch("professionalClaims", claim._id, {
      status: "approved",
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      approvedAt: now,
      updatedAt: now,
    });
    await notifyClaimant(ctx, claim.claimantCountryUserId, { kind: "professional", id: claim.professionalId }, claim._id, "approved", now);
    await Promise.all(
      openClaims
        .filter((openClaim) => openClaim._id !== claim._id)
        .map((openClaim) =>
          ctx.db.patch("professionalClaims", openClaim._id, {
            status: "superseded",
            reviewedByCountryUserId: reviewer._id,
            reviewedAt: now,
            supersededAt: now,
            updatedAt: now,
          }),
        ),
    );
    return { outcome: "approved" as const, membershipId };
  },
});

const companyApprovalResult = v.object({
  outcome: v.union(v.literal("approved"), v.literal("superseded")),
  membershipId: v.union(v.id("companyMembers"), v.null()),
});

export const approveCompanyClaim = mutation({
  args: { claimId: v.id("companyClaims") },
  returns: companyApprovalResult,
  handler: async (ctx, args) => {
    const reviewer = await requireClaimsManager(ctx);
    const claim = await ctx.db.get("companyClaims", args.claimId);
    if (claim === null || claim.status !== "pending_review") {
      claimError(
        "INVALID_CLAIM_STATUS_TRANSITION",
        "Only a pending claim can be approved.",
      );
    }
    const company = await ctx.db.get("companies", claim.companyId);
    if (company === null || company.profileStatus !== "published") {
      claimError(
        "CLAIM_TARGET_UNAVAILABLE",
        "The published Company is no longer available.",
      );
    }
    const now = Date.now();
    await serializeCompanyClaimDecision(ctx, company._id, now);
    const openClaims = await listOpenCompanyClaims(ctx, company._id);
    if (await hasActiveCompanyMembership(ctx, company._id)) {
      await Promise.all(
        openClaims.map((openClaim) =>
          ctx.db.patch("companyClaims", openClaim._id, {
            status: "superseded",
            reviewedByCountryUserId: reviewer._id,
            reviewedAt: now,
            supersededAt: now,
            updatedAt: now,
          }),
        ),
      );
      return { outcome: "superseded" as const, membershipId: null };
    }
    const claimant = await ctx.db.get(
      "countryUsers",
      claim.claimantCountryUserId,
    );
    if (claimant === null || claimant.status !== "active") {
      claimError(
        "CLAIMANT_INACTIVE",
        "The claimant must be an active Morocco Country User.",
      );
    }
    const membershipId = await grantCompanyOwnerMembership(
      ctx,
      company._id,
      claimant,
    );
    await ctx.db.patch("companyClaims", claim._id, {
      status: "approved",
      reviewedByCountryUserId: reviewer._id,
      reviewedAt: now,
      approvedAt: now,
      updatedAt: now,
    });
    await notifyClaimant(ctx, claim.claimantCountryUserId, { kind: "company", id: claim.companyId }, claim._id, "approved", now);
    await Promise.all(
      openClaims
        .filter((openClaim) => openClaim._id !== claim._id)
        .map((openClaim) =>
          ctx.db.patch("companyClaims", openClaim._id, {
            status: "superseded",
            reviewedByCountryUserId: reviewer._id,
            reviewedAt: now,
            supersededAt: now,
            updatedAt: now,
          }),
        ),
    );
    return { outcome: "approved" as const, membershipId };
  },
});
