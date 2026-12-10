import { ConvexError, v } from "convex/values";

import { checkProfileImage, PROFILE_IMAGE_MAX_BYTES } from "../../lib/image-sniff.ts";
import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { profileImageTargetValidator } from "./validators";

const rejectionCodes = {
  unsupported_type: "PROFILE_IMAGE_INVALID_TYPE",
  too_large: "PROFILE_IMAGE_TOO_LARGE",
  dimensions: "PROFILE_IMAGE_INVALID_DIMENSIONS",
} as const;

/**
 * Validates an uploaded photo or logo from its bytes (JPEG, PNG or WebP only,
 * 5 MB, pixel size limits; SVG and mislabelled files are refused) and makes
 * it the listing's profile image. Changing the image never changes the
 * Verification Status: it is not an identity field.
 */
export const setProfileImage = action({
  args: { target: profileImageTargetValidator, storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const size: number | null = await ctx.runQuery(internal.listingMedia.internal.readUploadSize, { storageId: args.storageId });
    if (size === null) throw new ConvexError({ code: "PROFILE_IMAGE_UPLOAD_NOT_FOUND", message: "Uploaded file was not found." });
    let check: ReturnType<typeof checkProfileImage>;
    if (size > PROFILE_IMAGE_MAX_BYTES) {
      check = { ok: false, reason: "too_large" };
    } else {
      const blob = await ctx.storage.get(args.storageId);
      if (blob === null) throw new ConvexError({ code: "PROFILE_IMAGE_UPLOAD_NOT_FOUND", message: "Uploaded file was not found." });
      check = checkProfileImage(new Uint8Array(await blob.arrayBuffer()), blob.size);
    }
    const result = await ctx.runMutation(internal.listingMedia.internal.attachProfileImage, {
      target: args.target,
      storageId: args.storageId,
      check: check.ok ? { ok: true, ...check.image } : check,
    });
    if (result.status === "rejected") {
      throw new ConvexError({ code: rejectionCodes[result.reason], message: "The image was refused." });
    }
    return null;
  },
});
