import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { internalMutation } from "../_generated/server";
import {
  sanitizeTaxonomyKey,
  sanitizeTaxonomyName,
  sanitizeTaxonomySlug,
  sanitizeTaxonomySortOrder,
  taxonomyError,
} from "./helpers";
import {
  REVIEWED_COMPANY_CATEGORIES,
  REVIEWED_EQUIPMENT_CATEGORIES,
  REVIEWED_EQUIPMENT_TYPES,
  REVIEWED_PROFESSIONS,
  REVIEWED_PROFESSION_SPECIALTIES,
  REVIEWED_SERVICE_CATEGORIES,
  REVIEWED_SERVICES,
  REVIEWED_SPECIALTIES,
} from "./data/reviewed";
import type { TaxonomyStatus } from "./validators";

type Counts = { created: number; updated: number; skipped: number };
type RelationshipCounts = { created: number; skipped: number };
type ReviewedCanonicalRecord = {
  key: string;
  slug: string;
  nameFr: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
};
type ExistingCanonicalRecord = {
  _id: string;
  key: string;
  slug: string;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
  sortOrder?: number;
  status: TaxonomyStatus;
};
type SeedFields = ReviewedCanonicalRecord & {
  status: "active";
  updatedAt: number;
};

const countValidator = v.object({
  created: v.number(),
  updated: v.number(),
  skipped: v.number(),
});
const relationshipCountValidator = v.object({
  created: v.number(),
  skipped: v.number(),
});

function emptyCounts(): Counts {
  return { created: 0, updated: 0, skipped: 0 };
}

function reviewedFields(
  record: ReviewedCanonicalRecord,
  now: number,
): SeedFields {
  return {
    key: sanitizeTaxonomyKey(record.key),
    slug: sanitizeTaxonomySlug(record.slug),
    nameFr: sanitizeTaxonomyName(record.nameFr, "nameFr"),
    nameAr: sanitizeTaxonomyName(record.nameAr, "nameAr"),
    nameEn: sanitizeTaxonomyName(record.nameEn, "nameEn"),
    sortOrder: sanitizeTaxonomySortOrder(record.sortOrder),
    status: "active",
    updatedAt: now,
  };
}

async function upsertCanonical<TExisting extends ExistingCanonicalRecord>(
  record: ReviewedCanonicalRecord,
  now: number,
  counts: Counts,
  operations: {
    preserveExisting?: boolean;
    findByKey: (key: string) => Promise<TExisting | null>;
    findBySlug: (slug: string) => Promise<TExisting | null>;
    insert: (fields: SeedFields) => Promise<TExisting["_id"]>;
    patch: (
      id: TExisting["_id"],
      fields: { nameEn?: string; sortOrder?: number; updatedAt: number },
    ) => Promise<void>;
    assertExisting?: (existing: TExisting) => void;
  },
): Promise<{ id: TExisting["_id"]; status: TaxonomyStatus }> {
  const fields = reviewedFields(record, now);
  const [existing, slugMatch] = await Promise.all([
    operations.findByKey(fields.key),
    operations.findBySlug(fields.slug),
  ]);

  if (existing === null) {
    if (slugMatch !== null) {
      taxonomyError(
        "TAXONOMY_SEED_SLUG_CONFLICT",
        `The reviewed slug ${fields.slug} belongs to a different key.`,
      );
    }
    const id = await operations.insert(fields);
    counts.created += 1;
    return { id, status: "active" };
  }

  if (
    existing.slug !== fields.slug ||
    (slugMatch !== null && slugMatch._id !== existing._id)
  ) {
    taxonomyError(
      "TAXONOMY_SEED_IDENTITY_CONFLICT",
      `The existing key ${fields.key} does not match reviewed stable identity.`,
    );
  }
  operations.assertExisting?.(existing);

  if (existing.status === "archived") {
    counts.skipped += 1;
    return { id: existing._id, status: existing.status };
  }

  if (operations.preserveExisting) {
    const patch: { nameEn?: string; sortOrder?: number; updatedAt: number } = {
      updatedAt: now,
    };
    if (existing.nameEn === undefined) patch.nameEn = fields.nameEn;
    if (existing.sortOrder === undefined) patch.sortOrder = fields.sortOrder;
    if (patch.nameEn !== undefined || patch.sortOrder !== undefined) {
      await operations.patch(existing._id, patch);
      counts.updated += 1;
    } else {
      counts.skipped += 1;
    }
    return { id: existing._id, status: existing.status };
  }

  if (
    existing.nameEn !== fields.nameEn ||
    existing.sortOrder !== fields.sortOrder
  ) {
    await operations.patch(existing._id, {
      nameEn: fields.nameEn,
      sortOrder: fields.sortOrder,
      updatedAt: now,
    });
    counts.updated += 1;
  } else {
    counts.skipped += 1;
  }

  return { id: existing._id, status: existing.status };
}

