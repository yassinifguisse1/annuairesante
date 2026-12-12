import { v } from "convex/values";

import { internal } from "../_generated/api";
import { internalAction } from "../_generated/server";

type UpsertCounts = {
  created: number;
  updated: number;
  skipped: number;
};

type RelationshipCounts = {
  created: number;
  skipped: number;
};

type SyncReviewedCatalogsResult = {
  geography: {
    regions: UpsertCounts;
    provincesPrefectures: UpsertCounts;
    cities: UpsertCounts;
  };
  taxonomies: {
    professions: UpsertCounts;
    specialties: UpsertCounts;
    professionSpecialties: RelationshipCounts;
    serviceCategories: UpsertCounts;
    services: UpsertCounts;
    companyCategories: UpsertCounts;
    equipmentCategories: UpsertCounts;
    equipmentTypes: UpsertCounts;
  };
  languages: UpsertCounts;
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

/**
 * Non-destructive, idempotent sync for reviewed Morocco reference catalogs.
 * Inserts any newly added regions, provinces/prefectures, cities, professions,
 * specialties, services, and spoken languages without overwriting existing
 * administrator edits.
 */
export const syncReviewedCatalogs = internalAction({
  args: {},
  returns: v.object({
    geography: v.object({
      regions: countValidator,
      provincesPrefectures: countValidator,
      cities: countValidator,
    }),
    taxonomies: v.object({
      professions: countValidator,
      specialties: countValidator,
      professionSpecialties: relationshipCountValidator,
      serviceCategories: countValidator,
      services: countValidator,
      companyCategories: countValidator,
      equipmentCategories: countValidator,
      equipmentTypes: countValidator,
    }),
    languages: countValidator,
  }),
  handler: async (ctx): Promise<SyncReviewedCatalogsResult> => {
    const geography: SyncReviewedCatalogsResult["geography"] =
      await ctx.runMutation(internal.geography.seed.seedGeography, {
        preserveExisting: true,
      });
    const taxonomies: SyncReviewedCatalogsResult["taxonomies"] =
      await ctx.runMutation(internal.taxonomies.seed.seedTaxonomies, {
        preserveExisting: true,
      });
    const languages: SyncReviewedCatalogsResult["languages"] =
      await ctx.runMutation(internal.professionals.seed.seedLanguages, {});

    return { geography, taxonomies, languages };
  },
});
