import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { internalMutation } from "../_generated/server";
import {
  REVIEWED_CITIES,
  REVIEWED_PROVINCES_PREFECTURES,
  REVIEWED_REGIONS,
} from "./data/reviewed";
import {
  geographyError,
  sanitizeRequiredName,
  sanitizeSlug,
  sanitizeSortOrder,
  validateCityHierarchy,
  validateProvincePrefectureParent,
} from "./helpers";

const upsertCountsValidator = v.object({
  created: v.number(),
  updated: v.number(),
  skipped: v.number(),
});

const seedResultValidator = v.object({
  regions: upsertCountsValidator,
  provincesPrefectures: upsertCountsValidator,
  cities: upsertCountsValidator,
});

type UpsertCounts = {
  created: number;
  updated: number;
  skipped: number;
};

function emptyCounts(): UpsertCounts {
  return { created: 0, updated: 0, skipped: 0 };
}

export const seedGeography = internalMutation({
  args: {},
  returns: seedResultValidator,
  handler: async (ctx) => {
    const now = Date.now();
    const regions = emptyCounts();
    const provincesPrefectures = emptyCounts();
    const cities = emptyCounts();
    const regionIds = new Map<string, Id<"regions">>();
    const provincePrefectureIds = new Map<
      string,
      Id<"provincesPrefectures">
    >();

    for (const definition of REVIEWED_REGIONS) {
      const slug = sanitizeSlug(definition.slug);
      const nameFr = sanitizeRequiredName(definition.nameFr, "nameFr");
      const nameAr = sanitizeRequiredName(definition.nameAr, "nameAr");
      const nameEn = sanitizeRequiredName(definition.nameEn, "nameEn");
      const sortOrder = sanitizeSortOrder(definition.sortOrder);
      const existing = await ctx.db
        .query("regions")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();

      if (existing === null) {
        const regionId = await ctx.db.insert("regions", {
          nameFr,
          nameAr,
          nameEn,
          slug,
          status: "active",
          sortOrder,
          updatedAt: now,
        });
        regionIds.set(slug, regionId);
        regions.created += 1;
        continue;
      }

      regionIds.set(slug, existing._id);
      if (
        existing.nameEn !== nameEn ||
        existing.sortOrder !== sortOrder
      ) {
        await ctx.db.patch("regions", existing._id, {
          nameEn,
          sortOrder,
          updatedAt: now,
        });
        regions.updated += 1;
      } else {
        regions.skipped += 1;
      }
    }

    for (const definition of REVIEWED_PROVINCES_PREFECTURES) {
      const regionId = regionIds.get(definition.regionSlug);
      if (regionId === undefined) {
        geographyError(
          "INVALID_GEOGRAPHY_SEED",
          `Seed region ${definition.regionSlug} is missing.`,
        );
      }
      const slug = sanitizeSlug(definition.slug);
      const nameFr = sanitizeRequiredName(definition.nameFr, "nameFr");
      const nameAr = sanitizeRequiredName(definition.nameAr, "nameAr");
      const nameEn = sanitizeRequiredName(definition.nameEn, "nameEn");
      const sortOrder = sanitizeSortOrder(definition.sortOrder);
      const existing = await ctx.db
        .query("provincesPrefectures")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();

      if (existing === null) {
        await validateProvincePrefectureParent(ctx, regionId, "active");
        const provincePrefectureId = await ctx.db.insert(
          "provincesPrefectures",
          {
            regionId,
            type: definition.type,
            nameFr,
            nameAr,
            nameEn,
            slug,
            status: "active",
            sortOrder,
            updatedAt: now,
          },
        );
        provincePrefectureIds.set(slug, provincePrefectureId);
        provincesPrefectures.created += 1;
        continue;
      }

      if (existing.regionId !== regionId) {
        geographyError(
          "GEOGRAPHY_SEED_HIERARCHY_CONFLICT",
          `Existing province or prefecture ${slug} belongs to another region.`,
        );
      }

      provincePrefectureIds.set(slug, existing._id);
      if (
        existing.type !== definition.type ||
        existing.nameEn !== nameEn ||
        existing.sortOrder !== sortOrder
      ) {
        await ctx.db.patch("provincesPrefectures", existing._id, {
          type: definition.type,
          nameEn,
          sortOrder,
          updatedAt: now,
        });
        provincesPrefectures.updated += 1;
      } else {
        provincesPrefectures.skipped += 1;
      }
    }

    for (const definition of REVIEWED_CITIES) {
      const regionId = regionIds.get(definition.regionSlug);
      const provincePrefectureId = provincePrefectureIds.get(
        definition.provincePrefectureSlug,
      );
      if (regionId === undefined || provincePrefectureId === undefined) {
        geographyError(
          "INVALID_GEOGRAPHY_SEED",
          `Seed parents for city ${definition.slug} are missing.`,
        );
      }

      const slug = sanitizeSlug(definition.slug);
      const nameFr = sanitizeRequiredName(definition.nameFr, "nameFr");
      const nameAr = sanitizeRequiredName(definition.nameAr, "nameAr");
      const nameEn = sanitizeRequiredName(definition.nameEn, "nameEn");
      const sortOrder = sanitizeSortOrder(definition.sortOrder);
      const existing = await ctx.db
        .query("cities")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();

      if (existing === null) {
        await validateCityHierarchy(ctx, {
          regionId,
          provincePrefectureId,
          status: "active",
        });
        await ctx.db.insert("cities", {
          regionId,
          provincePrefectureId,
          nameFr,
          nameAr,
          nameEn,
          slug,
          status: "active",
          sortOrder,
          updatedAt: now,
        });
        cities.created += 1;
        continue;
      }

      if (
        existing.regionId !== regionId ||
        existing.provincePrefectureId !== provincePrefectureId
      ) {
        geographyError(
          "GEOGRAPHY_SEED_HIERARCHY_CONFLICT",
          `Existing city ${slug} has different administrative parents.`,
        );
      }

      if (
        existing.nameEn !== nameEn ||
        existing.sortOrder !== sortOrder
      ) {
        await ctx.db.patch("cities", existing._id, {
          nameEn,
          sortOrder,
          updatedAt: now,
        });
        cities.updated += 1;
      } else {
        cities.skipped += 1;
      }
    }

    return { regions, provincesPrefectures, cities };
  },
});
