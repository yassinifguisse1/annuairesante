import { v, type Infer } from "convex/values";

/** The listing whose profile image (Professional photo, Company logo) is changed. */
export const profileImageTargetValidator = v.union(
  v.object({ kind: v.literal("professional"), professionalId: v.id("professionals") }),
  v.object({ kind: v.literal("company"), companyId: v.id("companies") }),
);

export const profileImageContentTypeValidator = v.union(
  v.literal("image/jpeg"),
  v.literal("image/png"),
  v.literal("image/webp"),
);

/** Stored on the listing. Type and size come from the file's bytes, never the browser. */
export const storedProfileImageValidator = v.object({
  storageId: v.id("_storage"),
  contentType: profileImageContentTypeValidator,
  width: v.number(),
  height: v.number(),
  byteSize: v.number(),
  updatedAt: v.number(),
});

/** What pages receive: a Convex storage URL and the intrinsic size for `next/image`. */
export const publicProfileImageValidator = v.object({
  url: v.string(),
  width: v.number(),
  height: v.number(),
});

export const imageRejectionReasonValidator = v.union(
  v.literal("unsupported_type"),
  v.literal("too_large"),
  v.literal("dimensions"),
);

/** Result of checking an uploaded image's bytes, passed from the action to the attaching mutation. */
export const imageCheckResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    contentType: profileImageContentTypeValidator,
    width: v.number(),
    height: v.number(),
  }),
  v.object({ ok: v.literal(false), reason: imageRejectionReasonValidator }),
);

/** One row per Convex upload URL minted for a profile image (rate limit, ownership, sweep). */
export const profileImageUploadGrantDocumentValidator = v.object({
  countryUserId: v.id("countryUsers"),
  target: profileImageTargetValidator,
  createdAt: v.number(),
  consumedStorageId: v.optional(v.id("_storage")),
});

export const listingMediaActionValidator = v.union(
  v.literal("set"),
  v.literal("replaced"),
  v.literal("removed"),
);

/** Listing history entry for a profile image change, shown with the status history. */
export const listingMediaEventDocumentValidator = v.object({
  listingKind: v.union(v.literal("professional"), v.literal("company")),
  professionalId: v.optional(v.id("professionals")),
  companyId: v.optional(v.id("companies")),
  action: listingMediaActionValidator,
  actorCountryUserId: v.id("countryUsers"),
  actorKind: v.union(v.literal("administrator"), v.literal("provider")),
  createdAt: v.number(),
});

export type ProfileImageTarget = Infer<typeof profileImageTargetValidator>;
export type StoredProfileImage = Infer<typeof storedProfileImageValidator>;
export type PublicProfileImage = Infer<typeof publicProfileImageValidator>;
