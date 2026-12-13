import { ConvexError, v } from "convex/values";

import { checkProfileImage, PROFILE_IMAGE_MAX_BYTES } from "../../lib/image-sniff.ts";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import {
  action,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import {
  PROFILE_IMAGE_GRANT_CLOCK_SKEW_MS,
  PROFILE_IMAGE_GRANT_WINDOW_MS,
  deleteStoredBlob,
  isListingProfileImage,
  listingMediaError,
  presentProfileImage,
} from "../listingMedia/helpers";
import {
  imageCheckResultValidator,
  imageRejectionReasonValidator,
} from "../listingMedia/validators";
import { assertStorageIdUnused } from "../verification/helpers";
import { MAXIMUM_EQUIPMENT_IMAGES, listEquipmentImages } from "./equipmentHelpers";
import { managedEquipmentImageValidator } from "./equipmentValidators";
import { assertCompanyMutable, companyError, requireCompanyManageAccess } from "./helpers";

/** Upload URLs one account may mint per hour for product photos. */
export const MAXIMUM_EQUIPMENT_IMAGE_GRANTS_PER_HOUR = 120;

const rejectionCodes = {
  unsupported_type: "PROFILE_IMAGE_INVALID_TYPE",
  too_large: "PROFILE_IMAGE_TOO_LARGE",
  dimensions: "PROFILE_IMAGE_INVALID_DIMENSIONS",
} as const;

async function requireManagedEquipment(
  ctx: QueryCtx | MutationCtx,
  equipmentId: Id<"companyEquipment">,
) {
  const equipment = await ctx.db.get("companyEquipment", equipmentId);
  if (equipment === null) {
    companyError("FORBIDDEN", "You do not have permission to edit this equipment.");
  }
  const { company, countryUser } = await requireCompanyManageAccess(ctx, equipment.companyId);
  assertCompanyMutable(company);
  if (equipment.status !== "active") {
    companyError("SETTINGS_ENTRY_CHANGED", "This equipment entry has changed.");
  }
  return { equipment, countryUser };
}

function tooManyImages(): never {
  companyError("EQUIPMENT_IMAGE_LIMIT", "This equipment already has the maximum number of photos.");
}

export async function deleteEquipmentImages(
  ctx: MutationCtx,
  companyEquipmentId: Id<"companyEquipment">,
) {
  for (const image of await listEquipmentImages(ctx, companyEquipmentId)) {
    await ctx.db.delete("companyEquipmentImages", image._id);
    await deleteStoredBlob(ctx, image.storageId);
  }
}

export const listCompanyEquipmentImages = query({
  args: { equipmentId: v.id("companyEquipment") },
  returns: v.array(managedEquipmentImageValidator),
  handler: async (ctx, args) => {
    // The entry may be removed elsewhere while its editor is open.
    if ((await ctx.db.get("companyEquipment", args.equipmentId))?.status !== "active") return [];
    await requireManagedEquipment(ctx, args.equipmentId);
    const images = await listEquipmentImages(ctx, args.equipmentId);
    const presented = await Promise.all(
      images.map(async (image) => {
        const shown = await presentProfileImage(ctx, image);
        return shown === null ? null : { imageId: image._id, ...shown };
      }),
    );
    return presented.filter((image) => image !== null);
  },
});

export const generateEquipmentImageUploadUrl = mutation({
  args: { equipmentId: v.id("companyEquipment") },
  returns: v.string(),
  handler: async (ctx, args) => {
    const { equipment, countryUser } = await requireManagedEquipment(ctx, args.equipmentId);
    if ((await listEquipmentImages(ctx, equipment._id)).length >= MAXIMUM_EQUIPMENT_IMAGES) {
      tooManyImages();
    }
    const now = Date.now();
    const recent = await ctx.db
      .query("companyEquipmentImageUploadGrants")
      .withIndex("by_user_and_created", (index) =>
        index
          .eq("countryUserId", countryUser._id)
          .gt("createdAt", now - PROFILE_IMAGE_GRANT_WINDOW_MS),
      )
      .take(MAXIMUM_EQUIPMENT_IMAGE_GRANTS_PER_HOUR);
    if (recent.length >= MAXIMUM_EQUIPMENT_IMAGE_GRANTS_PER_HOUR) {
      listingMediaError("PROFILE_IMAGE_RATE_LIMITED", "Too many image uploads. Try again later.");
    }
    await ctx.db.insert("companyEquipmentImageUploadGrants", {
      countryUserId: countryUser._id,
      companyEquipmentId: equipment._id,
      createdAt: now,
    });
    return await ctx.storage.generateUploadUrl();
  },
});

/** Checks an uploaded photo from its bytes, like the Company logo, and adds it last. */
export const addCompanyEquipmentImage = action({
  args: { equipmentId: v.id("companyEquipment"), storageId: v.id("_storage") },
  returns: v.id("companyEquipmentImages"),
  handler: async (ctx, args): Promise<Id<"companyEquipmentImages">> => {
    const notFound = () =>
      new ConvexError({
        code: "PROFILE_IMAGE_UPLOAD_NOT_FOUND",
        message: "Uploaded file was not found.",
      });
    const size: number | null = await ctx.runQuery(
      internal.listingMedia.internal.readUploadSize,
      { storageId: args.storageId },
    );
    if (size === null) throw notFound();
    let check: ReturnType<typeof checkProfileImage>;
    if (size > PROFILE_IMAGE_MAX_BYTES) {
      check = { ok: false, reason: "too_large" };
    } else {
      const blob = await ctx.storage.get(args.storageId);
      if (blob === null) throw notFound();
      check = checkProfileImage(new Uint8Array(await blob.arrayBuffer()), blob.size);
    }
    const result: AttachResult = await ctx.runMutation(
      internal.companies.equipmentImages.attachEquipmentImage,
      { ...args, check: check.ok ? { ok: true, ...check.image } : check },
    );
    if (result.status === "rejected") {
      throw new ConvexError({
        code: rejectionCodes[result.reason],
        message: "The image was refused.",
      });
    }
    return result.imageId;
  },
});

type AttachResult =
  | { status: "attached"; imageId: Id<"companyEquipmentImages"> }
  | { status: "rejected"; reason: keyof typeof rejectionCodes };

/**
 * Attaches a checked upload. The caller's access and upload grant are checked
 * first, so nobody can attach or delete a file they did not upload for this
 * product. A refused file is deleted here.
 */
export const attachEquipmentImage = internalMutation({
  args: {
    equipmentId: v.id("companyEquipment"),
    storageId: v.id("_storage"),
    check: imageCheckResultValidator,
  },
  returns: v.union(
    v.object({ status: v.literal("attached"), imageId: v.id("companyEquipmentImages") }),
    v.object({ status: v.literal("rejected"), reason: imageRejectionReasonValidator }),
  ),
  handler: async (ctx, args): Promise<AttachResult> => {
    const { equipment, countryUser } = await requireManagedEquipment(ctx, args.equipmentId);
    const blob = await ctx.db.system.get("_storage", args.storageId);
    if (blob === null) {
      listingMediaError("PROFILE_IMAGE_UPLOAD_NOT_FOUND", "Uploaded file was not found.");
    }
    if (await isListingProfileImage(ctx, args.storageId)) {
      listingMediaError("PROFILE_IMAGE_UPLOAD_NOT_FOUND", "This file is already a listing image.");
    }
    // Also refuses private verification documents and photos of another product.
    await assertStorageIdUnused(ctx, args.storageId);
    const grants = await ctx.db
      .query("companyEquipmentImageUploadGrants")
      .withIndex("by_user_and_created", (index) =>
        index
          .eq("countryUserId", countryUser._id)
          .gte("createdAt", blob._creationTime - PROFILE_IMAGE_GRANT_WINDOW_MS)
          .lte("createdAt", blob._creationTime + PROFILE_IMAGE_GRANT_CLOCK_SKEW_MS),
      )
      .take(MAXIMUM_EQUIPMENT_IMAGE_GRANTS_PER_HOUR * 2);
    const grant = grants.find(
      (row) => row.consumedStorageId === undefined && row.companyEquipmentId === equipment._id,
    );
    if (grant === undefined) {
      listingMediaError(
        "PROFILE_IMAGE_UPLOAD_NOT_FOUND",
        "This file was not uploaded for this equipment.",
      );
    }
    await ctx.db.patch("companyEquipmentImageUploadGrants", grant._id, {
      consumedStorageId: args.storageId,
    });
    if (!args.check.ok) {
      await deleteStoredBlob(ctx, args.storageId);
      return { status: "rejected", reason: args.check.reason };
    }

    const images = await listEquipmentImages(ctx, equipment._id);
    if (images.length >= MAXIMUM_EQUIPMENT_IMAGES) tooManyImages();
    const imageId = await ctx.db.insert("companyEquipmentImages", {
      companyId: equipment.companyId,
      companyEquipmentId: equipment._id,
      storageId: args.storageId,
      contentType: args.check.contentType,
      width: args.check.width,
      height: args.check.height,
      byteSize: blob.size,
      position: (images.at(-1)?.position ?? -1) + 1,
      createdAt: Date.now(),
    });
    return { status: "attached", imageId };
  },
});

/** Keeps exactly these photos, in this order; the first is the main photo. Others are deleted. */
export const arrangeCompanyEquipmentImages = mutation({
  args: {
    equipmentId: v.id("companyEquipment"),
    imageIds: v.array(v.id("companyEquipmentImages")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { equipment } = await requireManagedEquipment(ctx, args.equipmentId);
    const images = await listEquipmentImages(ctx, equipment._id);
    const known = new Set(images.map((image) => image._id));
    const order = [...new Set(args.imageIds)];
    if (order.some((imageId) => !known.has(imageId))) {
      companyError("SETTINGS_ENTRY_CHANGED", "The photos of this equipment have changed.");
    }
    for (const image of images) {
      const position = order.indexOf(image._id);
      if (position === -1) {
        await ctx.db.delete("companyEquipmentImages", image._id);
        await deleteStoredBlob(ctx, image.storageId);
      } else if (position !== image.position) {
        await ctx.db.patch("companyEquipmentImages", image._id, { position });
      }
    }
    return null;
  },
});