function assertSeedParentAvailable(
  parent: { status: TaxonomyStatus },
  label: string,
  activeRequired = false,
) {
  if (parent.status === "archived") {
    taxonomyError(
      "TAXONOMY_SEED_ARCHIVED_PARENT",
      `Reviewed ${label} parent is archived; seed stopped without reactivating it.`,
    );
  }
  if (activeRequired && parent.status !== "active") {
    taxonomyError(
      "TAXONOMY_SEED_INACTIVE_PARENT",
      `Reviewed ${label} parent is inactive; seed stopped without changing its status.`,
    );
  }
}

export const seedTaxonomies = internalMutation({
  args: {
    preserveExisting: v.optional(v.boolean()),
  },
  returns: v.object({
    professions: countValidator,
    specialties: countValidator,
    professionSpecialties: relationshipCountValidator,
    serviceCategories: countValidator,
    services: countValidator,
    companyCategories: countValidator,
    equipmentCategories: countValidator,
    equipmentTypes: countValidator,
  }),
  handler: async (ctx, args) => {
    const preserveExisting = args.preserveExisting === true;
    const now = Date.now();
    const professions = emptyCounts();
    const specialties = emptyCounts();
    const professionSpecialties: RelationshipCounts = {
      created: 0,
      skipped: 0,
    };
    const serviceCategories = emptyCounts();
    const services = emptyCounts();
    const companyCategories = emptyCounts();
    const equipmentCategories = emptyCounts();
    const equipmentTypes = emptyCounts();
    const professionIds = new Map<string, Id<"professions">>();
    const professionStatuses = new Map<string, TaxonomyStatus>();
    const specialtyIds = new Map<string, Id<"specialties">>();
    const specialtyStatuses = new Map<string, TaxonomyStatus>();
    const serviceCategoryIds = new Map<string, Id<"serviceCategories">>();
    const serviceCategoryStatuses = new Map<string, TaxonomyStatus>();
    const equipmentCategoryIds = new Map<
      string,
      Id<"equipmentCategories">
    >();
    const equipmentCategoryStatuses = new Map<string, TaxonomyStatus>();

    for (const record of REVIEWED_PROFESSIONS) {
      const result = await upsertCanonical(record, now, professions, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("professions")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("professions")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) => await ctx.db.insert("professions", fields),
        patch: async (id, fields) => {
          await ctx.db.patch("professions", id, fields);
        },
      });
      professionIds.set(record.key, result.id as Id<"professions">);
      professionStatuses.set(record.key, result.status);
    }

    for (const record of REVIEWED_SPECIALTIES) {
      const result = await upsertCanonical(record, now, specialties, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("specialties")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("specialties")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) => await ctx.db.insert("specialties", fields),
        patch: async (id, fields) => {
          await ctx.db.patch("specialties", id, fields);
        },
      });
      specialtyIds.set(record.key, result.id as Id<"specialties">);
      specialtyStatuses.set(record.key, result.status);
    }

    for (const relationship of REVIEWED_PROFESSION_SPECIALTIES) {
      const professionId = professionIds.get(relationship.professionKey);
      const specialtyId = specialtyIds.get(relationship.specialtyKey);
      if (professionId === undefined || specialtyId === undefined) {
        taxonomyError(
          "TAXONOMY_SEED_MISSING_PARENT",
          "Reviewed profession-specialty relationship has a missing parent.",
        );
      }
      const professionStatus = professionStatuses.get(
        relationship.professionKey,
      )!;
      const specialtyStatus = specialtyStatuses.get(relationship.specialtyKey)!;
      if (
        preserveExisting &&
        (professionStatus === "archived" || specialtyStatus === "archived")
      ) {
        professionSpecialties.skipped += 1;
        continue;
      }
      assertSeedParentAvailable({ status: professionStatus }, "profession");
      assertSeedParentAvailable({ status: specialtyStatus }, "specialty");
      const existing = await ctx.db
        .query("professionSpecialties")
        .withIndex("by_profession_and_specialty", (index) =>
          index
            .eq("professionId", professionId)
            .eq("specialtyId", specialtyId),
        )
        .unique();
      if (existing === null) {
        await ctx.db.insert("professionSpecialties", {
          professionId,
          specialtyId,
          status: "active",
          updatedAt: now,
        });
        professionSpecialties.created += 1;
      } else {
        professionSpecialties.skipped += 1;
      }
    }

    for (const record of REVIEWED_SERVICE_CATEGORIES) {
      const result = await upsertCanonical(record, now, serviceCategories, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("serviceCategories")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("serviceCategories")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) =>
          await ctx.db.insert("serviceCategories", fields),
        patch: async (id, fields) => {
          await ctx.db.patch("serviceCategories", id, fields);
        },
      });
      serviceCategoryIds.set(
        record.key,
        result.id as Id<"serviceCategories">,
      );
      serviceCategoryStatuses.set(record.key, result.status);
    }

    for (const record of REVIEWED_SERVICES) {
      const serviceCategoryId = serviceCategoryIds.get(record.categoryKey);
      const parentStatus = serviceCategoryStatuses.get(record.categoryKey);
      if (serviceCategoryId === undefined || parentStatus === undefined) {
        taxonomyError(
          "TAXONOMY_SEED_MISSING_PARENT",
          `Service ${record.key} has a missing reviewed category.`,
        );
      }
      if (preserveExisting && parentStatus !== "active") {
        services.skipped += 1;
        continue;
      }
      assertSeedParentAvailable(
        { status: parentStatus },
        "service category",
        true,
      );
      await upsertCanonical(record, now, services, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("services")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("services")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) =>
          await ctx.db.insert("services", { serviceCategoryId, ...fields }),
        patch: async (id, fields) => {
          await ctx.db.patch("services", id, fields);
        },
        assertExisting: (existing) => {
          if (existing.serviceCategoryId !== serviceCategoryId) {
            taxonomyError(
              "TAXONOMY_SEED_PARENT_CONFLICT",
              `Service ${record.key} belongs to a different category.`,
            );
          }
        },
      });
    }

    for (const record of REVIEWED_COMPANY_CATEGORIES) {
      await upsertCanonical(record, now, companyCategories, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("companyCategories")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("companyCategories")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) =>
          await ctx.db.insert("companyCategories", fields),
        patch: async (id, fields) => {
          await ctx.db.patch("companyCategories", id, fields);
        },
      });
    }

    for (const record of REVIEWED_EQUIPMENT_CATEGORIES) {
      const result = await upsertCanonical(record, now, equipmentCategories, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("equipmentCategories")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("equipmentCategories")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) =>
          await ctx.db.insert("equipmentCategories", fields),
        patch: async (id, fields) => {
          await ctx.db.patch("equipmentCategories", id, fields);
        },
      });
      equipmentCategoryIds.set(
        record.key,
        result.id as Id<"equipmentCategories">,
      );
      equipmentCategoryStatuses.set(record.key, result.status);
    }

    for (const record of REVIEWED_EQUIPMENT_TYPES) {
      const equipmentCategoryId = equipmentCategoryIds.get(record.categoryKey);
      const parentStatus = equipmentCategoryStatuses.get(record.categoryKey);
      if (equipmentCategoryId === undefined || parentStatus === undefined) {
        taxonomyError(
          "TAXONOMY_SEED_MISSING_PARENT",
          `Equipment type ${record.key} has a missing reviewed category.`,
        );
      }
      if (preserveExisting && parentStatus !== "active") {
        equipmentTypes.skipped += 1;
        continue;
      }
      assertSeedParentAvailable(
        { status: parentStatus },
        "equipment category",
        true,
      );
      await upsertCanonical(record, now, equipmentTypes, {
        preserveExisting,
        findByKey: async (key) =>
          await ctx.db
            .query("equipmentTypes")
            .withIndex("by_key", (index) => index.eq("key", key))
            .unique(),
        findBySlug: async (slug) =>
          await ctx.db
            .query("equipmentTypes")
            .withIndex("by_slug", (index) => index.eq("slug", slug))
            .unique(),
        insert: async (fields) =>
          await ctx.db.insert("equipmentTypes", {
            equipmentCategoryId,
            ...fields,
          }),
        patch: async (id, fields) => {
          await ctx.db.patch("equipmentTypes", id, fields);
        },
        assertExisting: (existing) => {
          if (existing.equipmentCategoryId !== equipmentCategoryId) {
            taxonomyError(
              "TAXONOMY_SEED_PARENT_CONFLICT",
              `Equipment type ${record.key} belongs to a different category.`,
            );
          }
        },
      });
    }

    return {
      professions,
      specialties,
      professionSpecialties,
      serviceCategories,
      services,
      companyCategories,
      equipmentCategories,
      equipmentTypes,
    };
  },
});
