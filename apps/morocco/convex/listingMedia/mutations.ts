import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR,
  PROFILE_IMAGE_GRANT_WINDOW_MS,
  deleteStoredBlob,
  listingMediaError,
  patchListingProfileImage,
  recordListingMediaEvent,
  requireProfileImageAccess,
} from "./helpers";
import { profileImageTargetValidator } from "./validators";

/**
 * Mints a Convex upload URL for a listing's photo or logo, refusing callers
 * over the hourly limit. The grant ties the uploaded blob to this caller and
 * listing; `actions:setProfileImage` then validates and attaches it.
 */
export const generateProfileImageUploadUrl = mutation({
  args: { target: profileImageTargetValidator },
  returns: v.string(),
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfileImageAccess(ctx, args.target);
    const now = Date.now();
    const recent = await ctx.db
      .query("profileImageUploadGrants")
      .withIndex("by_user_and_created", (q) =>
        q.eq("countryUserId", countryUser._id).gt("createdAt", now - PROFILE_IMAGE_GRANT_WINDOW_MS),
      )
      .take(MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR);
    if (recent.length >= MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR) {
      listingMediaError("PROFILE_IMAGE_RATE_LIMITED", "Too many image uploads. Try again later.");
    }
    await ctx.db.insert("profileImageUploadGrants", {
      countryUserId: countryUser._id,
      target: args.target,
      createdAt: now,
    });
    return await ctx.storage.generateUploadUrl();
  },
});

/** Removes the photo or logo and deletes its blob. Recorded in the listing history. */
export const removeProfileImage = mutation({
  args: { target: profileImageTargetValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser, via, listing } = await requireProfileImageAccess(ctx, args.target);
    const current = listing.profileImage;
    if (current === undefined) return null;
    await patchListingProfileImage(ctx, args.target, listing, undefined);
    await deleteStoredBlob(ctx, current.storageId);
    await recordListingMediaEvent(ctx, args.target, "removed", countryUser._id, via);
    return null;
  },
});
