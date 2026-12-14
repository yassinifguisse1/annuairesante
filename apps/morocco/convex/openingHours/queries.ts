import { v } from "convex/values";

import { query } from "../_generated/server";
import { requireProfileImageAccess as requireListingEditAccess } from "../listingMedia/helpers";
import { profileImageTargetValidator as listingTargetValidator } from "../listingMedia/validators";
import { openingHoursInputValidator, type StoredOpeningHours } from "./validators";

const MAX_PLACES = 25;

const editablePlaceValidator = v.object({
  place: v.union(
    v.object({ kind: v.literal("professionalLocation"), id: v.id("professionalLocations") }),
    v.object({ kind: v.literal("companyBranch"), id: v.id("companyBranches") }),
  ),
  label: v.union(v.string(), v.null()),
  addressLine1: v.string(),
  isPrimary: v.boolean(),
  hours: v.union(openingHoursInputValidator, v.null()),
});

function stripStored(stored: StoredOpeningHours | undefined) {
  if (stored === undefined) return null;
  return {
    weekly: stored.weekly,
    ...(stored.noteFr === undefined ? {} : { noteFr: stored.noteFr }),
    ...(stored.noteAr === undefined ? {} : { noteAr: stored.noteAr }),
    ...(stored.noteEn === undefined ? {} : { noteEn: stored.noteEn }),
  };
}

/** Opening hours for the editor: the listing default and each active place. Null without manage access. */
export const getManagedOpeningHours = query({
  args: { target: listingTargetValidator },
  returns: v.union(
    v.object({
      listing: v.union(openingHoursInputValidator, v.null()),
      places: v.array(editablePlaceValidator),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    let listing;
    try {
      ({ listing } = await requireListingEditAccess(ctx, args.target));
    } catch {
      return null;
    }
    const places = [];
    if (args.target.kind === "professional") {
      const professionalId = args.target.professionalId;
      const rows = await ctx.db
        .query("professionalLocations")
        .withIndex("by_professional_and_status", (q) => q.eq("professionalId", professionalId).eq("status", "active"))
        .take(MAX_PLACES);
      for (const row of rows) {
        const location = await ctx.db.get("locations", row.locationId);
        places.push({
          place: { kind: "professionalLocation" as const, id: row._id },
          label: null,
          addressLine1: location?.addressLine1 ?? "",
          isPrimary: row.isPrimary,
          hours: stripStored(row.openingHours),
        });
      }
    } else {
      const companyId = args.target.companyId;
      const rows = await ctx.db
        .query("companyBranches")
        .withIndex("by_company_and_status", (q) => q.eq("companyId", companyId).eq("status", "active"))
        .take(MAX_PLACES);
      for (const row of rows) {
        const location = await ctx.db.get("locations", row.locationId);
        places.push({
          place: { kind: "companyBranch" as const, id: row._id },
          label: row.branchLabel ?? null,
          addressLine1: location?.addressLine1 ?? "",
          isPrimary: row.isPrimary,
          hours: stripStored(row.openingHours),
        });
      }
    }
    places.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    return { listing: stripStored(listing.openingHours), places };
  },
});
