import { ConvexError, v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import { requireProfileImageAccess as requireListingEditAccess } from "../listingMedia/helpers";
import { profileImageTargetValidator as listingTargetValidator } from "../listingMedia/validators";
import { prepareOpeningHours } from "./helpers";
import { openingHoursInputValidator, openingHoursPlaceValidator } from "./validators";

/**
 * Sets (or clears with `hours: null`) the opening hours of a listing's
 * default, one of its Professional Locations or one of its Company Branches.
 * Owners, managers and administrators with manage permission; edits go live
 * at once and do not change the Verification Status.
 */
export const setOpeningHours = mutation({
  args: {
    target: listingTargetValidator,
    place: openingHoursPlaceValidator,
    hours: v.union(openingHoursInputValidator, v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { listing } = await requireListingEditAccess(ctx, args.target);
    const now = Date.now();
    const openingHours = args.hours === null ? undefined : prepareOpeningHours(args.hours, now);
    const place = args.place;

    if (place.kind === "listing") {
      const updatedAt = Math.max(now, listing.updatedAt + 1);
      if (args.target.kind === "professional") {
        await ctx.db.patch("professionals", args.target.professionalId, { openingHours, updatedAt });
      } else {
        await ctx.db.patch("companies", args.target.companyId, { openingHours, updatedAt });
      }
      return null;
    }

    if (place.kind === "professionalLocation") {
      const row = await ctx.db.get("professionalLocations", place.id);
      if (
        args.target.kind !== "professional" ||
        row === null ||
        row.professionalId !== args.target.professionalId ||
        row.status !== "active"
      ) {
        throw new ConvexError({ code: "OPENING_HOURS_PLACE_NOT_FOUND", message: "Location not found." });
      }
      await ctx.db.patch("professionalLocations", row._id, { openingHours, updatedAt: now });
      return null;
    }

    const branch = await ctx.db.get("companyBranches", place.id);
    if (
      args.target.kind !== "company" ||
      branch === null ||
      branch.companyId !== args.target.companyId ||
      branch.status === "archived"
    ) {
      throw new ConvexError({ code: "OPENING_HOURS_PLACE_NOT_FOUND", message: "Branch not found." });
    }
    await ctx.db.patch("companyBranches", branch._id, { openingHours, updatedAt: now });
    return null;
  },
});
