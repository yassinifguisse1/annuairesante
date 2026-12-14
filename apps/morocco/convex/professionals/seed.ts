import { v } from "convex/values";

import { internalMutation } from "../_generated/server";
import { REVIEWED_SPOKEN_LANGUAGES } from "./data/reviewed";
import { sanitizeProfessionalSlug } from "./helpers";

const countValidator = v.object({
  created: v.number(),
  updated: v.number(),
  skipped: v.number(),
});

export const seedLanguages = internalMutation({
  args: {},
  returns: countValidator,
  handler: async (ctx) => {
    const now = Date.now();
    let created = 0;
    const updated = 0;
    let skipped = 0;

    for (const record of REVIEWED_SPOKEN_LANGUAGES) {
      const slug = sanitizeProfessionalSlug(record.slug);
      const [byKey, bySlug] = await Promise.all([
        ctx.db
          .query("languages")
          .withIndex("by_key", (index) => index.eq("key", record.key))
          .unique(),
        ctx.db
          .query("languages")
          .withIndex("by_slug", (index) => index.eq("slug", slug))
          .unique(),
      ]);

      if (byKey !== null && bySlug !== null && byKey._id !== bySlug._id) {
        throw new Error(
          `Spoken language identity conflict for ${record.key}/${slug}.`,
        );
      }
      const existing = byKey ?? bySlug;
      if (existing === null) {
        await ctx.db.insert("languages", {
          key: record.key,
          slug,
          nameFr: record.nameFr,
          nameAr: record.nameAr,
          nameEn: record.nameEn,
          status: "active",
          sortOrder: record.sortOrder,
          updatedAt: now,
        });
        created += 1;
        continue;
      }

      skipped += 1;
    }

    return { created, updated, skipped };
  },
});
