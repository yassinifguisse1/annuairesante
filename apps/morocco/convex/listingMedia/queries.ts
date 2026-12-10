import { v } from "convex/values";

import { hasOpeningDays } from "../../lib/opening-hours.ts";
import { query } from "../_generated/server";
import { presentProfileImage, requireProfileImageAccess } from "./helpers";
import { profileImageTargetValidator, publicProfileImageValidator } from "./validators";

/** The listing's photo or logo for its editor and workspace header; null when the caller cannot manage it. */
export const getManagedProfileImage = query({
  args: { target: profileImageTargetValidator },
  returns: v.union(
    v.object({ displayName: v.string(), slug: v.string(), image: v.union(publicProfileImageValidator, v.null()) }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    try {
      const { listing } = await requireProfileImageAccess(ctx, args.target);
      return { displayName: listing.displayName, slug: listing.slug, image: await presentProfileImage(ctx, listing.profileImage) };
    } catch {
      return null;
    }
  },
});

/** Recommended (not required) checklist items: a profile image and opening hours. */
export const getListingPresentationStatus = query({
  args: { target: profileImageTargetValidator },
  returns: v.union(v.object({ hasProfileImage: v.boolean(), hasOpeningHours: v.boolean() }), v.null()),
  handler: async (ctx, args) => {
    try {
      const { listing } = await requireProfileImageAccess(ctx, args.target);
      let hasOpeningHours = hasOpeningDays(listing.openingHours);
      if (!hasOpeningHours && args.target.kind === "professional") {
        const professionalId = args.target.professionalId;
        const rows = await ctx.db.query("professionalLocations")
          .withIndex("by_professional_and_status", (q) => q.eq("professionalId", professionalId).eq("status", "active"))
          .take(25);
        hasOpeningHours = rows.some((row) => hasOpeningDays(row.openingHours));
      } else if (!hasOpeningHours && args.target.kind === "company") {
        const companyId = args.target.companyId;
        const rows = await ctx.db.query("companyBranches")
          .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "active"))
          .take(25);
        hasOpeningHours = rows.some((row) => hasOpeningDays(row.openingHours));
      }
      return { hasProfileImage: listing.profileImage !== undefined, hasOpeningHours };
    } catch {
      return null;
    }
  },
});
