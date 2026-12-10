import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { internalQuery, query, type QueryCtx } from "../_generated/server";
import { hasPermission } from "../authorization/helpers";
import { listingProfileStatusValidator } from "../providers/validators";
import {
  MAXIMUM_REQUEST_EVENTS,
  getListingRequestTarget,
  listingRequestError,
  requireListingRequestReviewer,
} from "./helpers";
import {
  listingRequestEventTypeValidator,
  listingRequestRelationshipValidator,
  listingRequestStatusValidator,
  listingRequestTargetKindValidator,
  listingRequestTypeValidator,
  type ListingRequestStatus,
  type ListingRequestType,
} from "./validators";

const nullableString = v.union(v.string(), v.null());
const targetValidator = v.union(
  v.object({
    kind: listingRequestTargetKindValidator,
    slug: v.string(),
    displayName: v.string(),
    profileStatus: listingProfileStatusValidator,
  }),
  v.null(),
);

const listItemValidator = v.object({
  _id: v.id("listingRequests"),
  requestType: listingRequestTypeValidator,
  status: listingRequestStatusValidator,
  relationship: listingRequestRelationshipValidator,
  targetKind: listingRequestTargetKindValidator,
  target: targetValidator,
  hasAttachment: v.boolean(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

async function presentTarget(ctx: QueryCtx, request: Doc<"listingRequests">) {
  const target = await getListingRequestTarget(ctx, request);
  return target === null
    ? null
    : { kind: target.kind, slug: target.slug, displayName: target.displayName, profileStatus: target.profileStatus };
}

function candidateRequests(ctx: QueryCtx, status?: ListingRequestStatus, requestType?: ListingRequestType) {
  const requests = ctx.db.query("listingRequests");
  if (status !== undefined && requestType !== undefined) {
    return requests.withIndex("by_type_status_and_created", (index) =>
      index.eq("requestType", requestType).eq("status", status));
  }
  if (status !== undefined) {
    return requests.withIndex("by_status_and_created", (index) => index.eq("status", status));
  }
  if (requestType !== undefined) {
    return requests.withIndex("by_type_and_created", (index) => index.eq("requestType", requestType));
  }
  return requests.withIndex("by_created");
}

/** Gates the admin queue page and tells it which listing actions to offer. */
export const getListingRequestAccess = query({
  args: {},
  returns: v.object({
    canPublishProfessionals: v.boolean(),
    canPublishCompanies: v.boolean(),
  }),
  handler: async (ctx) => {
    const actor = await requireListingRequestReviewer(ctx);
    const [canPublishProfessionals, canPublishCompanies] = await Promise.all([
      hasPermission(ctx, actor._id, "professionals.publish"),
      hasPermission(ctx, actor._id, "companies.publish"),
    ]);
    return { canPublishProfessionals, canPublishCompanies };
  },
});

/** Newest-first admin queue, filtered by status and type through indexes. */
export const listListingRequests = query({
  args: {
    status: v.optional(listingRequestStatusValidator),
    requestType: v.optional(listingRequestTypeValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(listItemValidator),
  handler: async (ctx, args) => {
    await requireListingRequestReviewer(ctx);
    const result = await candidateRequests(ctx, args.status, args.requestType)
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map(async (request) => ({
        _id: request._id,
        requestType: request.requestType,
        status: request.status,
        relationship: request.relationship,
        targetKind: request.targetKind,
        target: await presentTarget(ctx, request),
        hasAttachment: request.attachment !== undefined,
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
      }))),
    };
  },
});

async function actorName(ctx: QueryCtx, id: Id<"countryUsers"> | undefined) {
  return id === undefined ? null : (await ctx.db.get("countryUsers", id))?.displayName ?? null;
}

export const getListingRequest = query({
  args: { requestId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      _id: v.id("listingRequests"),
      requestType: listingRequestTypeValidator,
      status: listingRequestStatusValidator,
      relationship: listingRequestRelationshipValidator,
      requesterName: v.string(),
      requesterEmail: v.string(),
      message: v.string(),
      targetKind: listingRequestTargetKindValidator,
      target: targetValidator,
      attachment: v.union(
        v.null(),
        v.object({ fileName: v.string(), contentType: v.string(), byteSize: v.number() }),
      ),
      resolutionReason: nullableString,
      decidedByName: nullableString,
      decidedAt: v.union(v.number(), v.null()),
      createdAt: v.number(),
      updatedAt: v.number(),
      events: v.array(v.object({
        _id: v.id("listingRequestEvents"),
        eventType: listingRequestEventTypeValidator,
        previousStatus: v.union(listingRequestStatusValidator, v.null()),
        status: v.union(listingRequestStatusValidator, v.null()),
        note: nullableString,
        reason: nullableString,
        actorName: nullableString,
        createdAt: v.number(),
      })),
    }),
  ),
  handler: async (ctx, args) => {
    await requireListingRequestReviewer(ctx);
    const requestId = ctx.db.normalizeId("listingRequests", args.requestId);
    if (requestId === null) return null;
    const request = await ctx.db.get("listingRequests", requestId);
    if (request === null) return null;
    const events = await ctx.db
      .query("listingRequestEvents")
      .withIndex("by_request_and_created", (index) => index.eq("requestId", request._id))
      .order("desc")
      .take(MAXIMUM_REQUEST_EVENTS);
    const [target, decidedByName, presentedEvents] = await Promise.all([
      presentTarget(ctx, request),
      actorName(ctx, request.decidedByCountryUserId),
      Promise.all(events.map(async (event) => ({
        _id: event._id,
        eventType: event.eventType,
        previousStatus: event.previousStatus ?? null,
        status: event.status ?? null,
        note: event.note ?? null,
        reason: event.reason ?? null,
        actorName: await actorName(ctx, event.actorCountryUserId),
        createdAt: event.createdAt,
      }))),
    ]);
    return {
      _id: request._id,
      requestType: request.requestType,
      status: request.status,
      relationship: request.relationship,
      requesterName: request.requesterName,
      requesterEmail: request.requesterEmail,
      message: request.message,
      targetKind: request.targetKind,
      target,
      attachment: request.attachment === undefined
        ? null
        : {
            fileName: request.attachment.fileName,
            contentType: request.attachment.contentType,
            byteSize: request.attachment.byteSize,
          },
      resolutionReason: request.resolutionReason ?? null,
      decidedByName,
      decidedAt: request.decidedAt ?? null,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      events: presentedEvents,
    };
  },
});

/** Authorizes an attachment download for `actions:downloadListingRequestAttachment`. */
export const authorizeListingRequestAttachmentDownload = internalQuery({
  args: { requestId: v.id("listingRequests") },
  returns: v.object({ storageId: v.id("_storage"), fileName: v.string(), contentType: v.string() }),
  handler: async (ctx, args) => {
    await requireListingRequestReviewer(ctx);
    const request = await ctx.db.get("listingRequests", args.requestId);
    if (request?.attachment === undefined) {
      listingRequestError("LISTING_REQUEST_ATTACHMENT_NOT_FOUND", "This request has no attachment.");
    }
    return {
      storageId: request.attachment.storageId,
      fileName: request.attachment.fileName,
      contentType: request.attachment.contentType,
    };
  },
});
