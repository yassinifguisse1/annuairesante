import { v } from "convex/values";

import { internalMutation, internalQuery } from "../_generated/server";
import { assertStorageIdUnused } from "../verification/helpers";
import {
  PROFILE_IMAGE_GRANT_CLOCK_SKEW_MS,
  PROFILE_IMAGE_GRANT_WINDOW_MS,
  MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR,
  deleteStoredBlob,
  isListingProfileImage,
  listingMediaError,
  patchListingProfileImage,
  recordListingMediaEvent,
  requireProfileImageAccess,
  sameTarget,
} from "./helpers";
import { profileImageContentTypeValidator, profileImageTargetValidator } from "./validators";

/** Size of an uploaded blob, read before the action downloads it. */
export const readUploadSize = internalQuery({
  args: { storageId: v.id("_storage") },
  returns: v.union(v.number(), v.null()),
  handler: async (ctx, args) => (await ctx.db.system.get(args.storageId))?.size ?? null,
});

const checkResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    contentType: profileImageContentTypeValidator,
    width: v.number(),
    height: v.number(),
  }),
  v.object({
    ok: v.literal(false),
    reason: v.union(v.literal("unsupported_type"), v.literal("too_large"), v.literal("dimensions")),
  }),
);

/**
 * Attaches a checked upload as the listing's profile image. Authorization and
 * the caller's upload grant are checked before anything is touched, so a
 * caller can never attach or delete a blob it did not upload for this
 * listing. A rejected file is deleted here (the grant proves it is the
 * caller's). The replaced image's blob is deleted in the same transaction.
 */
export const attachProfileImage = internalMutation({
  args: {
    target: profileImageTargetValidator,
    storageId: v.id("_storage"),
    check: checkResultValidator,
  },
  returns: v.union(
    v.object({ status: v.literal("attached") }),
    v.object({ status: v.literal("rejected"), reason: v.union(v.literal("unsupported_type"), v.literal("too_large"), v.literal("dimensions")) }),
  ),
  handler: async (ctx, args) => {
    const { countryUser, via, listing } = await requireProfileImageAccess(ctx, args.target);
    const blob = await ctx.db.system.get(args.storageId);
    if (blob === null) listingMediaError("PROFILE_IMAGE_UPLOAD_NOT_FOUND", "Uploaded file was not found.");
    if (await isListingProfileImage(ctx, args.storageId)) {
      listingMediaError("PROFILE_IMAGE_UPLOAD_NOT_FOUND", "This file is already a listing image.");
    }
    // Never let a private verification document become a public image.
    await assertStorageIdUnused(ctx, args.storageId);
    const grants = await ctx.db
      .query("profileImageUploadGrants")
      .withIndex("by_user_and_created", (q) =>
        q.eq("countryUserId", countryUser._id)
          .gte("createdAt", blob._creationTime - PROFILE_IMAGE_GRANT_WINDOW_MS)
          .lte("createdAt", blob._creationTime + PROFILE_IMAGE_GRANT_CLOCK_SKEW_MS),
      )
      .take(MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR * 2);
    const grant = grants.find((row) => row.consumedStorageId === undefined && sameTarget(row.target, args.target));
    if (grant === undefined) {
      listingMediaError("PROFILE_IMAGE_UPLOAD_NOT_FOUND", "This file was not uploaded for this listing.");
    }
    await ctx.db.patch("profileImageUploadGrants", grant._id, { consumedStorageId: args.storageId });

    if (!args.check.ok) {
      await deleteStoredBlob(ctx, args.storageId);
      return { status: "rejected" as const, reason: args.check.reason };
    }

    const previous = listing.profileImage;
    await patchListingProfileImage(ctx, args.target, listing, {
      storageId: args.storageId,
      contentType: args.check.contentType,
      width: args.check.width,
      height: args.check.height,
      byteSize: blob.size,
      updatedAt: Date.now(),
    });
    if (previous !== undefined && previous.storageId !== args.storageId) {
      await deleteStoredBlob(ctx, previous.storageId);
    }
    await recordListingMediaEvent(ctx, args.target, previous === undefined ? "set" : "replaced", countryUser._id, via);
    return { status: "attached" as const };
  },
});
