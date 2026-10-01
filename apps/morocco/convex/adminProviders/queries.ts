import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { companyProfileStatusValidator, companyVerificationStatusValidator } from "../companies/validators";
import { professionalProfileStatusValidator, professionalVerificationStatusValidator } from "../professionals/validators";
import {
  assertAdminProviderPageSize,
  countAdminProviders,
  displayNameMatchesSearch,
  getProviderManagementCapabilities,
  normalizeAdminSearch,
  presentAdminCompanyDetail,
  presentAdminCompanyInventoryRow,
  presentAdminProfessionalDetail,
  presentAdminProfessionalInventoryRow,
  requireProviderInventoryReader,
  searchSeed,
} from "./helpers";
import {
  adminCompanyDetailValidator,
  adminCompanyInventoryRowValidator,
  adminProfessionalDetailValidator,
  adminProfessionalInventoryRowValidator,
  adminProviderAccessValidator,
  adminProviderCountsValidator,
} from "./validators";

const professionalListArgs = {
  search: v.optional(v.string()),
  profileStatus: v.optional(professionalProfileStatusValidator),
  verificationStatus: v.optional(professionalVerificationStatusValidator),
  professionSlug: v.optional(v.string()),
  paginationOpts: paginationOptsValidator,
};

const companyListArgs = {
  search: v.optional(v.string()),
  profileStatus: v.optional(companyProfileStatusValidator),
  verificationStatus: v.optional(companyVerificationStatusValidator),
  categorySlug: v.optional(v.string()),
  paginationOpts: paginationOptsValidator,
};

function matchesProfessionalFilters(
  professional: Doc<"professionals">,
  args: {
    search?: string;
    profileStatus?: Doc<"professionals">["profileStatus"];
    verificationStatus?: Doc<"professionals">["verificationStatus"];
  },
) {
  if (args.profileStatus !== undefined && professional.profileStatus !== args.profileStatus) {
    return false;
  }
  if (
    args.verificationStatus !== undefined &&
    professional.verificationStatus !== args.verificationStatus
  ) {
    return false;
  }
  if (args.search !== undefined && !displayNameMatchesSearch(professional.displayName, args.search)) {
    return false;
  }
  return true;
}

function matchesCompanyFilters(
  company: Doc<"companies">,
  args: {
    search?: string;
    profileStatus?: Doc<"companies">["profileStatus"];
    verificationStatus?: Doc<"companies">["verificationStatus"];
  },
) {
  if (args.profileStatus !== undefined && company.profileStatus !== args.profileStatus) {
    return false;
  }
  if (
    args.verificationStatus !== undefined &&
    company.verificationStatus !== args.verificationStatus
  ) {
    return false;
  }
  if (args.search !== undefined && !displayNameMatchesSearch(company.displayName, args.search)) {
    return false;
  }
  return true;
}

