import { ConvexError, v } from "convex/values";

import { internal } from "../_generated/api";
import {
  env,
  internalAction,
  internalMutation,
  internalQuery,
} from "../_generated/server";
import {
  companiesCurrent,
  companyClaimsCurrent,
  companyCreation,
  companyVerificationCurrent,
  leadCreation,
  leadsCurrent,
  professionalClaimsCurrent,
  professionalCreation,
  professionalsCurrent,
  professionalVerificationCurrent,
} from "./aggregates";
import { readOverviewAggregates } from "./queries";
import { adminAnalyticsOverviewValidator } from "./validators";

const backfillKindValidator = v.union(
  v.literal("professionals"),
  v.literal("companies"),
  v.literal("leads"),
  v.literal("professional_claims"),
  v.literal("company_claims"),
  v.literal("professional_verification"),
  v.literal("company_verification"),
);

const pageResultValidator = v.object({
  processed: v.number(),
  nextCursor: v.union(v.string(), v.null()),
  isDone: v.boolean(),
});

type BackfillKind =
  | "professionals"
  | "companies"
  | "leads"
  | "professional_claims"
  | "company_claims"
  | "professional_verification"
  | "company_verification";

type PageResult = {
  processed: number;
  nextCursor: string | null;
  isDone: boolean;
};

const PAGE_SIZE = 25;
const MAX_PAGES_PER_RUN = 20;

function requireDevelopmentMigrationEnabled() {
  const flag = env.QA_DEV_MUTATIONS_ENABLED ?? process.env.QA_DEV_MUTATIONS_ENABLED;
  if (flag !== "true") {
    throw new ConvexError({
      code: "ADMIN_ANALYTICS_BACKFILL_DISABLED",
      message:
        "Development-only analytics backfill is disabled. Set QA_DEV_MUTATIONS_ENABLED=true on the Morocco development deployment.",
    });
  }
}

export const verifyDevelopmentOverview = internalQuery({
  args: {},
  returns: adminAnalyticsOverviewValidator,
  handler: async (ctx) => {
    requireDevelopmentMigrationEnabled();
    return await readOverviewAggregates(ctx);
  },
});

export const backfillPage = internalMutation({
  args: {
    kind: backfillKindValidator,
    cursor: v.union(v.string(), v.null()),
  },
  returns: pageResultValidator,
  handler: async (ctx, args): Promise<PageResult> => {
    requireDevelopmentMigrationEnabled();
    const paginationOpts = { cursor: args.cursor, numItems: PAGE_SIZE };

    if (args.kind === "professionals") {
      const page = await ctx.db.query("professionals").paginate(paginationOpts);
      for (const professional of page.page) {
        await professionalsCurrent.insertIfDoesNotExist(ctx, professional);
        await professionalCreation.insertIfDoesNotExist(ctx, professional);
      }
      return {
        processed: page.page.length,
        nextCursor: page.isDone ? null : page.continueCursor,
        isDone: page.isDone,
      };
    }

    if (args.kind === "companies") {
      const page = await ctx.db.query("companies").paginate(paginationOpts);
      for (const company of page.page) {
        await companiesCurrent.insertIfDoesNotExist(ctx, company);
        await companyCreation.insertIfDoesNotExist(ctx, company);
      }
      return {
        processed: page.page.length,
        nextCursor: page.isDone ? null : page.continueCursor,
        isDone: page.isDone,
      };
    }

    if (args.kind === "leads") {
      const page = await ctx.db.query("leads").paginate(paginationOpts);
      for (const lead of page.page) {
        await leadsCurrent.insertIfDoesNotExist(ctx, lead);
        await leadCreation.insertIfDoesNotExist(ctx, lead);
      }
      return {
        processed: page.page.length,
        nextCursor: page.isDone ? null : page.continueCursor,
        isDone: page.isDone,
      };
    }

    if (args.kind === "professional_claims") {
      const page = await ctx.db
        .query("professionalClaims")
        .paginate(paginationOpts);
      for (const claim of page.page) {
        await professionalClaimsCurrent.insertIfDoesNotExist(ctx, claim);
      }
      return {
        processed: page.page.length,
        nextCursor: page.isDone ? null : page.continueCursor,
        isDone: page.isDone,
      };
    }

    if (args.kind === "company_claims") {
      const page = await ctx.db.query("companyClaims").paginate(paginationOpts);
      for (const claim of page.page) {
        await companyClaimsCurrent.insertIfDoesNotExist(ctx, claim);
      }
      return {
        processed: page.page.length,
        nextCursor: page.isDone ? null : page.continueCursor,
        isDone: page.isDone,
      };
    }

    if (args.kind === "professional_verification") {
      const page = await ctx.db
        .query("professionalVerificationRequests")
        .paginate(paginationOpts);
      for (const request of page.page) {
        await professionalVerificationCurrent.insertIfDoesNotExist(ctx, request);
      }
      return {
        processed: page.page.length,
        nextCursor: page.isDone ? null : page.continueCursor,
        isDone: page.isDone,
      };
    }

    const page = await ctx.db
      .query("companyVerificationRequests")
      .paginate(paginationOpts);
    for (const request of page.page) {
      await companyVerificationCurrent.insertIfDoesNotExist(ctx, request);
    }
    return {
      processed: page.page.length,
      nextCursor: page.isDone ? null : page.continueCursor,
      isDone: page.isDone,
    };
  },
});

export const run = internalAction({
  args: {
    kind: backfillKindValidator,
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.object({
    kind: backfillKindValidator,
    processed: v.number(),
    nextCursor: v.union(v.string(), v.null()),
    isDone: v.boolean(),
    rerunSafe: v.literal(true),
  }),
  handler: async (ctx, args) => {
    requireDevelopmentMigrationEnabled();
    let cursor = args.cursor ?? null;
    let processed = 0;
    let isDone = false;

    for (let pageNumber = 0; pageNumber < MAX_PAGES_PER_RUN; pageNumber += 1) {
      const page: PageResult = await ctx.runMutation(
        internal.adminAnalytics.backfill.backfillPage,
        { kind: args.kind, cursor },
      );
      processed += page.processed;
      cursor = page.nextCursor;
      isDone = page.isDone;
      if (isDone) break;
    }

    return {
      kind: args.kind as BackfillKind,
      processed,
      nextCursor: cursor,
      isDone,
      rerunSafe: true as const,
    };
  },
});
