import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { mutation } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import {
  assertEquipmentCategoryHasNoActiveTypes,
  assertProfessionCanBeArchived,
  assertServiceCanBeArchived,
  assertServiceCategoryHasNoActiveServices,
  assertSpecialtyCanBeArchived,
  assertTaxonomyMutable,
  ensureUniqueCompanyCategoryIdentity,
  ensureUniqueEquipmentCategoryIdentity,
  ensureUniqueEquipmentTypeIdentity,
  ensureUniqueProfessionIdentity,
  ensureUniqueProfessionSpecialty,
  ensureUniqueServiceCategoryIdentity,
  ensureUniqueServiceIdentity,
  ensureUniqueSpecialtyIdentity,
  requireCompanyCategory,
  requireEquipmentCategory,
  requireEquipmentType,
  requireProfession,
  requireProfessionSpecialty,
  requireService,
  requireServiceCategory,
  requireSpecialty,
  sanitizeTaxonomyKey,
  sanitizeTaxonomyName,
  sanitizeTaxonomySlug,
  sanitizeTaxonomySortOrder,
  validateEquipmentParent,
  validateProfessionSpecialtyParents,
  validateServiceParent,
} from "./helpers";
import { taxonomyStatusValidator, type TaxonomyStatus } from "./validators";

const canonicalCreateArgs = {
  key: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  slug: v.string(),
  status: taxonomyStatusValidator,
  sortOrder: v.optional(v.number()),
};

const canonicalUpdateArgs = {
  nameFr: v.optional(v.string()),
  nameAr: v.optional(v.string()),
  nameEn: v.optional(v.string()),
  status: v.optional(taxonomyStatusValidator),
  sortOrder: v.optional(v.number()),
};

type CanonicalUpdateInput = {
  nameFr?: string;
  nameAr?: string;
  nameEn?: string;
  status?: TaxonomyStatus;
  sortOrder?: number;
};

type CanonicalPatch = Partial<
  Pick<
    Doc<"professions">,
    "nameFr" | "nameAr" | "nameEn" | "status" | "sortOrder"
  >
> & { updatedAt: number };

function canonicalCreateFields(args: {
  key: string;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
  slug: string;
  status: TaxonomyStatus;
  sortOrder?: number;
}) {
  const sortOrder = sanitizeTaxonomySortOrder(args.sortOrder);
  return {
    key: sanitizeTaxonomyKey(args.key),
    nameFr: sanitizeTaxonomyName(args.nameFr, "nameFr"),
    nameAr: sanitizeTaxonomyName(args.nameAr, "nameAr"),
    ...(args.nameEn === undefined
      ? {}
      : { nameEn: sanitizeTaxonomyName(args.nameEn, "nameEn") }),
    slug: sanitizeTaxonomySlug(args.slug),
    status: args.status,
    ...(sortOrder === undefined ? {} : { sortOrder }),
    updatedAt: Date.now(),
  };
}

function canonicalPatch(args: CanonicalUpdateInput): CanonicalPatch {
  const patch: CanonicalPatch = { updatedAt: Date.now() };
  if (args.nameFr !== undefined) {
    patch.nameFr = sanitizeTaxonomyName(args.nameFr, "nameFr");
  }
  if (args.nameAr !== undefined) {
    patch.nameAr = sanitizeTaxonomyName(args.nameAr, "nameAr");
  }
  if (args.nameEn !== undefined) {
    patch.nameEn = sanitizeTaxonomyName(args.nameEn, "nameEn");
  }
  if (args.status !== undefined) patch.status = args.status;
  if (args.sortOrder !== undefined) {
    patch.sortOrder = sanitizeTaxonomySortOrder(args.sortOrder);
  }
  return patch;
}

export const createProfession = mutation({
  args: canonicalCreateArgs,
  returns: v.id("professions"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const fields = canonicalCreateFields(args);
    await ensureUniqueProfessionIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("professions", fields);
  },
});

export const updateProfession = mutation({
  args: { professionId: v.id("professions"), ...canonicalUpdateArgs },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const profession = await requireProfession(ctx, args.professionId);
    assertTaxonomyMutable(profession);
    if (args.status === "archived") {
      await assertProfessionCanBeArchived(ctx, profession._id);
    }
    await ctx.db.patch("professions", profession._id, canonicalPatch(args));
    return null;
  },
});