async function paginateProfessionals(
  ctx: Parameters<typeof requireProviderInventoryReader>[0],
  args: {
    search?: string;
    profileStatus?: Doc<"professionals">["profileStatus"];
    verificationStatus?: Doc<"professionals">["verificationStatus"];
    professionId?: Id<"professions">;
    paginationOpts: { cursor: string | null; numItems: number };
  },
) {
  if (args.search !== undefined) {
    const searched = await ctx.db
      .query("professionals")
      .withSearchIndex("search_display_name", (index) => {
        const query = index.search("displayName", searchSeed(args.search!));
        if (args.profileStatus !== undefined && args.verificationStatus !== undefined) {
          return query
            .eq("profileStatus", args.profileStatus)
            .eq("verificationStatus", args.verificationStatus);
        }
        if (args.profileStatus !== undefined) {
          return query.eq("profileStatus", args.profileStatus);
        }
        if (args.verificationStatus !== undefined) {
          return query.eq("verificationStatus", args.verificationStatus);
        }
        return query;
      })
      .paginate(args.paginationOpts);
    return {
      ...searched,
      page: searched.page.filter((professional) =>
        matchesProfessionalFilters(professional, args),
      ),
    };
  }

  if (args.professionId !== undefined) {
    const assignments = await ctx.db
      .query("professionalProfessions")
      .withIndex("by_profession_and_status", (index) =>
        index.eq("professionId", args.professionId!).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const professionals = (
      await Promise.all(
        assignments.page.map((row) => ctx.db.get("professionals", row.professionalId)),
      )
    ).filter((professional): professional is Doc<"professionals"> => professional !== null);
    const seen = new Set<string>();
    return {
      ...assignments,
      page: professionals.filter((professional) => {
        if (seen.has(professional._id)) return false;
        seen.add(professional._id);
        return matchesProfessionalFilters(professional, args);
      }),
    };
  }

  if (args.profileStatus !== undefined && args.verificationStatus !== undefined) {
    return await ctx.db
      .query("professionals")
      .withIndex("by_profile_status_verification_and_updated", (index) =>
        index
          .eq("profileStatus", args.profileStatus!)
          .eq("verificationStatus", args.verificationStatus!),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  if (args.profileStatus !== undefined) {
    return await ctx.db
      .query("professionals")
      .withIndex("by_profile_status_and_updated", (index) =>
        index.eq("profileStatus", args.profileStatus!),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  if (args.verificationStatus !== undefined) {
    return await ctx.db
      .query("professionals")
      .withIndex("by_verification_status_and_updated", (index) =>
        index.eq("verificationStatus", args.verificationStatus!),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  return await ctx.db.query("professionals").order("desc").paginate(args.paginationOpts);
}

async function paginateCompanies(
  ctx: Parameters<typeof requireProviderInventoryReader>[0],
  args: {
    search?: string;
    profileStatus?: Doc<"companies">["profileStatus"];
    verificationStatus?: Doc<"companies">["verificationStatus"];
    categoryId?: Id<"companyCategories">;
    paginationOpts: { cursor: string | null; numItems: number };
  },
) {
  if (args.search !== undefined) {
    const searched = await ctx.db
      .query("companies")
      .withSearchIndex("search_display_name", (index) => {
        const query = index.search("displayName", searchSeed(args.search!));
        if (args.profileStatus !== undefined && args.verificationStatus !== undefined) {
          return query
            .eq("profileStatus", args.profileStatus)
            .eq("verificationStatus", args.verificationStatus);
        }
        if (args.profileStatus !== undefined) {
          return query.eq("profileStatus", args.profileStatus);
        }
        if (args.verificationStatus !== undefined) {
          return query.eq("verificationStatus", args.verificationStatus);
        }
        return query;
      })
      .paginate(args.paginationOpts);
    return {
      ...searched,
      page: searched.page.filter((company) => matchesCompanyFilters(company, args)),
    };
  }

  if (args.categoryId !== undefined) {
    const links = await ctx.db
      .query("companyCategoryLinks")
      .withIndex("by_category_and_status", (index) =>
        index.eq("companyCategoryId", args.categoryId!).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const companies = (
      await Promise.all(links.page.map((row) => ctx.db.get("companies", row.companyId)))
    ).filter((company): company is Doc<"companies"> => company !== null);
    const seen = new Set<string>();
    return {
      ...links,
      page: companies.filter((company) => {
        if (seen.has(company._id)) return false;
        seen.add(company._id);
        return matchesCompanyFilters(company, args);
      }),
    };
  }

  if (args.profileStatus !== undefined && args.verificationStatus !== undefined) {
    return await ctx.db
      .query("companies")
      .withIndex("by_profile_status_verification_and_updated", (index) =>
        index
          .eq("profileStatus", args.profileStatus!)
          .eq("verificationStatus", args.verificationStatus!),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  if (args.profileStatus !== undefined) {
    return await ctx.db
      .query("companies")
      .withIndex("by_profile_status_and_updated", (index) =>
        index.eq("profileStatus", args.profileStatus!),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  if (args.verificationStatus !== undefined) {
    return await ctx.db
      .query("companies")
      .withIndex("by_verification_status_and_updated", (index) =>
        index.eq("verificationStatus", args.verificationStatus!),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  return await ctx.db.query("companies").order("desc").paginate(args.paginationOpts);
}

export const getAdminProviderAccess = query({
  args: {},
  returns: adminProviderAccessValidator,
  handler: async (ctx) => await getProviderManagementCapabilities(ctx),
});

export const getAdminProviderCounts = query({
  args: {},
  returns: adminProviderCountsValidator,
  handler: async (ctx) => {
    await requireProviderInventoryReader(ctx);
    return await countAdminProviders(ctx);
  },
});

export const listAdminProfessionals = query({
  args: professionalListArgs,
  returns: paginationResultValidator(adminProfessionalInventoryRowValidator),
  handler: async (ctx, args) => {
    await requireProviderInventoryReader(ctx);
    assertAdminProviderPageSize(args.paginationOpts);
    const search = normalizeAdminSearch(args.search);
    let professionId: Id<"professions"> | undefined;
    if (args.professionSlug !== undefined) {
      const profession = await ctx.db
        .query("professions")
        .withIndex("by_slug", (index) => index.eq("slug", args.professionSlug!.trim()))
        .unique();
      if (profession === null || profession.status !== "active") {
        return { page: [], isDone: true, continueCursor: args.paginationOpts.cursor ?? "" };
      }
      professionId = profession._id;
    }
    const result = await paginateProfessionals(ctx, {
      ...(search === undefined ? {} : { search }),
      ...(args.profileStatus === undefined ? {} : { profileStatus: args.profileStatus }),
      ...(args.verificationStatus === undefined
        ? {}
        : { verificationStatus: args.verificationStatus }),
      ...(professionId === undefined ? {} : { professionId }),
      paginationOpts: args.paginationOpts,
    });
    return {
      ...result,
      page: await Promise.all(
        result.page.map((professional) =>
          presentAdminProfessionalInventoryRow(ctx, professional),
        ),
      ),
    };
  },
});

export const getAdminProfessionalBySlug = query({
  args: { slug: v.string() },
  returns: v.union(adminProfessionalDetailValidator, v.null()),
  handler: async (ctx, args) => {
    await requireProviderInventoryReader(ctx);
    const slug = args.slug.trim();
    if (slug.length === 0) return null;
    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (professional === null) return null;
    return await presentAdminProfessionalDetail(ctx, professional);
  },
});

export const listAdminCompanies = query({
  args: companyListArgs,
  returns: paginationResultValidator(adminCompanyInventoryRowValidator),
  handler: async (ctx, args) => {
    await requireProviderInventoryReader(ctx);
    assertAdminProviderPageSize(args.paginationOpts);
    const search = normalizeAdminSearch(args.search);
    let categoryId: Id<"companyCategories"> | undefined;
    if (args.categorySlug !== undefined) {
      const category = await ctx.db
        .query("companyCategories")
        .withIndex("by_slug", (index) => index.eq("slug", args.categorySlug!.trim()))
        .unique();
      if (category === null || category.status !== "active") {
        return { page: [], isDone: true, continueCursor: args.paginationOpts.cursor ?? "" };
      }
      categoryId = category._id;
    }
    const result = await paginateCompanies(ctx, {
      ...(search === undefined ? {} : { search }),
      ...(args.profileStatus === undefined ? {} : { profileStatus: args.profileStatus }),
      ...(args.verificationStatus === undefined
        ? {}
        : { verificationStatus: args.verificationStatus }),
      ...(categoryId === undefined ? {} : { categoryId }),
      paginationOpts: args.paginationOpts,
    });
    return {
      ...result,
      page: await Promise.all(
        result.page.map((company) => presentAdminCompanyInventoryRow(ctx, company)),
      ),
    };
  },
});

export const getAdminCompanyBySlug = query({
  args: { slug: v.string() },
  returns: v.union(adminCompanyDetailValidator, v.null()),
  handler: async (ctx, args) => {
    await requireProviderInventoryReader(ctx);
    const slug = args.slug.trim();
    if (slug.length === 0) return null;
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (company === null) return null;
    return await presentAdminCompanyDetail(ctx, company);
  },
});
