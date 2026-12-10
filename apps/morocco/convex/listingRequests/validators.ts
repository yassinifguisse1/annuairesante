import { v, type Infer } from "convex/values";

/**
 * Public Listing Requests: correction, removal, or objection requests that
 * anyone can send about a public Professional or Company profile. They exist
 * so the Morocco Country Application can honour the rectification, deletion
 * and objection rights of Moroccan Law 09-08. Requester data is private and
 * never appears in a public projection or a URL.
 */

export const listingRequestTypeValidator = v.union(
  v.literal("correction"),
  v.literal("removal"),
  v.literal("objection"),
);
export type ListingRequestType = Infer<typeof listingRequestTypeValidator>;
export const LISTING_REQUEST_TYPES = ["correction", "removal", "objection"] as const;

export const listingRequestStatusValidator = v.union(
  v.literal("new"),
  v.literal("in_progress"),
  v.literal("resolved"),
  v.literal("rejected"),
);
export type ListingRequestStatus = Infer<typeof listingRequestStatusValidator>;
export const LISTING_REQUEST_STATUSES = ["new", "in_progress", "resolved", "rejected"] as const;

export const listingRequestRelationshipValidator = v.union(
  v.literal("subject"),
  v.literal("representative"),
  v.literal("employee"),
  v.literal("patient"),
  v.literal("other"),
);
export type ListingRequestRelationship = Infer<typeof listingRequestRelationshipValidator>;
export const LISTING_REQUEST_RELATIONSHIPS = ["subject", "representative", "employee", "patient", "other"] as const;

export const listingRequestTargetKindValidator = v.union(
  v.literal("professional"),
  v.literal("company"),
);

export const listingRequestAttachmentValidator = v.object({
  storageId: v.id("_storage"),
  fileName: v.string(),
  contentType: v.string(),
  byteSize: v.number(),
});

const sharedRequestFields = {
  requestType: listingRequestTypeValidator,
  requesterName: v.string(),
  requesterEmail: v.string(),
  requesterEmailNormalized: v.string(),
  relationship: listingRequestRelationshipValidator,
  message: v.string(),
  attachmentStorageId: v.optional(v.id("_storage")),
  attachment: v.optional(listingRequestAttachmentValidator),
  status: listingRequestStatusValidator,
  submissionToken: v.string(),
  resolutionReason: v.optional(v.string()),
  decidedByCountryUserId: v.optional(v.id("countryUsers")),
  decidedAt: v.optional(v.number()),
  createdAt: v.number(),
  updatedAt: v.number(),
};

/** Exactly one listing target, enforced by the stored document shape. */
export const listingRequestDocumentValidator = v.union(
  v.object({
    targetKind: v.literal("professional"),
    professionalId: v.id("professionals"),
    ...sharedRequestFields,
  }),
  v.object({
    targetKind: v.literal("company"),
    companyId: v.id("companies"),
    ...sharedRequestFields,
  }),
);

export const listingRequestEventTypeValidator = v.union(
  v.literal("submitted"),
  v.literal("status_changed"),
  v.literal("note_added"),
);

export const listingRequestEventDocumentValidator = v.object({
  requestId: v.id("listingRequests"),
  eventType: listingRequestEventTypeValidator,
  previousStatus: v.optional(listingRequestStatusValidator),
  status: v.optional(listingRequestStatusValidator),
  note: v.optional(v.string()),
  reason: v.optional(v.string()),
  actorCountryUserId: v.optional(v.id("countryUsers")),
  createdAt: v.number(),
});

export const listingRequestUploadGrantDocumentValidator = v.object({
  submissionToken: v.string(),
  createdAt: v.number(),
  consumedStorageId: v.optional(v.id("_storage")),
});

export const publicRequestRateLimitDocumentValidator = v.object({
  key: v.string(),
  windowStart: v.number(),
  count: v.number(),
});
