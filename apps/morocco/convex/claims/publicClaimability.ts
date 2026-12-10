import { v } from "convex/values";

import { query } from "../_generated/server";
import {
  hasActiveCompanyMembership,
  hasActiveProfessionalMembership,
  normalizeClaimSlug,
} from "./helpers";

/**
 * Whether the public profile may show the "Claim this listing" call to action.
 * Returns a single boolean (see CONTEXT "Claimable Listing"): true only for a
 * published listing with zero active memberships. No membership detail, role,
 * count, or Claim state is exposed, and unpublished listings answer false.
 */
export const isPublicListingClaimable = query({
  args: {
    type: v.union(v.literal("professional"), v.literal("company")),
    slug: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const slug = normalizeClaimSlug(args.slug);
    if (slug === null) return false;
    if (args.type === "professional") {
      const professional = await ctx.db
        .query("professionals")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      if (professional?.profileStatus !== "published") return false;
      return !(await hasActiveProfessionalMembership(ctx, professional._id));
    }
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (company?.profileStatus !== "published") return false;
    return !(await hasActiveCompanyMembership(ctx, company._id));
  },
});
