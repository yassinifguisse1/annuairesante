import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { internalMutation, type MutationCtx } from "../_generated/server";
import { isListingProfileImage } from "../listingMedia/helpers";
import {
  UNATTACHED_UPLOAD_RETENTION_MS,
  UPLOAD_GRANT_CLOCK_SKEW_MS,
  UPLOAD_GRANT_RETENTION_MS,
  UPLOAD_GRANT_WINDOW_MS,
} from "./helpers";

export const UPLOAD_SWEEP_BATCH_SIZE = 100;
const SWEEP_STATE_KEY = "unattachedUploads" as const;

type StoredBlob = { _id: Id<"_storage">; _creationTime: number };

async function isAttached(ctx: MutationCtx, blob: StoredBlob) {
  const [professional, company, listingRequest, equipmentImage] = await Promise.all([
    ctx.db
      .query("professionalVerificationEvidence")
      .withIndex("by_storage", (index) => index.eq("storageId", blob._id))
      .first(),
    ctx.db
      .query("companyVerificationEvidence")
      .withIndex("by_storage", (index) => index.eq("storageId", blob._id))
      .first(),
    ctx.db
      .query("listingRequests")
      .withIndex("by_attachment_storage", (index) => index.eq("attachmentStorageId", blob._id))
      .first(),
    ctx.db
      .query("companyEquipmentImages")
      .withIndex("by_storage", (index) => index.eq("storageId", blob._id))
      .first(),
  ]);
  return (
    professional !== null ||
    company !== null ||
    listingRequest !== null ||
    equipmentImage !== null ||
    (await isListingProfileImage(ctx, blob._id))
  );
}

// A blob is a verification or listing-request upload when a verification or
// request upload URL was minted shortly before it was created. Blobs with no
// such grant are never touched.
async function hasMatchingGrant(ctx: MutationCtx, blob: StoredBlob) {
  const from = blob._creationTime - UPLOAD_GRANT_WINDOW_MS;
  const to = blob._creationTime + UPLOAD_GRANT_CLOCK_SKEW_MS;
  const [verificationGrant, requestGrant, profileImageGrant, equipmentImageGrant] = await Promise.all([
    ctx.db
      .query("verificationUploadGrants")
      .withIndex("by_created", (index) => index.gte("createdAt", from).lte("createdAt", to))
      .first(),
    ctx.db
      .query("listingRequestUploadGrants")
      .withIndex("by_created", (index) => index.gte("createdAt", from).lte("createdAt", to))
      .first(),
    ctx.db
      .query("profileImageUploadGrants")
      .withIndex("by_created", (index) => index.gte("createdAt", from).lte("createdAt", to))
      .first(),
    ctx.db
      .query("companyEquipmentImageUploadGrants")
      .withIndex("by_created", (index) => index.gte("createdAt", from).lte("createdAt", to))
      .first(),
  ]);
  return (
    verificationGrant !== null ||
    requestGrant !== null ||
    profileImageGrant !== null ||
    equipmentImageGrant !== null
  );
}

/**
 * Deletes verification uploads that were never attached to evidence (rejected,
 * abandoned or unowned) once they are older than the retention window, and
 * prunes expired upload grants. Walks `_storage` in creation order from a
 * stored watermark in bounded batches, rescheduling itself while a batch is
 * full. Never throws on an individual blob.
 */
export const sweepUnattachedVerificationUploads = internalMutation({
  args: {},
  returns: v.object({ deleted: v.number(), prunedGrants: v.number() }),
  handler: async (ctx) => {
    const now = Date.now();
    const state = await ctx.db
      .query("verificationUploadSweepState")
      .withIndex("by_key", (index) => index.eq("key", SWEEP_STATE_KEY))
      .unique();
    const watermark = state?.watermark ?? 0;
    const blobs = await ctx.db.system
      .query("_storage")
      .withIndex("by_creation_time", (index) =>
        index
          .gt("_creationTime", watermark)
          .lt("_creationTime", now - UNATTACHED_UPLOAD_RETENTION_MS),
      )
      .take(UPLOAD_SWEEP_BATCH_SIZE);

    let deleted = 0;
    for (const blob of blobs) {
      if (await isAttached(ctx, blob)) continue;
      if (!(await hasMatchingGrant(ctx, blob))) continue;
      try {
        await ctx.storage.delete(blob._id);
        deleted += 1;
      } catch (error) {
        console.warn("Could not delete an unattached verification upload", error);
      }
    }

    const expiredGrants = await ctx.db
      .query("verificationUploadGrants")
      .withIndex("by_created", (index) =>
        index.lt("createdAt", now - UPLOAD_GRANT_RETENTION_MS),
      )
      .take(UPLOAD_SWEEP_BATCH_SIZE);
    for (const grant of expiredGrants) {
      await ctx.db.delete("verificationUploadGrants", grant._id);
    }
    const expiredRequestGrants = await ctx.db
      .query("listingRequestUploadGrants")
      .withIndex("by_created", (index) =>
        index.lt("createdAt", now - UPLOAD_GRANT_RETENTION_MS),
      )
      .take(UPLOAD_SWEEP_BATCH_SIZE);
    for (const grant of expiredRequestGrants) {
      await ctx.db.delete("listingRequestUploadGrants", grant._id);
    }

    const expiredImageGrants = await ctx.db
      .query("profileImageUploadGrants")
      .withIndex("by_created", (index) =>
        index.lt("createdAt", now - UPLOAD_GRANT_RETENTION_MS),
      )
      .take(UPLOAD_SWEEP_BATCH_SIZE);
    for (const grant of expiredImageGrants) {
      await ctx.db.delete("profileImageUploadGrants", grant._id);
    }
    const expiredEquipmentImageGrants = await ctx.db
      .query("companyEquipmentImageUploadGrants")
      .withIndex("by_created", (index) =>
        index.lt("createdAt", now - UPLOAD_GRANT_RETENTION_MS),
      )
      .take(UPLOAD_SWEEP_BATCH_SIZE);
    for (const grant of expiredEquipmentImageGrants) {
      await ctx.db.delete("companyEquipmentImageUploadGrants", grant._id);
    }

    const nextWatermark = blobs.at(-1)?._creationTime ?? watermark;
    if (state === null) {
      await ctx.db.insert("verificationUploadSweepState", {
        key: SWEEP_STATE_KEY,
        watermark: nextWatermark,
        updatedAt: now,
      });
    } else if (nextWatermark !== watermark) {
      await ctx.db.patch("verificationUploadSweepState", state._id, {
        watermark: nextWatermark,
        updatedAt: now,
      });
    }

    if (
      blobs.length === UPLOAD_SWEEP_BATCH_SIZE ||
      expiredGrants.length === UPLOAD_SWEEP_BATCH_SIZE ||
      expiredRequestGrants.length === UPLOAD_SWEEP_BATCH_SIZE ||
      expiredImageGrants.length === UPLOAD_SWEEP_BATCH_SIZE ||
      expiredEquipmentImageGrants.length === UPLOAD_SWEEP_BATCH_SIZE
    ) {
      await ctx.scheduler.runAfter(
        0,
        internal.verification.cleanup.sweepUnattachedVerificationUploads,
        {},
      );
    }
    return {
      deleted,
      prunedGrants:
        expiredGrants.length +
        expiredRequestGrants.length +
        expiredImageGrants.length +
        expiredEquipmentImageGrants.length,
    };
  },
});