export const archiveProfession = mutation({
  args: { professionId: v.id("professions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const profession = await requireProfession(ctx, args.professionId);
    if (profession.status === "archived") return null;
    await assertProfessionCanBeArchived(ctx, profession._id);
    await ctx.db.patch("professions", profession._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createSpecialty = mutation({
  args: canonicalCreateArgs,
  returns: v.id("specialties"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const fields = canonicalCreateFields(args);
    await ensureUniqueSpecialtyIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("specialties", fields);
  },
});

export const updateSpecialty = mutation({
  args: { specialtyId: v.id("specialties"), ...canonicalUpdateArgs },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const specialty = await requireSpecialty(ctx, args.specialtyId);
    assertTaxonomyMutable(specialty);
    if (args.status === "archived") {
      await assertSpecialtyCanBeArchived(ctx, specialty._id);
    }
    await ctx.db.patch("specialties", specialty._id, canonicalPatch(args));
    return null;
  },
});

export const archiveSpecialty = mutation({
  args: { specialtyId: v.id("specialties") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const specialty = await requireSpecialty(ctx, args.specialtyId);
    if (specialty.status === "archived") return null;
    await assertSpecialtyCanBeArchived(ctx, specialty._id);
    await ctx.db.patch("specialties", specialty._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const linkProfessionSpecialty = mutation({
  args: {
    professionId: v.id("professions"),
    specialtyId: v.id("specialties"),
    status: v.optional(taxonomyStatusValidator),
  },
  returns: v.id("professionSpecialties"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const status = args.status ?? "active";
    await validateProfessionSpecialtyParents(ctx, { ...args, status });
    await ensureUniqueProfessionSpecialty(
      ctx,
      args.professionId,
      args.specialtyId,
    );
    return await ctx.db.insert("professionSpecialties", {
      professionId: args.professionId,
      specialtyId: args.specialtyId,
      status,
      updatedAt: Date.now(),
    });
  },
});

export const archiveProfessionSpecialty = mutation({
  args: { professionSpecialtyId: v.id("professionSpecialties") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const relationship = await requireProfessionSpecialty(
      ctx,
      args.professionSpecialtyId,
    );
    if (relationship.status === "archived") return null;
    await ctx.db.patch("professionSpecialties", relationship._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createServiceCategory = mutation({
  args: canonicalCreateArgs,
  returns: v.id("serviceCategories"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const fields = canonicalCreateFields(args);
    await ensureUniqueServiceCategoryIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("serviceCategories", fields);
  },
});

export const updateServiceCategory = mutation({
  args: {
    serviceCategoryId: v.id("serviceCategories"),
    ...canonicalUpdateArgs,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const category = await requireServiceCategory(ctx, args.serviceCategoryId);
    assertTaxonomyMutable(category);
    if (args.status !== undefined && args.status !== "active") {
      await assertServiceCategoryHasNoActiveServices(ctx, category._id);
    }
    await ctx.db.patch(
      "serviceCategories",
      category._id,
      canonicalPatch(args),
    );
    return null;
  },
});

export const archiveServiceCategory = mutation({
  args: { serviceCategoryId: v.id("serviceCategories") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const category = await requireServiceCategory(ctx, args.serviceCategoryId);
    if (category.status === "archived") return null;
    await assertServiceCategoryHasNoActiveServices(ctx, category._id);
    await ctx.db.patch("serviceCategories", category._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createService = mutation({
  args: { serviceCategoryId: v.id("serviceCategories"), ...canonicalCreateArgs },
  returns: v.id("services"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    await validateServiceParent(ctx, args.serviceCategoryId, args.status);
    const fields = canonicalCreateFields(args);
    await ensureUniqueServiceIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("services", {
      serviceCategoryId: args.serviceCategoryId,
      ...fields,
    });
  },
});

export const updateService = mutation({
  args: { serviceId: v.id("services"), ...canonicalUpdateArgs },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const service = await requireService(ctx, args.serviceId);
    assertTaxonomyMutable(service);
    if (args.status === "archived") {
      await assertServiceCanBeArchived(ctx, service._id);
    }
    await validateServiceParent(
      ctx,
      service.serviceCategoryId,
      args.status ?? service.status,
    );
    await ctx.db.patch("services", service._id, canonicalPatch(args));
    return null;
  },
});

export const archiveService = mutation({
  args: { serviceId: v.id("services") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const service = await requireService(ctx, args.serviceId);
    if (service.status === "archived") return null;
    await assertServiceCanBeArchived(ctx, service._id);
    await ctx.db.patch("services", service._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createCompanyCategory = mutation({
  args: canonicalCreateArgs,
  returns: v.id("companyCategories"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const fields = canonicalCreateFields(args);
    await ensureUniqueCompanyCategoryIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("companyCategories", fields);
  },
});

export const updateCompanyCategory = mutation({
  args: { companyCategoryId: v.id("companyCategories"), ...canonicalUpdateArgs },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const category = await requireCompanyCategory(ctx, args.companyCategoryId);
    assertTaxonomyMutable(category);
    await ctx.db.patch(
      "companyCategories",
      category._id,
      canonicalPatch(args),
    );
    return null;
  },
});

export const archiveCompanyCategory = mutation({
  args: { companyCategoryId: v.id("companyCategories") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const category = await requireCompanyCategory(ctx, args.companyCategoryId);
    if (category.status === "archived") return null;
    await ctx.db.patch("companyCategories", category._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createEquipmentCategory = mutation({
  args: canonicalCreateArgs,
  returns: v.id("equipmentCategories"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const fields = canonicalCreateFields(args);
    await ensureUniqueEquipmentCategoryIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("equipmentCategories", fields);
  },
});

export const updateEquipmentCategory = mutation({
  args: {
    equipmentCategoryId: v.id("equipmentCategories"),
    ...canonicalUpdateArgs,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const category = await requireEquipmentCategory(
      ctx,
      args.equipmentCategoryId,
    );
    assertTaxonomyMutable(category);
    if (args.status !== undefined && args.status !== "active") {
      await assertEquipmentCategoryHasNoActiveTypes(ctx, category._id);
    }
    await ctx.db.patch(
      "equipmentCategories",
      category._id,
      canonicalPatch(args),
    );
    return null;
  },
});

export const archiveEquipmentCategory = mutation({
  args: { equipmentCategoryId: v.id("equipmentCategories") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const category = await requireEquipmentCategory(
      ctx,
      args.equipmentCategoryId,
    );
    if (category.status === "archived") return null;
    await assertEquipmentCategoryHasNoActiveTypes(ctx, category._id);
    await ctx.db.patch("equipmentCategories", category._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const createEquipmentType = mutation({
  args: {
    equipmentCategoryId: v.id("equipmentCategories"),
    ...canonicalCreateArgs,
  },
  returns: v.id("equipmentTypes"),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    await validateEquipmentParent(
      ctx,
      args.equipmentCategoryId,
      args.status,
    );
    const fields = canonicalCreateFields(args);
    await ensureUniqueEquipmentTypeIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("equipmentTypes", {
      equipmentCategoryId: args.equipmentCategoryId,
      ...fields,
    });
  },
});

export const updateEquipmentType = mutation({
  args: { equipmentTypeId: v.id("equipmentTypes"), ...canonicalUpdateArgs },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const equipmentType = await requireEquipmentType(
      ctx,
      args.equipmentTypeId,
    );
    assertTaxonomyMutable(equipmentType);
    await validateEquipmentParent(
      ctx,
      equipmentType.equipmentCategoryId,
      args.status ?? equipmentType.status,
    );
    await ctx.db.patch(
      "equipmentTypes",
      equipmentType._id,
      canonicalPatch(args),
    );
    return null;
  },
});

export const archiveEquipmentType = mutation({
  args: { equipmentTypeId: v.id("equipmentTypes") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const equipmentType = await requireEquipmentType(
      ctx,
      args.equipmentTypeId,
    );
    if (equipmentType.status === "archived") return null;
    await ctx.db.patch("equipmentTypes", equipmentType._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
