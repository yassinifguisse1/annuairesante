import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

import { internalQuery } from "./_generated/server";

const localizedTableValidator = v.union(
  v.literal("regions"),
  v.literal("provincesPrefectures"),
  v.literal("cities"),
  v.literal("neighborhoods"),
  v.literal("professions"),
  v.literal("specialties"),
  v.literal("serviceCategories"),
  v.literal("services"),
  v.literal("companyCategories"),
  v.literal("equipmentCategories"),
  v.literal("equipmentTypes"),
);

const resultValidator = v.object({
  table: localizedTableValidator,
  total: v.number(),
  withNameEn: v.number(),
  missingNameEn: v.number(),
  isDone: v.boolean(),
  continueCursor: v.string(),
});

type LocalizedTable =
  | "regions"
  | "provincesPrefectures"
  | "cities"
  | "neighborhoods"
  | "professions"
  | "specialties"
  | "serviceCategories"
  | "services"
  | "companyCategories"
  | "equipmentCategories"
  | "equipmentTypes";

export const auditNameEnPage = internalQuery({
  args: {
    table: localizedTableValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: resultValidator,
  handler: async (ctx, args) => {
    const paginate = async (table: LocalizedTable) => {
      switch (table) {
        case "regions":
          return await ctx.db.query("regions").paginate(args.paginationOpts);
        case "provincesPrefectures":
          return await ctx.db
            .query("provincesPrefectures")
            .paginate(args.paginationOpts);
        case "cities":
          return await ctx.db.query("cities").paginate(args.paginationOpts);
        case "neighborhoods":
          return await ctx.db
            .query("neighborhoods")
            .paginate(args.paginationOpts);
        case "professions":
          return await ctx.db
            .query("professions")
            .paginate(args.paginationOpts);
        case "specialties":
          return await ctx.db
            .query("specialties")
            .paginate(args.paginationOpts);
        case "serviceCategories":
          return await ctx.db
            .query("serviceCategories")
            .paginate(args.paginationOpts);
        case "services":
          return await ctx.db.query("services").paginate(args.paginationOpts);
        case "companyCategories":
          return await ctx.db
            .query("companyCategories")
            .paginate(args.paginationOpts);
        case "equipmentCategories":
          return await ctx.db
            .query("equipmentCategories")
            .paginate(args.paginationOpts);
        case "equipmentTypes":
          return await ctx.db
            .query("equipmentTypes")
            .paginate(args.paginationOpts);
      }
    };

    const page = await paginate(args.table);
    const withNameEn = page.page.filter(
      (record) => Boolean(record.nameEn?.trim()),
    ).length;

    return {
      table: args.table,
      total: page.page.length,
      withNameEn,
      missingNameEn: page.page.length - withNameEn,
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});
