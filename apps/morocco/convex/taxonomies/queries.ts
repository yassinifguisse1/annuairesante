import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import {
  companyCategoryDocumentValidator,
  equipmentCategoryDocumentValidator,
  equipmentTypeDocumentValidator,
  professionDocumentValidator,
  serviceCategoryDocumentValidator,
  serviceDocumentValidator,
  specialtyDocumentValidator,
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
