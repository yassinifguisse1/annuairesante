import { v } from "convex/values";

import { mutation } from "../_generated/server";
import {
  MAXIMUM_COMPANY_EQUIPMENT,
  assertCompanyMutable,
  assertEquipmentCapabilities,
  companyError,
  requireActiveCompanyEquipmentType,
  requireCompanyManageAccess,
} from "./helpers";

const equipmentCapabilityArgs = {
  offersSale: v.boolean(),
  offersRental: v.boolean(),
  offersDelivery: v.boolean(),
  offersInstallation: v.boolean(),
  offersMaintenance: v.boolean(),
};

export const upsertCompanyEquipment = mutation({
  args: {
    companyId: v.id("companies"),
    equipmentTypeId: v.id("equipmentTypes"),
    ...equipmentCapabilityArgs,
  },
  returns: v.id("companyEquipment"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    await requireActiveCompanyEquipmentType(ctx, args.equipmentTypeId);
    const capabilities = {
      offersSale: args.offersSale,
      offersRental: args.offersRental,
      offersDelivery: args.offersDelivery,
      offersInstallation: args.offersInstallation,
      offersMaintenance: args.offersMaintenance,
    };
    assertEquipmentCapabilities(capabilities);

    const existing = await ctx.db
      .query("companyEquipment")
      .withIndex("by_company_and_equipment_type", (index) =>
        index
          .eq("companyId", args.companyId)
          .eq("equipmentTypeId", args.equipmentTypeId),
      )
      .unique();
    const now = Date.now();
    if (existing !== null) {
      await ctx.db.patch("companyEquipment", existing._id, {
        ...capabilities,
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    const current = await ctx.db
      .query("companyEquipment")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_EQUIPMENT + 1);
    if (current.length >= MAXIMUM_COMPANY_EQUIPMENT) {
      companyError(
        "COMPANY_EQUIPMENT_LIMIT",
        "This Company has too many Equipment assignments.",
      );
    }
    return await ctx.db.insert("companyEquipment", {
      companyId: args.companyId,
      equipmentTypeId: args.equipmentTypeId,
      ...capabilities,
      status: "active",
      updatedAt: now,
    });
  },
});

export const archiveCompanyEquipment = mutation({
  args: {
    companyId: v.id("companies"),
    equipmentTypeId: v.id("equipmentTypes"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const existing = await ctx.db
      .query("companyEquipment")
      .withIndex("by_company_and_equipment_type", (index) =>
        index
          .eq("companyId", args.companyId)
          .eq("equipmentTypeId", args.equipmentTypeId),
      )
      .unique();
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("companyEquipment", existing._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
