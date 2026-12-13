import { v, type Infer } from "convex/values";

import {
  profileImageContentTypeValidator,
  publicProfileImageValidator,
} from "../listingMedia/validators";

export const equipmentRentalPeriodValidator = v.union(
  v.literal("day"),
  v.literal("week"),
  v.literal("month"),
);

/**
 * What a Company adds to an Equipment Type to present it as a product. Every
 * field is optional: without a name the Equipment Type's own (translated) name
 * is shown, and without a price visitors see "price on request". Only equipment
 * without an Equipment Type must have a name.
 */
export const equipmentDetailsValidator = v.object({
  name: v.optional(v.string()),
  brand: v.optional(v.string()),
  descriptionFr: v.optional(v.string()),
  descriptionAr: v.optional(v.string()),
  descriptionEn: v.optional(v.string()),
  /** In the country currency. Kept only while the equipment is for sale. */
  salePrice: v.optional(v.number()),
  /** In the country currency, per `rentalPeriod`. Kept only while it is for rent. */
  rentalPrice: v.optional(v.number()),
  rentalPeriod: v.optional(equipmentRentalPeriodValidator),
});

/** One product photo. The photo with the lowest position is the main one. */
export const companyEquipmentImageDocumentValidator = v.object({
  companyId: v.id("companies"),
  companyEquipmentId: v.id("companyEquipment"),
  storageId: v.id("_storage"),
  contentType: profileImageContentTypeValidator,
  width: v.number(),
  height: v.number(),
  byteSize: v.number(),
  position: v.number(),
  createdAt: v.number(),
});

/** One row per upload URL minted for a product photo (rate limit, ownership, sweep). */
export const companyEquipmentImageUploadGrantDocumentValidator = v.object({
  countryUserId: v.id("countryUsers"),
  companyEquipmentId: v.id("companyEquipment"),
  createdAt: v.number(),
  consumedStorageId: v.optional(v.id("_storage")),
});

export const managedEquipmentImageValidator = publicProfileImageValidator.extend({
  imageId: v.id("companyEquipmentImages"),
});

export type EquipmentDetails = Infer<typeof equipmentDetailsValidator>;
