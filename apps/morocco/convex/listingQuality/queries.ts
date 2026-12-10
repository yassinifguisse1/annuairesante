import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { ConvexError, v } from "convex/values";

import {
  DEFAULT_STALE_DAYS,
  STALE_DAY_OPTIONS,
  listingQualityIssueTypes,
  staleCutoff,
  type ListingQualityKind,
  type ListingQualityView,
} from "../../domain/listing-quality.ts";
import type { Id } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { hasPermission } from "../authorization/helpers";
import { listingProfileStatusValidator } from "../providers/validators";
import { requireActiveCountryUser } from "../users/helpers";
import { listingQualityIssueTypeValidator, listingQualityKindValidator } from "./validators";

/** Counts stop at this many rows and are reported as capped. */
export const QUALITY_COUNT_LIMIT = 100;

const rowValidator = v.object({
  id: v.string(),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: listingProfileStatusValidator,
  updatedAt: v.number(),
});

export const listingQualityCountsValidator = v.array(v.object({
  view: v.union(listingQualityIssueTypeValidator, v.literal("stale")),
  count: v.number(),
  capped: v.boolean(),
}));

export async function getListingQualityAccessFor(ctx: QueryCtx, countryUserId: Id<"countryUsers">) {
  const [professional, company] = await Promise.all([
    hasPermission(ctx, countryUserId, "professionals.manage"),
    hasPermission(ctx, countryUserId, "companies.manage"),
  ]);
  return { professional, company };
}

async function requireQualityAccess(ctx: QueryCtx, kind?: ListingQualityKind) {
  const countryUser = await requireActiveCountryUser(ctx);
  const access = await getListingQualityAccessFor(ctx, countryUser._id);
  const allowed = kind === undefined ? access.professional || access.company : access[kind];
  if (!allowed) throw new ConvexError({ code: "FORBIDDEN", message: "You cannot review listing data quality." });
  return access;
}

function staleQuery(ctx: QueryCtx, kind: ListingQualityKind, cutoff: number) {
  return kind === "professional"
    ? ctx.db.query("professionals").withIndex("by_profile_status_and_updated", (q) => q.eq("profileStatus", "published").lt("updatedAt", cutoff))
    : ctx.db.query("companies").withIndex("by_profile_status_and_updated", (q) => q.eq("profileStatus", "published").lt("updatedAt", cutoff));
}

/** Capped counts per problem for the kinds the administrator manages; reads at most 101 rows per index range. */
export async function countListingQuality(ctx: QueryCtx, access: { professional: boolean; company: boolean }) {
  const kinds = (["professional", "company"] as const).filter((kind) => access[kind]);
  const cutoff = staleCutoff(Date.now(), DEFAULT_STALE_DAYS);
  const views: ListingQualityView[] = [...listingQualityIssueTypes, "stale"];
  return await Promise.all(views.map(async (view) => {
    let total = 0;
    for (const kind of kinds) {
      const rows = view === "stale"
        ? await staleQuery(ctx, kind, cutoff).take(QUALITY_COUNT_LIMIT + 1 - total)
        : await ctx.db.query("listingQualityIssues")
          .withIndex("by_issue_kind_and_updated", (q) => q.eq("issue", view).eq("listingKind", kind))
          .take(QUALITY_COUNT_LIMIT + 1 - total);
      total += rows.length;
      if (total > QUALITY_COUNT_LIMIT) break;
    }
    return { view, count: Math.min(total, QUALITY_COUNT_LIMIT), capped: total > QUALITY_COUNT_LIMIT };
  }));
}

export const getListingQualityOverview = query({
  args: {},
  returns: v.object({
    access: v.object({ professional: v.boolean(), company: v.boolean() }),
    counts: listingQualityCountsValidator,
  }),
  handler: async (ctx) => {
    const access = await requireQualityAccess(ctx);
    return { access, counts: await countListingQuality(ctx, access) };
  },
});

/** Listings with one open problem, least recently updated first. */
export const listListingQualityIssues = query({
  args: {
    issue: listingQualityIssueTypeValidator,
    kind: listingQualityKindValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(rowValidator),
  handler: async (ctx, args) => {
    await requireQualityAccess(ctx, args.kind);
    const page = await ctx.db.query("listingQualityIssues")
      .withIndex("by_issue_kind_and_updated", (q) => q.eq("issue", args.issue).eq("listingKind", args.kind))
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: page.page.map((row) => ({
        id: (row.professionalId ?? row.companyId ?? row._id) as string,
        slug: row.slug,
        displayName: row.displayName,
        profileStatus: row.profileStatus,
        updatedAt: row.listingUpdatedAt,
      })),
    };
  },
});

/** Published listings not updated in the chosen number of days, oldest first. */
export const listStaleListings = query({
  args: {
    kind: listingQualityKindValidator,
    days: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(rowValidator),
  handler: async (ctx, args) => {
    await requireQualityAccess(ctx, args.kind);
    if (!(STALE_DAY_OPTIONS as readonly number[]).includes(args.days)) {
      throw new ConvexError({ code: "INVALID_STALE_DAYS", message: "Choose a supported number of days." });
    }
    const page = await staleQuery(ctx, args.kind, staleCutoff(Date.now(), args.days)).paginate(args.paginationOpts);
    return {
      ...page,
      page: page.page.map((listing) => ({
        id: listing._id as string,
        slug: listing.slug,
        displayName: listing.displayName,
        profileStatus: listing.profileStatus,
        updatedAt: listing.updatedAt,
      })),
    };
  },
});
