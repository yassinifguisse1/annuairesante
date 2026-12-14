import { v } from "convex/values";

import { productSearchText } from "../../domain/product-search.ts";
import type { Id } from "../_generated/dataModel";
import { mutation, type MutationCtx } from "../_generated/server";
import {
  createEquipmentSlug,
  equipmentSlug,
  normalizeEquipmentDetails,
  pickEquipmentDetails,
} from "./equipmentHelpers";
import { deleteEquipmentImages } from "./equipmentImages";
import { equipmentDetailsValidator } from "./equipmentValidators";
import {
  MAXIMUM_COMPANY_EQUIPMENT,
  assertCompanyMutable,
  assertEquipmentCapabilities,
  companyError,
  requireActiveCompanyEquipmentType,
  requireCompanyManageAccess,
} from "./helpers";

const equipmentArgs = {
  companyId: v.id("companies"),
  /** Left out for equipment missing from the catalogue, which must then have a name. */
  equipmentTypeId: v.optional(v.id("equipmentTypes")),
  capabilities: v.object({
    offersSale: v.boolean(),
    offersRental: v.boolean(),
    offersDelivery: v.boolean(),
    offersInstallation: v.boolean(),
    offersMaintenance: v.boolean(),
  }),
  details: equipmentDetailsValidator,
};

/** What the editor needs to keep editing the entry it just saved. */
const savedEquipmentValidator = v.object({
  equipmentId: v.id("companyEquipment"),
  updatedAt: v.number(),
});

async function requireMutableCompany(ctx: MutationCtx, companyId: Id<"companies">) {
  const { company } = await requireCompanyManageAccess(ctx, companyId);
  assertCompanyMutable(company);
}

/** The chosen Equipment Type, or null for equipment the Company names itself. */
async function requireTypeOrName(
  ctx: MutationCtx,
  equipmentTypeId: Id<"equipmentTypes"> | undefined,
  name: string | undefined,
) {
  if (equipmentTypeId !== undefined) {
    return await requireActiveCompanyEquipmentType(ctx, equipmentTypeId);
  }
  if (name === undefined) {
    companyError("EQUIPMENT_NAME_REQUIRED", "Equipment without an Equipment Type needs a name.");
  }
  return null;
}

/** Adds a product. A Company may add several products of the same Equipment Type. */
export const createCompanyEquipment = mutation({
  args: equipmentArgs,
  returns: savedEquipmentValidator,
  handler: async (ctx, args) => {
    await requireMutableCompany(ctx, args.companyId);
    assertEquipmentCapabilities(args.capabilities);
    const details = normalizeEquipmentDetails(args.details, args.capabilities);
    const type = await requireTypeOrName(ctx, args.equipmentTypeId, details.name);

    const current = await ctx.db
      .query("companyEquipment")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", args.companyId).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_EQUIPMENT);
    if (current.length >= MAXIMUM_COMPANY_EQUIPMENT) {
      companyError("COMPANY_EQUIPMENT_LIMIT", "This Company has too many equipment entries.");
    }

    const updatedAt = Date.now();
    const equipmentId = await ctx.db.insert("companyEquipment", {
      companyId: args.companyId,
      ...(type === null ? {} : { equipmentTypeId: type._id }),
      ...args.capabilities,
      ...pickEquipmentDetails(details),
      slug: await createEquipmentSlug(ctx, args.companyId, details.name, type),
      searchText: productSearchText(details, type),
      status: "active",
      updatedAt,
    });
    return { equipmentId, updatedAt };
  },
});

/** Saves a product. Its public URL never changes, even when it is renamed or joins or leaves the catalogue. */
export const updateCompanyEquipment = mutation({
  args: {
    ...equipmentArgs,
    equipmentId: v.id("companyEquipment"),
    expectedUpdatedAt: v.number(),
  },
  returns: savedEquipmentValidator,
  handler: async (ctx, args) => {
    await requireMutableCompany(ctx, args.companyId);
    const equipment = await ctx.db.get("companyEquipment", args.equipmentId);
    if (
      equipment?.companyId !== args.companyId ||
      equipment.status !== "active" ||
      equipment.updatedAt !== args.expectedUpdatedAt
    ) {
      companyError("SETTINGS_ENTRY_CHANGED", "This equipment entry has changed.");
    }
    assertEquipmentCapabilities(args.capabilities);
    const details = normalizeEquipmentDetails(args.details, args.capabilities);
    const type = await requireTypeOrName(ctx, args.equipmentTypeId, details.name);
    const previousType =
      equipment.equipmentTypeId === undefined
        ? null
        : await ctx.db.get("equipmentTypes", equipment.equipmentTypeId);

    const updatedAt = Math.max(Date.now(), equipment.updatedAt + 1);
    await ctx.db.patch("companyEquipment", equipment._id, {
      equipmentTypeId: args.equipmentTypeId,
      ...args.capabilities,
      ...details,
      searchText: productSearchText(details, type),
      slug: equipmentSlug(equipment, previousType),
      updatedAt,
    });
    return { equipmentId: equipment._id, updatedAt };
  },
});

/** Removes a product from the listing and deletes its photos. */
export const archiveCompanyEquipment = mutation({
  args: {
    companyId: v.id("companies"),
    equipmentId: v.id("companyEquipment"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireMutableCompany(ctx, args.companyId);
    const equipment = await ctx.db.get("companyEquipment", args.equipmentId);
    if (equipment?.companyId !== args.companyId || equipment.status === "archived") {
      return null;
    }
    await deleteEquipmentImages(ctx, equipment._id);
    await ctx.db.patch("companyEquipment", equipment._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
