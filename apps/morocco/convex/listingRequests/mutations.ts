import { isValidSlug } from "@annuaire-sante/seo/slug";
import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { mutation, type MutationCtx } from "../_generated/server";
import { rejectSuspendedSession } from "../users/helpers";
import {
  UPLOAD_GRANT_CLOCK_SKEW_MS,
  UPLOAD_GRANT_WINDOW_MS,
  readStorageMetadata,
  sanitizeEvidenceFileName,
} from "../verification/helpers";
import {
  REQUEST_LIMIT_GLOBAL,
  REQUEST_LIMIT_PER_EMAIL,
  REQUEST_LIMIT_PER_TARGET,
  REQUEST_RATE_LIMIT_WINDOW_MS,
  REQUEST_UPLOADS_GLOBAL,
  REQUEST_UPLOADS_PER_TOKEN,
  assertRequestHoneypotEmpty,
  canTransitionListingRequest,
  digestRateLimitValue,
  enforcePublicRequestRateLimit,
  isClosedListingRequestStatus,
  listingRequestError,
  normalizeRequestMessage,
  normalizeRequestSubmissionToken,
  normalizeRequesterEmail,
  normalizeRequesterName,
  requireListingRequest,
  requireListingRequestReviewer,
  sanitizeInternalNote,
  sanitizeResolutionReason,
} from "./helpers";
import {
  listingRequestRelationshipValidator,
  listingRequestStatusValidator,
  listingRequestTargetKindValidator,
  listingRequestTypeValidator,
} from "./validators";

/**
 * Mints an upload URL for one optional supporting file. Anonymous callers are
 * limited per browser submission token and globally; the blob is tied to the
 * token through a grant so the scheduled sweep can remove abandoned uploads.
 */
export const generateListingRequestUploadUrl = mutation({
  args: { submissionToken: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    await rejectSuspendedSession(ctx);
    const submissionToken = normalizeRequestSubmissionToken(args.submissionToken);
    const now = Date.now();
    await enforcePublicRequestRateLimit(
      ctx, `upload:token:${submissionToken}`, REQUEST_UPLOADS_PER_TOKEN, REQUEST_RATE_LIMIT_WINDOW_MS, now,
    );
    await enforcePublicRequestRateLimit(
      ctx, "upload:global", REQUEST_UPLOADS_GLOBAL, REQUEST_RATE_LIMIT_WINDOW_MS, now,
    );
    await ctx.db.insert("listingRequestUploadGrants", { submissionToken, createdAt: now });
    return await ctx.storage.generateUploadUrl();
  },
});

async function claimRequestUpload(
  ctx: MutationCtx,
  submissionToken: string,
  attachment: { storageId: Id<"_storage">; fileName: string; contentType: string },
) {
  const [requestUse, professionalEvidence, companyEvidence] = await Promise.all([
    ctx.db.query("listingRequests")
      .withIndex("by_attachment_storage", (index) => index.eq("attachmentStorageId", attachment.storageId))
      .first(),
    ctx.db.query("professionalVerificationEvidence")
      .withIndex("by_storage", (index) => index.eq("storageId", attachment.storageId))
      .first(),
    ctx.db.query("companyVerificationEvidence")
      .withIndex("by_storage", (index) => index.eq("storageId", attachment.storageId))
      .first(),
  ]);
  if (requestUse !== null || professionalEvidence !== null || companyEvidence !== null) {
    listingRequestError("INVALID_REQUEST_ATTACHMENT", "This file was already used.");
  }
  const blob = await ctx.db.system.get(attachment.storageId);
  if (blob === null) {
    listingRequestError("INVALID_REQUEST_ATTACHMENT", "Uploaded file was not found.");
  }
  const grants = await ctx.db
    .query("listingRequestUploadGrants")
    .withIndex("by_token_and_created", (index) =>
      index
        .eq("submissionToken", submissionToken)
        .gte("createdAt", blob._creationTime - UPLOAD_GRANT_WINDOW_MS)
        .lte("createdAt", blob._creationTime + UPLOAD_GRANT_CLOCK_SKEW_MS),
    )
    .take(REQUEST_UPLOADS_PER_TOKEN * 2);
  const grant = grants.find((row) => row.consumedStorageId === undefined);
  if (grant === undefined) {
    listingRequestError("INVALID_REQUEST_ATTACHMENT", "This file was not uploaded for this request.");
  }
  const metadata = readStorageMetadata(blob, attachment.contentType);
  await ctx.db.patch("listingRequestUploadGrants", grant._id, { consumedStorageId: attachment.storageId });
  return {
    storageId: attachment.storageId,
    fileName: sanitizeEvidenceFileName(attachment.fileName),
    contentType: metadata.contentType,
    byteSize: metadata.byteSize,
  };
}

async function resolvePublishedTarget(ctx: MutationCtx, targetKind: "professional" | "company", rawSlug: string) {
  const slug = rawSlug.trim();
  if (!isValidSlug(slug)) {
    listingRequestError("LISTING_REQUEST_TARGET_UNAVAILABLE", "This listing is not available.");
  }
  const listing = targetKind === "professional"
    ? await ctx.db.query("professionals").withIndex("by_slug", (index) => index.eq("slug", slug)).unique()
    : await ctx.db.query("companies").withIndex("by_slug", (index) => index.eq("slug", slug)).unique();
  if (listing === null || listing.profileStatus !== "published") {
    listingRequestError("LISTING_REQUEST_TARGET_UNAVAILABLE", "This listing is not available.");
  }
  return listing;
}

/**
 * Public correction, removal, or objection request about a published listing.
 * Callable anonymously. Every field is validated here; the client never sets
 * status, timestamps, or the target ID. Returns only a minimal receipt so no
 * request data leaves the server.
 */
