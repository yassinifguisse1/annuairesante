import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { query, type MutationCtx } from "../_generated/server";
import { mutation } from "../listingQuality/trackedMutation";
import { deleteDraftCompanyCascade } from "../providers/deleteDraftListing";
import { recordCompanyStatusEvent, sanitizeStatusReason } from "../providers/listingStatus";
import {
  listingStatusNoticeValidator,
  type ListingProfileStatus,
  type ListingStatusAction,
  type ListingStatusActorKind,
} from "../providers/validators";
import { requireActiveCountryUser } from "../users/helpers";
import {
  companyError,
  findActingCompanyMembership,
  requireCompany,
  requireCompanyOwner,
  requireCompanyPublisher,
} from "./helpers";

/**
 * Listing control for Companies (S6, S7). Same rules as
 * `professionals/listingControl`: administrators request changes on a listing
 * awaiting review; only the active owner unpublishes, archives, or deletes a
 * never-published draft; archive stays terminal; members read the latest
 * administrator status reason without the administrator's identity.
 */

async function applyStatusChange(
  ctx: MutationCtx,
  company: Doc<"companies">,
  change: {
    actorCountryUserId: Doc<"countryUsers">["_id"];
    actorKind: ListingStatusActorKind;
    action: ListingStatusAction;
    newStatus: ListingProfileStatus;
    reason: string | undefined;
  },
) {
  const now = Math.max(Date.now(), company.updatedAt + 1);
  await ctx.db.patch("companies", company._id, { profileStatus: change.newStatus, updatedAt: now });
  await recordCompanyStatusEvent(ctx, company._id, {
    action: change.action,
    previousStatus: company.profileStatus,
    newStatus: change.newStatus,
    reason: change.reason,
    actorCountryUserId: change.actorCountryUserId,
    actorKind: change.actorKind,
    createdAt: now,
  });
}

/** Returns a Company awaiting review to draft and tells the provider why. */
export const requestCompanyChanges = mutation({
  args: { companyId: v.id("companies"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requireCompanyPublisher(ctx);
    const company = await requireCompany(ctx, args.companyId);
    if (company.profileStatus !== "pending_review") {
      companyError(
        "INVALID_COMPANY_STATUS_TRANSITION",
        "Changes can only be requested for a Company awaiting review.",
      );
    }
    const reason = sanitizeStatusReason(args.reason, true);
    await applyStatusChange(ctx, company, {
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
export const unpublishMyCompany = mutation({
  args: { companyId: v.id("companies"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser } = await requireCompanyOwner(ctx, args.companyId);
    const company = await requireCompany(ctx, args.companyId);
    if (company.profileStatus !== "published") {
      companyError(
        "INVALID_COMPANY_STATUS_TRANSITION",
        "Only a published Company can be unpublished.",
      );
    }
    await applyStatusChange(ctx, company, {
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
export const archiveMyCompany = mutation({
  args: { companyId: v.id("companies"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { countryUser } = await requireCompanyOwner(ctx, args.companyId);
    const company = await requireCompany(ctx, args.companyId);
    if (company.profileStatus === "archived") {
      companyError("ARCHIVED_COMPANY_IMMUTABLE", "This Company is already archived.");
    }
    await applyStatusChange(ctx, company, {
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
export const deleteMyDraftCompany = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyOwner(ctx, args.companyId);
    const company = await requireCompany(ctx, args.companyId);
    await deleteDraftCompanyCascade(ctx, company);
    return null;
  },
});

/**
 * The latest administrator status decision that still explains the current
 * status. Visible to active members of the Company only; never returns the
 * administrator's identity.
 */
export const getMyCompanyStatusNotice = query({
  args: { companyId: v.id("companies") },
  returns: listingStatusNoticeValidator,
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const membership = await findActingCompanyMembership(ctx, args.companyId, countryUser._id);
    if (membership === null || membership.status !== "active") return null;
    const company = await ctx.db.get("companies", args.companyId);
    if (company === null) return null;
    const latest = await ctx.db
      .query("companyStatusEvents")
      .withIndex("by_company", (index) => index.eq("companyId", company._id))
      .order("desc")
      .first();
    if (
      latest === null ||
      latest.actorKind === "provider" ||
      latest.action === "published" ||
      latest.newStatus !== company.profileStatus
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
