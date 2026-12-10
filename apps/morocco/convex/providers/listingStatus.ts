import { ConvexError } from "convex/values";

import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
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

export async function recordProfessionalStatusEvent(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  event: StatusEvent,
) {
  await ctx.db.insert("professionalStatusEvents", { professionalId, ...eventFields(event) });
}

export async function recordCompanyStatusEvent(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  event: StatusEvent,
) {
  await ctx.db.insert("companyStatusEvents", { companyId, ...eventFields(event) });
}
