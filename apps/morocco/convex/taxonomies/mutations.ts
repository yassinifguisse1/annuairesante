import { v } from "convex/values";

import {
  PROFESSIONAL_REGISTRATION_KEYS,
  professionalRegistrationKeyValidator,
  type ProfessionalRegistrationKey,
} from "../providers/registrationValidators";

import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { mutation } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import {
  assertCompanyCategoryCanBeDisabled,
  assertCompatibilityCanBeDisabled,
  assertEquipmentCategoryHasNoActiveTypes,
  assertEquipmentTypeCanBeDisabled,
  assertProfessionCanBeArchived,
  assertServiceCanBeArchived,
  assertServiceCategoryHasNoActiveServices,
  assertSpecialtyCanBeArchived,
  assertTaxonomyHasNoPublicReferences,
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
  taxonomyError,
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
  expectedUpdatedAt: v.optional(v.number()),
  nameFr: v.optional(v.string()),
  nameAr: v.optional(v.string()),
  nameEn: v.optional(v.string()),
  status: v.optional(taxonomyStatusValidator),
  sortOrder: v.optional(v.union(v.number(), v.null())),
};

type CanonicalUpdateInput = {
  nameFr?: string;
  nameAr?: string;
  nameEn?: string;
  status?: TaxonomyStatus;
  sortOrder?: number | null;
};

type CanonicalPatch = Partial<
  Pick<
    Doc<"professions">,
    "nameFr" | "nameAr" | "nameEn" | "status"
  >
> & { updatedAt: number; sortOrder?: number | undefined };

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

function canonicalPatch(args: CanonicalUpdateInput, previousUpdatedAt: number): CanonicalPatch {
  const patch: CanonicalPatch = { updatedAt: Math.max(Date.now(), previousUpdatedAt + 1) };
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
    patch.sortOrder = args.sortOrder === null ? undefined : sanitizeTaxonomySortOrder(args.sortOrder);
  }
  return patch;
}

function assertTaxonomyRevision(record: { updatedAt: number }, expectedUpdatedAt: number | undefined) {
  if (expectedUpdatedAt !== undefined && record.updatedAt !== expectedUpdatedAt) {
    taxonomyError("TAXONOMY_CHANGED", "This taxonomy record changed since it was opened.");
  }
}

function disablesTaxonomy(status: TaxonomyStatus | undefined) {
  return status === "inactive" || status === "archived";
}

const professionRegistrationArgs = {
  registrationNumbers: v.optional(v.array(professionalRegistrationKeyValidator)),
};

/** Keeps the canonical order and drops duplicates. */
function professionRegistration(
  value: readonly ProfessionalRegistrationKey[] | undefined,
) {
  if (value === undefined) return {};
  return {
    registrationNumbers: PROFESSIONAL_REGISTRATION_KEYS.filter((key) =>
      value.includes(key),
    ),
  };
}

export const createProfession = mutation({
  args: { ...canonicalCreateArgs, ...professionRegistrationArgs },
  returns: v.id("professions"),
  handler: async (ctx, { registrationNumbers, ...args }) => {
    await requirePermission(ctx, "taxonomy.manage");
    const fields = canonicalCreateFields(args);
    await ensureUniqueProfessionIdentity(ctx, fields.key, fields.slug);
    return await ctx.db.insert("professions", {
      ...fields,
      ...professionRegistration(registrationNumbers),
    });
  },
});