export const submitListingRequest = mutation({
  args: {
    targetKind: listingRequestTargetKindValidator,
    slug: v.string(),
    requestType: listingRequestTypeValidator,
    requesterName: v.string(),
    requesterEmail: v.string(),
    relationship: listingRequestRelationshipValidator,
    message: v.string(),
    submissionToken: v.string(),
    attachment: v.optional(v.object({
      storageId: v.id("_storage"),
      fileName: v.string(),
      contentType: v.string(),
    })),
    /** Non-semantic honeypot; see `LISTING_REQUEST_HONEYPOT_FIELD_NAME`. */
    hpField: v.optional(v.string()),
  },
  returns: v.object({ status: v.literal("received") }),
  handler: async (ctx, args) => {
    await rejectSuspendedSession(ctx);
    assertRequestHoneypotEmpty(args.hpField);
    const submissionToken = normalizeRequestSubmissionToken(args.submissionToken);
    const existing = await ctx.db
      .query("listingRequests")
      .withIndex("by_submission_token", (index) => index.eq("submissionToken", submissionToken))
      .first();
    if (existing !== null) return { status: "received" as const };

    const requesterName = normalizeRequesterName(args.requesterName);
    const email = normalizeRequesterEmail(args.requesterEmail);
    const message = normalizeRequestMessage(args.message);
    const listing = await resolvePublishedTarget(ctx, args.targetKind, args.slug);

    const now = Date.now();
    await enforcePublicRequestRateLimit(
      ctx, "submit:global", REQUEST_LIMIT_GLOBAL, REQUEST_RATE_LIMIT_WINDOW_MS, now,
    );
    await enforcePublicRequestRateLimit(
      ctx, `submit:target:${listing._id}`, REQUEST_LIMIT_PER_TARGET, REQUEST_RATE_LIMIT_WINDOW_MS, now,
    );
    await enforcePublicRequestRateLimit(
      ctx,
      `submit:email:${await digestRateLimitValue(email.normalized)}`,
      REQUEST_LIMIT_PER_EMAIL,
      REQUEST_RATE_LIMIT_WINDOW_MS,
      now,
    );

    const attachment = args.attachment === undefined
      ? undefined
      : await claimRequestUpload(ctx, submissionToken, args.attachment);
    const shared = {
      requestType: args.requestType,
      requesterName,
      requesterEmail: email.display,
      requesterEmailNormalized: email.normalized,
      relationship: args.relationship,
      message,
      ...(attachment === undefined ? {} : { attachment, attachmentStorageId: attachment.storageId }),
      status: "new" as const,
      submissionToken,
      createdAt: now,
      updatedAt: now,
    };
    const requestId = args.targetKind === "professional"
      ? await ctx.db.insert("listingRequests", {
          targetKind: "professional",
          professionalId: listing._id as Id<"professionals">,
          ...shared,
        })
      : await ctx.db.insert("listingRequests", {
          targetKind: "company",
          companyId: listing._id as Id<"companies">,
          ...shared,
        });
    await ctx.db.insert("listingRequestEvents", {
      requestId,
      eventType: "submitted",
      status: "new",
      createdAt: now,
    });
    return { status: "received" as const };
  },
});

/**
 * Moves a request through the admin queue. Resolving or rejecting needs a
 * reason. Resolving never changes the listing: removal is done separately
 * with the listing's own unpublish or archive action.
 */
export const updateListingRequestStatus = mutation({
  args: {
    requestId: v.id("listingRequests"),
    status: listingRequestStatusValidator,
    expectedStatus: listingRequestStatusValidator,
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireListingRequestReviewer(ctx);
    const request = await requireListingRequest(ctx, args.requestId);
    if (request.status !== args.expectedStatus) {
      listingRequestError("LISTING_REQUEST_STATUS_CHANGED", "The request status changed. Reload and try again.");
    }
    if (request.status === args.status) return null;
    if (!canTransitionListingRequest(request.status, args.status)) {
      listingRequestError("INVALID_LISTING_REQUEST_TRANSITION", "This status change is not allowed.");
    }
    const closing = isClosedListingRequestStatus(args.status);
    const reason = closing
      ? sanitizeResolutionReason(args.reason ?? "")
      : args.reason === undefined || args.reason.trim() === "" ? undefined : sanitizeResolutionReason(args.reason);
    const now = Math.max(Date.now(), request.updatedAt + 1);
    await ctx.db.patch("listingRequests", request._id, {
      status: args.status,
      updatedAt: now,
      ...(closing
        ? { resolutionReason: reason, decidedByCountryUserId: actor._id, decidedAt: now }
        : { resolutionReason: undefined, decidedByCountryUserId: undefined, decidedAt: undefined }),
    });
    await ctx.db.insert("listingRequestEvents", {
      requestId: request._id,
      eventType: "status_changed",
      previousStatus: request.status,
      status: args.status,
      ...(reason === undefined ? {} : { reason }),
      actorCountryUserId: actor._id,
      createdAt: now,
    });
    return null;
  },
});

/** Adds an internal note. Notes are never shown to the requester. */
export const addListingRequestNote = mutation({
  args: { requestId: v.id("listingRequests"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireListingRequestReviewer(ctx);
    const request = await requireListingRequest(ctx, args.requestId);
    const note = sanitizeInternalNote(args.note);
    const now = Math.max(Date.now(), request.updatedAt + 1);
    await ctx.db.patch("listingRequests", request._id, { updatedAt: now });
    await ctx.db.insert("listingRequestEvents", {
      requestId: request._id,
      eventType: "note_added",
      note,
      actorCountryUserId: actor._id,
      createdAt: now,
    });
    return null;
  },
});
