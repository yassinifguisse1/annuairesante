import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
  clearOtherPrimaryLocations,
  professionalError,
  requireProfessional,
  requireProfessionalManageAccess,
} from "./helpers";

export const setMyProfessionalLocationPrimary = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionalLocationId: v.id("professionalLocations"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "Archived Professionals cannot be edited.",
      );
    }

    const assignment = await ctx.db.get(
      "professionalLocations",
      args.professionalLocationId,
    );
    if (
      assignment === null ||
      assignment.professionalId !== args.professionalId ||
      assignment.status !== "active"
    ) {
      professionalError(
        "PROFESSIONAL_LOCATION_NOT_FOUND",
        "This Professional location is no longer available.",
      );
    }

    const now = Date.now();
    await ctx.db.patch("professionalLocations", assignment._id, {
      isPrimary: true,
      updatedAt: Math.max(now, assignment.updatedAt + 1),
    });
    await clearOtherPrimaryLocations(ctx, args.professionalId, assignment._id);
    return null;
  },
});

export const setMyProfessionalSpecialtyPrimary = mutation({
  args: {
    professionalId: v.id("professionals"),
    assignmentId: v.id("professionalSpecialties"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "Archived Professionals cannot be edited.",
      );
    }

    const assignment = await ctx.db.get(
      "professionalSpecialties",
      args.assignmentId,
    );
    if (
      assignment === null ||
      assignment.professionalId !== args.professionalId ||
      assignment.status !== "active"
    ) {
      professionalError(
        "PROFESSIONAL_SPECIALTY_NOT_FOUND",
        "This Professional specialty is no longer available.",
      );
    }

    const now = Date.now();
    await ctx.db.patch("professionalSpecialties", assignment._id, {
      isPrimary: true,
      updatedAt: Math.max(now, assignment.updatedAt + 1),
    });

    const others = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", args.professionalId).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_SPECIALTIES + 1);
    for (const row of others) {
      if (row._id !== assignment._id && row.isPrimary) {
        await ctx.db.patch("professionalSpecialties", row._id, {
          isPrimary: false,
          updatedAt: Math.max(now, row.updatedAt + 1),
        });
      }
    }

    return null;
  },
});
