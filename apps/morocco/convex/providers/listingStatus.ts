import { ConvexError } from "convex/values";

import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { LeadProviderRef } from "../leads/validators";
import { scheduleListingOwnersNotification } from "../notifications/delivery";
import type { ListingProfileStatus, ListingStatusAction, ListingStatusActorKind } from "./validators";

export const MAXIMUM_STATUS_REASON_LENGTH = 1_000;

/** Trims a status-change reason. Required reasons must be non-empty. */
export function sanitizeStatusReason(value: string | undefined, required: boolean): string | undefined {
  const reason = value?.trim() ?? "";
  if (reason.length === 0) {
    if (!required) return undefined;
    throw new ConvexError({
      code: "STATUS_REASON_REQUIRED",
      message: "A reason is required for this listing status change.",
    });
  }
  if (reason.length > MAXIMUM_STATUS_REASON_LENGTH) {
    throw new ConvexError({
      code: "INVALID_STATUS_REASON",
      message: `The reason must contain at most ${MAXIMUM_STATUS_REASON_LENGTH} characters.`,
    });
  }
  return reason;
}

type StatusEvent = {
  action: ListingStatusAction;
  previousStatus: ListingProfileStatus;
  newStatus: ListingProfileStatus;
  reason: string | undefined;
  actorCountryUserId: Id<"countryUsers">;
  /** Defaults to an administrator action. */
  actorKind?: ListingStatusActorKind;
  createdAt: number;
};

function eventFields(event: StatusEvent) {
  const { reason, actorKind, ...rest } = event;
  return {
    ...rest,
    actorKind: actorKind ?? "administrator",
    ...(reason === undefined ? {} : { reason }),
  };
}

const NOTIFIED_ADMIN_ACTIONS = ["changes_requested", "suspended", "archived", "unpublished"] as const;
type NotifiedAction = (typeof NOTIFIED_ADMIN_ACTIONS)[number];

function isNotifiedAction(action: ListingStatusAction): action is NotifiedAction {
  return (NOTIFIED_ADMIN_ACTIONS as readonly string[]).includes(action);
}

/**
 * Emails the listing's active owners when an administrator requests changes,
 * suspends, archives or unpublishes it, with the recorded reason (S2, S6).
 * A provider's own status change sends nothing.
 */
async function notifyOwnersOfAdminDecision(
  ctx: MutationCtx,
  provider: LeadProviderRef,
  eventId: string,
  event: StatusEvent,
) {
  const action = event.action;
  if ((event.actorKind ?? "administrator") !== "administrator" || !isNotifiedAction(action)) return;
  const reason = event.reason;
  await scheduleListingOwnersNotification(ctx, provider, (listing) => ({
    type: "listing_status", action, listing, ...(reason ? { reason } : {}),
  }), `listing-status/${eventId}`);
}

export async function recordProfessionalStatusEvent(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  event: StatusEvent,
) {
  const eventId = await ctx.db.insert("professionalStatusEvents", { professionalId, ...eventFields(event) });
  await notifyOwnersOfAdminDecision(ctx, { kind: "professional", id: professionalId }, eventId, event);
}

export async function recordCompanyStatusEvent(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  event: StatusEvent,
) {
  const eventId = await ctx.db.insert("companyStatusEvents", { companyId, ...eventFields(event) });
  await notifyOwnersOfAdminDecision(ctx, { kind: "company", id: companyId }, eventId, event);
}
