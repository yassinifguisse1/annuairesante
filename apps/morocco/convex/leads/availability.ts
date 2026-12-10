import { isValidSlug } from "@annuaire-sante/seo/slug";
import { v } from "convex/values";

import { query } from "../_generated/server";
import { listingAcceptsLeads } from "./recipients";
import { leadTargetTypeValidator } from "./validators";

/**
 * Whether a public profile offers the Lead form (B2, S22). Returns a single
 * boolean: true only for a published listing with at least one active owner
 * or manager whose account is active. No member, role or count is exposed,
 * and unknown or unpublished listings answer false. `submitPublicLead`
 * enforces the same rule.
 */
export const isLeadFormAvailable = query({
  args: { targetType: leadTargetTypeValidator, slug: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const slug = args.slug.trim();
    if (!isValidSlug(slug)) return false;
    if (args.targetType === "professional") {
      const professional = await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
      if (professional?.profileStatus !== "published") return false;
      return await listingAcceptsLeads(ctx, { kind: "professional", id: professional._id });
    }
    const company = await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (company?.profileStatus !== "published") return false;
    return await listingAcceptsLeads(ctx, { kind: "company", id: company._id });
  },
});
