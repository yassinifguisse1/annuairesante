import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { query } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { appLocaleValidator } from "../localization";
import {
  geographyCatalogTargetValidator,
  geographyReferenceKindValidator,
  geographyReferenceSources,
  hasHistoricalGeographyReference,
  isProtectedPublicCity,
} from "./references";
import {
  cityDocumentValidator,
  geographyStatusValidator,
  neighborhoodDocumentValidator,
  provincePrefectureDocumentValidator,
  regionDocumentValidator,
} from "./validators";

const MAXIMUM_PUBLIC_REGIONS = 64;
const MAXIMUM_PUBLIC_CITIES = 512;
const MAXIMUM_CITY_SEARCH_RESULTS = 20;

export const CITY_BY_SLUG_INDEX = "by_slug" as const;

function normalizedPublicSlug(value: string) {
  const slug = value.trim();
  return isValidSlug(slug) ? slug : null;
}

export const listActiveRegions = query({
  args: {},
  returns: v.array(regionDocumentValidator),
  handler: async (ctx) => {
    const regions = await ctx.db
      .query("regions")
      .withIndex("by_status", (index) => index.eq("status", "active"))
      .take(MAXIMUM_PUBLIC_REGIONS);

    return [...regions].sort(
      (left, right) =>
        (left.sortOrder ?? Number.MAX_SAFE_INTEGER) -
          (right.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        left.nameFr.localeCompare(right.nameFr, "fr"),
    );
  },
});

export const getRegionBySlug = query({
  args: { slug: v.string() },
  returns: v.union(regionDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizedPublicSlug(args.slug);
    if (slug === null) return null;

    const region = await ctx.db
      .query("regions")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    return region?.status === "active" ? region : null;
  },
});

export const listProvincesByRegion = query({
  args: {
    regionId: v.id("regions"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(provincePrefectureDocumentValidator),
  handler: async (ctx, args) =>
    await ctx.db
      .query("provincesPrefectures")
      .withIndex("by_region_and_status", (index) =>
        index.eq("regionId", args.regionId).eq("status", "active"),
      )
      .paginate(args.paginationOpts),
});

export const listCitiesByRegion = query({
  args: {
    regionId: v.id("regions"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(cityDocumentValidator),
  handler: async (ctx, args) =>
    await ctx.db
      .query("cities")
      .withIndex("by_region_and_status", (index) =>
        index.eq("regionId", args.regionId).eq("status", "active"),
      )
      .paginate(args.paginationOpts),
});

export const listCitiesByProvincePrefecture = query({
  args: {
    provincePrefectureId: v.id("provincesPrefectures"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(cityDocumentValidator),
  handler: async (ctx, args) =>
    await ctx.db
      .query("cities")
      .withIndex("by_province_prefecture_and_status", (index) =>
        index
          .eq("provincePrefectureId", args.provincePrefectureId)
          .eq("status", "active"),
      )
      .paginate(args.paginationOpts),
});

export const getCityBySlug = query({
  args: { slug: v.string() },
  returns: v.union(cityDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizedPublicSlug(args.slug);
    if (slug === null) return null;

    const city = await ctx.db
      .query("cities")
      .withIndex(CITY_BY_SLUG_INDEX, (index) => index.eq("slug", slug))
      .unique();
    return city?.status === "active" ? city : null;
  },
});

export const listActiveCities = query({
  args: {},
  returns: v.array(cityDocumentValidator),
  handler: async (ctx) => {
    const cities = await ctx.db
      .query("cities")
      .withIndex("by_status", (index) => index.eq("status", "active"))
      .take(MAXIMUM_PUBLIC_CITIES);
    return [...cities].sort(
      (left, right) =>
        (left.sortOrder ?? Number.MAX_SAFE_INTEGER) -
          (right.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        left.nameFr.localeCompare(right.nameFr, "fr"),
    );
  },
});

export const listNeighborhoodsByCity = query({
  args: {
    cityId: v.id("cities"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(neighborhoodDocumentValidator),
  handler: async (ctx, args) =>
    await ctx.db
      .query("neighborhoods")
      .withIndex("by_city_and_status", (index) =>
        index.eq("cityId", args.cityId).eq("status", "active"),
      )
      .paginate(args.paginationOpts),
});

export const getNeighborhoodByCityAndSlug = query({
  args: { cityId: v.id("cities"), slug: v.string() },
  returns: v.union(neighborhoodDocumentValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizedPublicSlug(args.slug);
    if (slug === null) return null;

    const neighborhood = await ctx.db
      .query("neighborhoods")
      .withIndex("by_city_and_slug", (index) =>
        index.eq("cityId", args.cityId).eq("slug", slug),
      )
      .unique();
    return neighborhood?.status === "active" ? neighborhood : null;
  },
});

export const searchCities = query({
  args: {
    locale: appLocaleValidator,
    searchText: v.string(),
    limit: v.optional(v.number()),
  },
  returns: v.array(cityDocumentValidator),
  handler: async (ctx, args) => {
    const searchText = args.searchText.trim();
    if (searchText.length < 2 || searchText.length > 80) return [];

    const limit = Math.min(
      Math.max(Math.trunc(args.limit ?? 10), 1),
      MAXIMUM_CITY_SEARCH_RESULTS,
    );

    if (args.locale === "ar") {
      return await ctx.db
        .query("cities")
        .withSearchIndex("search_name_ar", (index) =>
          index.search("nameAr", searchText).eq("status", "active"),
        )
        .take(limit);
    }

    if (args.locale === "en") {
      return await ctx.db
        .query("cities")
        .withSearchIndex("search_name_en", (index) =>
          index.search("nameEn", searchText).eq("status", "active"),
        )
        .take(limit);
    }

    return await ctx.db
      .query("cities")
      .withSearchIndex("search_name_fr", (index) =>
        index.search("nameFr", searchText).eq("status", "active"),
      )
      .take(limit);
  },
});

const ADMIN_CATALOG_LIMIT = 512;
const ADMIN_USAGE_LIMIT = 100;

function normalizeCatalogSearch(value: string) {
  return value.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

type CatalogRecord = Doc<"regions"> | Doc<"provincesPrefectures"> | Doc<"cities">;

export const listGeographyAdmin = query({
  args: {
    kind: v.union(v.literal("regions"), v.literal("provinces"), v.literal("cities")),
    status: v.optional(geographyStatusValidator),
    regionId: v.optional(v.id("regions")),
    provincePrefectureId: v.optional(v.id("provincesPrefectures")),
    search: v.optional(v.string()),
    locale: appLocaleValidator,
  },
  returns: v.object({
    records: v.array(v.union(regionDocumentValidator, provincePrefectureDocumentValidator, cityDocumentValidator)),
    truncated: v.boolean(),
  }),
  handler: async (ctx, { kind, status, regionId, provincePrefectureId, search, locale }) => {
    await requirePermission(ctx, "geography.manage");
    const limit = ADMIN_CATALOG_LIMIT + 1;

    let records: CatalogRecord[];
    if (kind === "regions") {
      records = status
        ? await ctx.db.query("regions").withIndex("by_status", (q) => q.eq("status", status)).take(limit)
        : await ctx.db.query("regions").withIndex("by_creation_time").take(limit);
    } else if (kind === "provinces") {
      records = regionId
        ? await ctx.db.query("provincesPrefectures").withIndex("by_region_and_status", (q) => {
            const region = q.eq("regionId", regionId);
            return status ? region.eq("status", status) : region;
          }).take(limit)
        : await ctx.db.query("provincesPrefectures").withIndex("by_creation_time").take(limit);
    } else if (provincePrefectureId) {
      records = await ctx.db.query("cities").withIndex("by_province_prefecture_and_status", (q) => {
        const province = q.eq("provincePrefectureId", provincePrefectureId);
        return status ? province.eq("status", status) : province;
      }).take(limit);
    } else if (regionId) {
      records = await ctx.db.query("cities").withIndex("by_region_and_status", (q) => {
        const region = q.eq("regionId", regionId);
        return status ? region.eq("status", status) : region;
      }).take(limit);
    } else {
      records = status
        ? await ctx.db.query("cities").withIndex("by_status", (q) => q.eq("status", status)).take(limit)
        : await ctx.db.query("cities").withIndex("by_creation_time").take(limit);
    }

    const keyword = normalizeCatalogSearch((search ?? "").slice(0, 80));
    const label = (record: CatalogRecord) =>
      locale === "ar" ? record.nameAr : locale === "en" ? record.nameEn ?? record.nameFr : record.nameFr;

    return {
      truncated: records.length > ADMIN_CATALOG_LIMIT,
      records: records.slice(0, ADMIN_CATALOG_LIMIT).filter((record) =>
        (status === undefined || record.status === status) &&
        (kind === "regions" || !regionId || ("regionId" in record && record.regionId === regionId)) &&
        (!keyword || [record.nameFr, record.nameAr, record.nameEn, record.slug, record.code].some(
          (value) => value !== undefined && normalizeCatalogSearch(value).includes(keyword),
        )),
      ).sort((left, right) =>
        (left.sortOrder ?? Number.MAX_SAFE_INTEGER) - (right.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        label(left).localeCompare(label(right), locale) ||
        left.slug.localeCompare(right.slug),
      ),
    };
  },
});

export const getGeographyUsageAdmin = query({
  args: { target: geographyCatalogTargetValidator },
  returns: v.union(v.null(), v.object({
    protectedPublicUrl: v.boolean(),
    canChangeParent: v.boolean(),
    references: v.array(v.object({
      kind: geographyReferenceKindValidator,
      count: v.number(),
      capped: v.boolean(),
    })),
  })),
  handler: async (ctx, { target }) => {
    await requirePermission(ctx, "geography.manage");
    const record =
      target.kind === "regions" ? await ctx.db.get("regions", target.id)
        : target.kind === "provinces" ? await ctx.db.get("provincesPrefectures", target.id)
          : await ctx.db.get("cities", target.id);
    if (!record) return null;

    const [historicalReference, references] = await Promise.all([
      hasHistoricalGeographyReference(ctx, target, record.slug),
      Promise.all(geographyReferenceSources(ctx, target, record.slug, false).map(async ([kind, source]) => {
        const rows = await source.take(ADMIN_USAGE_LIMIT + 1);
        return { kind, count: Math.min(rows.length, ADMIN_USAGE_LIMIT), capped: rows.length > ADMIN_USAGE_LIMIT };
      })),
    ]);
    return {
      protectedPublicUrl: target.kind === "cities" && isProtectedPublicCity(record.slug),
      canChangeParent: record.status !== "archived" && !historicalReference && references.every(({ count }) => count === 0),
      references,
    };
  },
});
