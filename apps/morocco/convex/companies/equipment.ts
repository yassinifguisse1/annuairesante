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

const equipmentCapabilitiesValidator = v.object(equipmentCapabilityArgs);

export const upsertCompanyEquipment = mutation({
  args: {
    companyId: v.id("companies"),
    equipmentTypeId: v.id("equipmentTypes"),
    createOnly: v.optional(v.boolean()),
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
      if (args.createOnly && existing.status === "active") {
        companyError(
          "DUPLICATE_COMPANY_EQUIPMENT",
          "This Equipment Type is already assigned to the Company.",
        );
      }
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

export const updateCompanyEquipment = mutation({
  args: {
    companyId: v.id("companies"),
    equipmentId: v.id("companyEquipment"),
    expectedUpdatedAt: v.number(),
    equipmentTypeId: v.id("equipmentTypes"),
    capabilities: equipmentCapabilitiesValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const equipment = await ctx.db.get("companyEquipment", args.equipmentId);
    if (
      equipment?.companyId !== args.companyId ||
      equipment.status !== "active" ||
      equipment.updatedAt !== args.expectedUpdatedAt
    ) {
      companyError(
        "SETTINGS_ENTRY_CHANGED",
        "This Equipment assignment has changed.",
      );
    }
    await requireActiveCompanyEquipmentType(ctx, args.equipmentTypeId);
    assertEquipmentCapabilities(args.capabilities);

    const target = await ctx.db
      .query("companyEquipment")
      .withIndex("by_company_and_equipment_type", (q) =>
        q
          .eq("companyId", args.companyId)
          .eq("equipmentTypeId", args.equipmentTypeId),
      )
      .unique();
    if (target?.status === "active" && target._id !== equipment._id) {
      companyError(
        "DUPLICATE_COMPANY_EQUIPMENT",
        "This Equipment Type is already assigned to the Company.",
      );
    }

    const updatedAt = Math.max(
      Date.now(),
      equipment.updatedAt + 1,
      (target?.updatedAt ?? 0) + 1,
    );
    const nextId = target?._id ?? equipment._id;
    if (nextId !== equipment._id) {
      await ctx.db.patch("companyEquipment", equipment._id, {
        status: "archived",
        updatedAt,
      });
    }
    await ctx.db.patch("companyEquipment", nextId, {
      equipmentTypeId: args.equipmentTypeId,
      ...args.capabilities,
      status: "active",
      updatedAt,
    });
    return null;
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
