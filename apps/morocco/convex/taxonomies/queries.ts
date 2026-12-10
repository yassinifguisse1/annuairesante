import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import {
  professionalRegistrationKeyValidator,
  registrationKeysForProfession,
} from "../providers/registrationValidators";

import type { Doc, Id } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { loadEditorialTaxonomyReferences, taxonomyError } from "./helpers";
import {
  companyCategoryDocumentValidator,
  equipmentCategoryDocumentValidator,
  equipmentTypeDocumentValidator,
  professionDocumentValidator,
  serviceCategoryDocumentValidator,
  serviceDocumentValidator,
  specialtyDocumentValidator,
  taxonomyStatusValidator,
} from "./validators";

const MAXIMUM_PUBLIC_CATALOG_ITEMS = 256;

function normalizePublicSlug(value: string) {
  const slug = value.trim();
  return isValidSlug(slug) ? slug : null;
}

function sortCatalog<T extends { sortOrder?: number; nameFr: string }>(
  records: T[],
) {
  return [...records].sort(
    (left, right) =>
      (left.sortOrder ?? Number.MAX_SAFE_INTEGER) -
        (right.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
      left.nameFr.localeCompare(right.nameFr, "fr"),
  );
}

function emptyPage(cursor: string | null) {
  return { page: [], isDone: true, continueCursor: cursor ?? "" };
}

export const listActiveProfessions = query({
  args: {},
  returns: v.array(professionDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("professions")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

export const getProfessionBySlug = query({
  args: { slug: v.string() },
  returns: v.union(professionDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const profession = await ctx.db
      .query("professions")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    return profession?.status === "active" ? profession : null;
  },
});

export const listActiveSpecialties = query({
  args: {},
  returns: v.array(specialtyDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("specialties")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

export const getSpecialtyBySlug = query({
  args: { slug: v.string() },
  returns: v.union(specialtyDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const specialty = await ctx.db
      .query("specialties")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    return specialty?.status === "active" ? specialty : null;
  },
});

export const listSpecialtiesForProfession = query({
  args: {
    professionId: v.id("professions"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(specialtyDocumentValidator),
  handler: async (ctx, args) => {
    const profession = await ctx.db.get("professions", args.professionId);
    if (profession?.status !== "active") {
      return emptyPage(args.paginationOpts.cursor);
    }

    const result = await ctx.db
      .query("professionSpecialties")
      .withIndex("by_profession_and_status", (index) =>
        index.eq("professionId", args.professionId).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const specialties = await Promise.all(
      result.page.map(({ specialtyId }) =>
        ctx.db.get("specialties", specialtyId),
      ),
    );

    return {
      ...result,
      page: specialties.filter(
        (specialty): specialty is NonNullable<typeof specialty> =>
          specialty?.status === "active",
      ),
    };
  },
});

export const listActiveServiceCategories = query({
  args: {},
  returns: v.array(serviceCategoryDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("serviceCategories")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

export const getServiceCategoryBySlug = query({
  args: { slug: v.string() },
  returns: v.union(serviceCategoryDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const category = await ctx.db
      .query("serviceCategories")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    return category?.status === "active" ? category : null;
  },
});

export const listServicesByCategory = query({
  args: {
    serviceCategoryId: v.id("serviceCategories"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(serviceDocumentValidator),
  handler: async (ctx, args) => {
    const category = await ctx.db.get(
      "serviceCategories",
      args.serviceCategoryId,
    );
    if (category?.status !== "active") {
      return emptyPage(args.paginationOpts.cursor);
    }
    return await ctx.db
      .query("services")
      .withIndex("by_category_and_status", (index) =>
        index
          .eq("serviceCategoryId", args.serviceCategoryId)
          .eq("status", "active"),
      )
      .paginate(args.paginationOpts);
  },
});

export const getServiceBySlug = query({
  args: { slug: v.string() },
  returns: v.union(serviceDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const service = await ctx.db
      .query("services")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (service?.status !== "active") return null;
    const category = await ctx.db.get(
      "serviceCategories",
      service.serviceCategoryId,
    );
    return category?.status === "active" ? service : null;
  },
});

export const listActiveServices = query({
  args: {},
  returns: v.array(serviceDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("services")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

export const listActiveCompanyCategories = query({
  args: {},
  returns: v.array(companyCategoryDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("companyCategories")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

export const getCompanyCategoryBySlug = query({
  args: { slug: v.string() },
  returns: v.union(companyCategoryDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const category = await ctx.db
      .query("companyCategories")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    return category?.status === "active" ? category : null;
  },
});

export const listActiveEquipmentCategories = query({
  args: {},
  returns: v.array(equipmentCategoryDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("equipmentCategories")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

export const getEquipmentCategoryBySlug = query({
  args: { slug: v.string() },
  returns: v.union(equipmentCategoryDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const category = await ctx.db
      .query("equipmentCategories")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    return category?.status === "active" ? category : null;
  },
});

export const listEquipmentTypesByCategory = query({
  args: {
    equipmentCategoryId: v.id("equipmentCategories"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(equipmentTypeDocumentValidator),
  handler: async (ctx, args) => {
    const category = await ctx.db.get(
      "equipmentCategories",
      args.equipmentCategoryId,
    );
    if (category?.status !== "active") {
      return emptyPage(args.paginationOpts.cursor);
    }
    return await ctx.db
      .query("equipmentTypes")
      .withIndex("by_category_and_status", (index) =>
        index
          .eq("equipmentCategoryId", args.equipmentCategoryId)
          .eq("status", "active"),
      )
      .paginate(args.paginationOpts);
  },
});

export const getEquipmentTypeBySlug = query({
  args: { slug: v.string() },
  returns: v.union(equipmentTypeDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const equipmentType = await ctx.db
      .query("equipmentTypes")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (equipmentType?.status !== "active") return null;
    const category = await ctx.db.get(
      "equipmentCategories",
      equipmentType.equipmentCategoryId,
    );
    return category?.status === "active" ? equipmentType : null;
  },
});

export const listActiveEquipmentTypes = query({
  args: {},
  returns: v.array(equipmentTypeDocumentValidator),
  handler: async (ctx) =>
    sortCatalog(
      await ctx.db
        .query("equipmentTypes")
        .withIndex("by_status", (index) => index.eq("status", "active"))
        .take(MAXIMUM_PUBLIC_CATALOG_ITEMS),
    ),
});

const taxonomyKindValidator = v.union(
  v.literal("professions"),
  v.literal("specialties"),
  v.literal("companyCategories"),
  v.literal("serviceCategories"),
  v.literal("services"),
  v.literal("equipmentCategories"),
  v.literal("equipmentTypes"),
);

const taxonomyEntryArgs = v.union(
  v.object({ kind: v.literal("professions"), id: v.id("professions") }),
  v.object({ kind: v.literal("specialties"), id: v.id("specialties") }),
  v.object({ kind: v.literal("companyCategories"), id: v.id("companyCategories") }),
  v.object({ kind: v.literal("serviceCategories"), id: v.id("serviceCategories") }),
  v.object({ kind: v.literal("services"), id: v.id("services") }),
  v.object({ kind: v.literal("equipmentCategories"), id: v.id("equipmentCategories") }),
  v.object({ kind: v.literal("equipmentTypes"), id: v.id("equipmentTypes") }),
  v.object({ kind: v.literal("professionSpecialties"), id: v.id("professionSpecialties") }),
);

const taxonomyNamesValidator = v.object({
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  slug: v.string(),
});

function taxonomyNames(record: { nameFr: string; nameAr: string; nameEn?: string; slug: string }) {
  return {
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    slug: record.slug,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

function normalizedSearch(text: string) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

function namesMatch(record: { nameFr: string; nameAr: string; nameEn?: string; slug: string; key?: string }, term: string) {
  return [record.nameFr, record.nameAr, record.nameEn, record.slug, record.key]
    .some((text) => text !== undefined && normalizedSearch(text).includes(term));
}

function assertAdminCatalogQuery(term: string, numItems: number) {
  if (term.length > 120 || !Number.isInteger(numItems) || numItems < 1 || numItems > 50) {
    taxonomyError("INVALID_TAXONOMY_LIST", "The catalog search or page size is invalid.");
  }
}

const adminTaxonomyRowValidator = taxonomyNamesValidator.extend({
  updatedAt: v.number(),
  id: v.union(v.id("professions"), v.id("specialties"), v.id("companyCategories"), v.id("serviceCategories"), v.id("services"),
    v.id("equipmentCategories"), v.id("equipmentTypes")),
  key: v.string(),
  status: taxonomyStatusValidator,
  sortOrder: v.optional(v.number()),
  parent: v.optional(taxonomyNamesValidator),
  /** Professions only: the numbers its practitioners can declare. */
  registrationNumbers: v.optional(v.array(professionalRegistrationKeyValidator)),
});

export const listAdminTaxonomies = query({
  args: {
    kind: taxonomyKindValidator,
    status: v.optional(taxonomyStatusValidator),
    term: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminTaxonomyRowValidator),
  handler: async (ctx, { kind, status, term, paginationOpts }) => {
    await requirePermission(ctx, "taxonomy.manage");
    assertAdminCatalogQuery(term, paginationOpts.numItems);

    const entries = ctx.db.query(kind);
    const results = await (status
      ? entries.withIndex("by_status", (index) => index.eq("status", status))
      : entries.withIndex("by_key")
    ).paginate(paginationOpts);
    const search = normalizedSearch(term);
    const page = await Promise.all(results.page
      .filter((record) => !search || namesMatch(record, search))
      .map(async (record) => {
        const parent = "serviceCategoryId" in record
          ? await ctx.db.get("serviceCategories", record.serviceCategoryId)
          : "equipmentCategoryId" in record
            ? await ctx.db.get("equipmentCategories", record.equipmentCategoryId)
            : null;
        return {
          ...taxonomyNames(record),
          id: record._id,
          key: record.key,
          updatedAt: record.updatedAt,
          status: record.status,
          ...(record.sortOrder === undefined ? {} : { sortOrder: record.sortOrder }),
          ...(parent ? { parent: taxonomyNames(parent) } : {}),
          ...(kind === "professions" && "key" in record
            ? {
                registrationNumbers: [
                  ...registrationKeysForProfession(record as Doc<"professions">),
                ],
              }
            : {}),
        };
      }));
    return { ...results, page };
  },
});

const adminCompatibilityRowValidator = v.object({
  id: v.id("professionSpecialties"),
  status: taxonomyStatusValidator,
  updatedAt: v.number(),
  specialty: v.union(taxonomyNamesValidator, v.null()),
});

export const listAdminProfessionSpecialties = query({
  args: {
    professionId: v.id("professions"),
    status: v.optional(taxonomyStatusValidator),
    term: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminCompatibilityRowValidator),
  handler: async (ctx, { professionId, status, term, paginationOpts }) => {
    await requirePermission(ctx, "taxonomy.manage");
    assertAdminCatalogQuery(term, paginationOpts.numItems);
    const entries = ctx.db.query("professionSpecialties");
    const results = await (status
      ? entries.withIndex("by_profession_and_status", (index) => index.eq("professionId", professionId).eq("status", status))
      : entries.withIndex("by_profession", (index) => index.eq("professionId", professionId))
    ).paginate(paginationOpts);
    const search = normalizedSearch(term);
    const page = await Promise.all(results.page.map(async (record) => {
      const specialty = await ctx.db.get("specialties", record.specialtyId);
      if (search && (!specialty || !namesMatch(specialty, search))) return null;
      return {
        id: record._id,
        status: record.status,
        updatedAt: record.updatedAt,
        specialty: specialty ? taxonomyNames(specialty) : null,
      };
    }));
    return { ...results, page: page.filter((record) => record !== null) };
  },
});

const usageTypeValidator = v.union(
  v.literal("professionals"),
  v.literal("companies"),
  v.literal("professionSpecialties"),
  v.literal("services"),
  v.literal("equipmentTypes"),
  v.literal("editorial"),
);
const usageGroupValidator = v.object({
  type: usageTypeValidator,
  total: v.number(),
  more: v.boolean(),
});
type UsageType = typeof usageTypeValidator.type;
const USAGE_LIMIT = 100;

function usageGroup(type: UsageType, records: unknown[]) {
  return { type, total: Math.min(records.length, USAGE_LIMIT), more: records.length > USAGE_LIMIT };
}

const editorialKinds = {
  professions: "profession",
  specialties: "specialty",
  companyCategories: "company_category",
  serviceCategories: "service_category",
  services: "service",
  equipmentCategories: "equipment_category",
  equipmentTypes: "equipment_type",
} as const;

async function taxonomyUsage(ctx: QueryCtx, entry: Exclude<typeof taxonomyEntryArgs.type, { kind: "professionSpecialties" }>) {
  const record = await ctx.db.get(entry.kind, entry.id);
  if (!record) taxonomyError("TAXONOMY_NOT_FOUND", "The taxonomy record was not found.");
  const limit = USAGE_LIMIT + 1;
  const toGroup = async (type: UsageType, rows: Promise<unknown[]>) => usageGroup(type, await rows);
  const groups = [toGroup("editorial", loadEditorialTaxonomyReferences(ctx, editorialKinds[entry.kind], record, limit))];
  switch (entry.kind) {
    case "professions":
      groups.push(
        toGroup("professionSpecialties", ctx.db.query("professionSpecialties").withIndex("by_profession", (index) => index.eq("professionId", entry.id)).take(limit)),
        toGroup("professionals", ctx.db.query("professionalProfessions").withIndex("by_profession", (index) => index.eq("professionId", entry.id)).take(limit)),
      );
      break;
    case "specialties":
      groups.push(
        toGroup("professionSpecialties", ctx.db.query("professionSpecialties").withIndex("by_specialty", (index) => index.eq("specialtyId", entry.id)).take(limit)),
        toGroup("professionals", ctx.db.query("professionalSpecialties").withIndex("by_specialty", (index) => index.eq("specialtyId", entry.id)).take(limit)),
      );
      break;
    case "companyCategories":
      groups.push(toGroup("companies", ctx.db.query("companyCategoryLinks").withIndex("by_category", (index) => index.eq("companyCategoryId", entry.id)).take(limit)));
      break;
    case "serviceCategories":
      groups.push(toGroup("services", ctx.db.query("services").withIndex("by_category", (index) => index.eq("serviceCategoryId", entry.id)).take(limit)));
      break;
    case "services":
      groups.push(
        toGroup("professionals", ctx.db.query("professionalServices").withIndex("by_service", (index) => index.eq("serviceId", entry.id)).take(limit)),
        toGroup("companies", ctx.db.query("companyServices").withIndex("by_service", (index) => index.eq("serviceId", entry.id)).take(limit)),
      );
      break;
    case "equipmentCategories":
      groups.push(toGroup("equipmentTypes", ctx.db.query("equipmentTypes").withIndex("by_category", (index) => index.eq("equipmentCategoryId", entry.id)).take(limit)));
      break;
    case "equipmentTypes":
      groups.push(toGroup("companies", ctx.db.query("companyEquipment").withIndex("by_equipment_type", (index) => index.eq("equipmentTypeId", entry.id)).take(limit)));
      break;
  }
  return await Promise.all(groups);
}

async function compatibilityUsage(ctx: QueryCtx, id: Id<"professionSpecialties">) {
  const record: Doc<"professionSpecialties"> | null = await ctx.db.get("professionSpecialties", id);
  if (!record) taxonomyError("TAXONOMY_NOT_FOUND", "The profession-specialty relationship was not found.");
  const rows = await ctx.db
    .query("professionalSpecialties")
    .withIndex("by_profession_and_specialty_and_status", (index) => index
      .eq("professionId", record.professionId)
      .eq("specialtyId", record.specialtyId))
    .take(USAGE_LIMIT + 1);
  return [usageGroup("professionals", rows)];
}

export const getAdminTaxonomyUsage = query({
  args: { entry: taxonomyEntryArgs },
  returns: v.array(usageGroupValidator),
  handler: async (ctx, { entry }) => {
    await requirePermission(ctx, "taxonomy.manage");
    return entry.kind === "professionSpecialties"
      ? await compatibilityUsage(ctx, entry.id)
      : await taxonomyUsage(ctx, entry);
  },
});
