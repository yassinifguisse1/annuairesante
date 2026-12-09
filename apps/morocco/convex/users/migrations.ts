import { ConvexError, v } from "convex/values";

import { env, internalMutation } from "../_generated/server";
import { buildConvexAuthSubject } from "./helpers";

const MIGRATION_BATCH_SIZE = 100;

export const backfillConvexAuthSubjects = internalMutation({
  args: {},
  returns: v.object({
    migrated: v.number(),
    skipped: v.number(),
    hasMore: v.boolean(),
  }),
  handler: async (ctx) => {
    const legacyUsers = await ctx.db
      .query("countryUsers")
      .withIndex("by_auth_subject", (query) =>
        query.eq("authSubject", undefined),
      )
      .take(MIGRATION_BATCH_SIZE + 1);
    const batch = legacyUsers.slice(0, MIGRATION_BATCH_SIZE);
    let migrated = 0;
    let skipped = 0;

    for (const countryUser of batch) {
      if (countryUser.authUserId === undefined) {
        skipped += 1;
        continue;
      }

      const authSubject = buildConvexAuthSubject(
        env.CONVEX_SITE_URL,
        countryUser.authUserId,
      );
      const collision = await ctx.db
        .query("countryUsers")
        .withIndex("by_auth_subject", (query) =>
          query.eq("authSubject", authSubject),
        )
        .unique();

      if (collision !== null && collision._id !== countryUser._id) {
        throw new ConvexError({
          code: "AUTH_SUBJECT_COLLISION",
          message: "Two Morocco users cannot share one authenticated subject.",
        });
      }

      await ctx.db.patch("countryUsers", countryUser._id, {
        authSubject,
        updatedAt: Date.now(),
      });
      migrated += 1;
    }

    return {
      migrated,
      skipped,
      hasMore: legacyUsers.length > MIGRATION_BATCH_SIZE,
    };
  },
});
