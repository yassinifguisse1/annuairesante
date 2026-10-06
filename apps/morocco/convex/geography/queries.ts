import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import { appLocaleValidator } from "../localization";
import {
  cityDocumentValidator,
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