export const updateProfession = mutation({
  args: {
    professionId: v.id("professions"),
    ...canonicalUpdateArgs,
    ...professionRegistrationArgs,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "taxonomy.manage");
    const profession = await requireProfession(ctx, args.professionId);
    assertTaxonomyMutable(profession);
    assertTaxonomyRevision(profession, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== profession.status) {
      await assertProfessionCanBeArchived(ctx, profession._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "profession", profession);
    }
    await ctx.db.patch("professions", profession._id, {
      ...canonicalPatch(args, profession.updatedAt),
      ...professionRegistration(args.registrationNumbers),
    });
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
    await assertTaxonomyHasNoPublicReferences(ctx, "profession", profession);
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
    assertTaxonomyRevision(specialty, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== specialty.status) {
      await assertSpecialtyCanBeArchived(ctx, specialty._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "specialty", specialty);
    }
    await ctx.db.patch("specialties", specialty._id, canonicalPatch(args, specialty.updatedAt));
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
    await assertTaxonomyHasNoPublicReferences(ctx, "specialty", specialty);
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
    await assertCompatibilityCanBeDisabled(ctx, relationship);
    await ctx.db.patch("professionSpecialties", relationship._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const updateProfessionSpecialtyStatus = mutation({
  args: {
    professionSpecialtyId: v.id("professionSpecialties"),
    status: v.union(v.literal("active"), v.literal("inactive")),
    expectedUpdatedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { professionSpecialtyId, status, expectedUpdatedAt }) => {
    await requirePermission(ctx, "taxonomy.manage");
    const relationship = await requireProfessionSpecialty(ctx, professionSpecialtyId);
    assertTaxonomyMutable(relationship);
    assertTaxonomyRevision(relationship, expectedUpdatedAt);
    if (relationship.status === status) return null;
    if (status === "inactive") {
      await assertCompatibilityCanBeDisabled(ctx, relationship);
    } else {
      await validateProfessionSpecialtyParents(ctx, {
        professionId: relationship.professionId,
        specialtyId: relationship.specialtyId,
        status,
      });
    }
    await ctx.db.patch("professionSpecialties", relationship._id, {
      status,
      updatedAt: Math.max(Date.now(), relationship.updatedAt + 1),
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
    assertTaxonomyRevision(category, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== category.status) {
      await assertServiceCategoryHasNoActiveServices(ctx, category._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "service_category", category);
    }
    await ctx.db.patch(
      "serviceCategories",
      category._id,
      canonicalPatch(args, category.updatedAt),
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
    await assertTaxonomyHasNoPublicReferences(ctx, "service_category", category);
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
    assertTaxonomyRevision(service, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== service.status) {
      await assertServiceCanBeArchived(ctx, service._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "service", service);
    }
    await validateServiceParent(
      ctx,
      service.serviceCategoryId,
      args.status ?? service.status,
    );
    await ctx.db.patch("services", service._id, canonicalPatch(args, service.updatedAt));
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
    await assertTaxonomyHasNoPublicReferences(ctx, "service", service);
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
    assertTaxonomyRevision(category, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== category.status) {
      await assertCompanyCategoryCanBeDisabled(ctx, category._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "company_category", category);
    }
    await ctx.db.patch(
      "companyCategories",
      category._id,
      canonicalPatch(args, category.updatedAt),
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
    await assertCompanyCategoryCanBeDisabled(ctx, category._id);
    await assertTaxonomyHasNoPublicReferences(ctx, "company_category", category);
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
    assertTaxonomyRevision(category, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== category.status) {
      await assertEquipmentCategoryHasNoActiveTypes(ctx, category._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "equipment_category", category);
    }
    await ctx.db.patch(
      "equipmentCategories",
      category._id,
      canonicalPatch(args, category.updatedAt),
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
    await assertTaxonomyHasNoPublicReferences(ctx, "equipment_category", category);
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
    assertTaxonomyRevision(equipmentType, args.expectedUpdatedAt);
    if (disablesTaxonomy(args.status) && args.status !== equipmentType.status) {
      await assertEquipmentTypeCanBeDisabled(ctx, equipmentType._id);
      await assertTaxonomyHasNoPublicReferences(ctx, "equipment_type", equipmentType);
    }
    await validateEquipmentParent(
      ctx,
      equipmentType.equipmentCategoryId,
      args.status ?? equipmentType.status,
    );
    await ctx.db.patch(
      "equipmentTypes",
      equipmentType._id,
      canonicalPatch(args, equipmentType.updatedAt),
    );
    const renamed = await ctx.db.get("equipmentTypes", equipmentType._id);
    if (
      renamed?.nameFr !== equipmentType.nameFr ||
      renamed.nameAr !== equipmentType.nameAr ||
      renamed.nameEn !== equipmentType.nameEn
    ) {
      // Product search also reads the names of the product's Equipment Type.
      await ctx.scheduler.runAfter(0, internal.companies.equipmentSearch.refreshEquipmentSearchText, {
        equipmentTypeId: equipmentType._id,
      });
    }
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
    await assertEquipmentTypeCanBeDisabled(ctx, equipmentType._id);
    await assertTaxonomyHasNoPublicReferences(ctx, "equipment_type", equipmentType);
    await ctx.db.patch("equipmentTypes", equipmentType._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
