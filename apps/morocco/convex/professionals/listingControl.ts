import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { query, type MutationCtx } from "../_generated/server";
import { mutation } from "../listingQuality/trackedMutation";
import { deleteDraftProfessionalCascade } from "../providers/deleteDraftListing";
import { recordProfessionalStatusEvent, sanitizeStatusReason } from "../providers/listingStatus";
import {
  listingStatusNoticeValidator,
  type ListingProfileStatus,
  type ListingStatusAction,
  type ListingStatusActorKind,
} from "../providers/validators";
import { requireActiveCountryUser } from "../users/helpers";
import {
  findActingMembership,
  professionalError,
  requireProfessional,
  requireProfessionalOwner,
  requireProfessionalPublisher,
} from "./helpers";

/**
 * Listing control for Professionals (S6, S7).
 *
 * - Administrators with `professionals.publish` can return a listing awaiting
 *   review to draft with a required reason ("request changes").
 * - The active owner (not managers, not administrators through this path) can
 *   unpublish a published listing back to draft, archive it, or delete a draft
 *   that was never published. Archive stays terminal and read-only: there is
 *   no un-archive, for providers or administrators.
 * - Members read the latest administrator status reason for their listing,
 *   without the administrator's identity.
 */

async function applyStatusChange(
  ctx: MutationCtx,
  professional: Doc<"professionals">,
  change: {
    actorCountryUserId: Doc<"countryUsers">["_id"];
    actorKind: ListingStatusActorKind;
    action: ListingStatusAction;
    newStatus: ListingProfileStatus;
    reason: string | undefined;
  },
) {
  const now = Math.max(Date.now(), professional.updatedAt + 1);
  await ctx.db.patch("professionals", professional._id, { profileStatus: change.newStatus, updatedAt: now });
  await recordProfessionalStatusEvent(ctx, professional._id, {
    action: change.action,
    previousStatus: professional.profileStatus,
    newStatus: change.newStatus,
    reason: change.reason,
    actorCountryUserId: change.actorCountryUserId,
    actorKind: change.actorKind,
    createdAt: now,
  });
}

/** Returns a Professional awaiting review to draft and tells the provider why. */
export const requestProfessionalChanges = mutation({
  args: { professionalId: v.id("professionals"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus !== "pending_review") {
      professionalError(
        "INVALID_PROFESSIONAL_STATUS_TRANSITION",
        "Changes can only be requested for a Professional awaiting review.",
      );
    }
    const reason = sanitizeStatusReason(args.reason, true);
    await applyStatusChange(ctx, professional, {
      actorCountryUserId: actor._id,
      actorKind: "administrator",
      action: "changes_requested",
      newStatus: "draft",
      reason,
    });
    return null;
  },
});

/** The owner takes a published listing off the directory; it returns to draft and can be resubmitted. */
export const unpublishMyProfessional = mutation({
  args: { professionalId: v.id("professionals"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalOwner(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus !== "published") {
      professionalError(
        "INVALID_PROFESSIONAL_STATUS_TRANSITION",
        "Only a published Professional can be unpublished.",
      );
    }
    await applyStatusChange(ctx, professional, {
      actorCountryUserId: countryUser._id,
      actorKind: "provider",
      action: "unpublished",
      newStatus: "draft",
      reason: sanitizeStatusReason(args.reason, false),
    });
    return null;
  },
});

/** The owner archives the listing for good. Archived listings are read-only. */
export const archiveMyProfessional = mutation({
  args: { professionalId: v.id("professionals"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalOwner(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "This Professional is already archived.",
      );
    }
    await applyStatusChange(ctx, professional, {
      actorCountryUserId: countryUser._id,
      actorKind: "provider",
      action: "archived",
      newStatus: "archived",
      reason: sanitizeStatusReason(args.reason, false),
    });
    return null;
  },
});

/** The owner deletes a draft created by mistake, with everything attached to it. */
export const deleteMyDraftProfessional = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalOwner(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    await deleteDraftProfessionalCascade(ctx, professional);
    return null;
  },
});

/**
 * The latest administrator status decision that still explains the current
 * status (request changes, unpublish, suspend, archive). Visible to active
 * members of the listing only; never returns the administrator's identity.
 */
export const getMyProfessionalStatusNotice = query({
  args: { professionalId: v.id("professionals") },
  returns: listingStatusNoticeValidator,
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const membership = await findActingMembership(ctx, args.professionalId, countryUser._id);
    if (membership === null || membership.status !== "active") return null;
    const professional = await ctx.db.get("professionals", args.professionalId);
    if (professional === null) return null;
    const latest = await ctx.db
      .query("professionalStatusEvents")
      .withIndex("by_professional", (index) => index.eq("professionalId", professional._id))
      .order("desc")
      .first();
    if (
      latest === null ||
      latest.actorKind === "provider" ||
      latest.action === "published" ||
      latest.newStatus !== professional.profileStatus
    ) {
      return null;
    }
    return {
      action: latest.action,
      ...(latest.reason === undefined ? {} : { reason: latest.reason }),
      createdAt: latest.createdAt,
    };
  },
});
