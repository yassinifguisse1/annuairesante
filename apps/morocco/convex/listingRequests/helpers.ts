import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { EMAIL_PATTERN } from "../providers/contactValidation";
import type { ListingRequestStatus } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

export const MAXIMUM_REQUESTER_NAME_LENGTH = 160;
export const MAXIMUM_REQUESTER_EMAIL_LENGTH = 254;
export const MINIMUM_REQUEST_MESSAGE_LENGTH = 10;
export const MAXIMUM_REQUEST_MESSAGE_LENGTH = 4_000;
export const MAXIMUM_INTERNAL_NOTE_LENGTH = 2_000;
export const MAXIMUM_RESOLUTION_REASON_LENGTH = 1_000;
export const REQUEST_SUBMISSION_TOKEN_MIN_LENGTH = 8;
export const REQUEST_SUBMISSION_TOKEN_MAX_LENGTH = 128;
export const MAXIMUM_REQUEST_EVENTS = 100;

// Fixed-window abuse limits for anonymous submissions. Convex functions see no
// client IP address, so limits are keyed by listing, by a digest of the
// requester email, by the browser submission token, and globally.
export const REQUEST_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
export const REQUEST_LIMIT_PER_EMAIL = 3;
export const REQUEST_LIMIT_PER_TARGET = 10;
export const REQUEST_LIMIT_GLOBAL = 200;
export const REQUEST_UPLOADS_PER_TOKEN = 3;
export const REQUEST_UPLOADS_GLOBAL = 100;

/** The honeypot field name, kept in sync with the public request form. */
export const LISTING_REQUEST_HONEYPOT_FIELD_NAME = "hp_chk" as const;

export function listingRequestError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function stripControlCharacters(value: string) {
  return value.replaceAll(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "");
}

export function normalizeRequesterName(value: string): string {
  const name = stripControlCharacters(value).trim().replaceAll(/\s+/g, " ");
  if (name.length === 0 || name.length > MAXIMUM_REQUESTER_NAME_LENGTH) {
    listingRequestError(
      "INVALID_REQUESTER_NAME",
      `A name between 1 and ${MAXIMUM_REQUESTER_NAME_LENGTH} characters is required.`,
    );
  }
  return name;
}

export function normalizeRequesterEmail(value: string): { display: string; normalized: string } {
  const display = value.trim();
  if (
    display.length === 0 ||
    display.length > MAXIMUM_REQUESTER_EMAIL_LENGTH ||
    /\s/.test(display) ||
    !EMAIL_PATTERN.test(display)
  ) {
    listingRequestError("INVALID_REQUESTER_EMAIL", "A valid email address is required.");
  }
  return { display, normalized: display.toLowerCase() };
}

export function normalizeRequestMessage(value: string): string {
  const message = stripControlCharacters(value).trim();
  if (message.length < MINIMUM_REQUEST_MESSAGE_LENGTH || message.length > MAXIMUM_REQUEST_MESSAGE_LENGTH) {
    listingRequestError(
      "INVALID_REQUEST_MESSAGE",
      `A message between ${MINIMUM_REQUEST_MESSAGE_LENGTH} and ${MAXIMUM_REQUEST_MESSAGE_LENGTH} characters is required.`,
    );
  }
  return message;
}

export function normalizeRequestSubmissionToken(value: string): string {
  const token = value.trim();
  if (
    token.length < REQUEST_SUBMISSION_TOKEN_MIN_LENGTH ||
    token.length > REQUEST_SUBMISSION_TOKEN_MAX_LENGTH ||
    !/^[A-Za-z0-9_-]+$/.test(token)
  ) {
    listingRequestError("INVALID_REQUEST_SUBMISSION_TOKEN", "A valid submission token is required.");
  }
  return token;
}

export function assertRequestHoneypotEmpty(value: string | undefined) {
  if (value !== undefined && value.trim().length > 0) {
    listingRequestError("LISTING_REQUEST_REJECTED", "This request could not be processed.");
  }
}

function sanitizeAdminText(value: string, code: string, maximum: number): string {
  const text = stripControlCharacters(value).trim();
  if (text.length === 0 || text.length > maximum) {
    listingRequestError(code, `The text must contain between 1 and ${maximum} characters.`);
  }
  return text;
}

export function sanitizeInternalNote(value: string) {
  return sanitizeAdminText(value, "INVALID_REQUEST_NOTE", MAXIMUM_INTERNAL_NOTE_LENGTH);
}

export function sanitizeResolutionReason(value: string) {
  return sanitizeAdminText(value, "RESOLUTION_REASON_REQUIRED", MAXIMUM_RESOLUTION_REASON_LENGTH);
}

const allowedTransitions: Record<ListingRequestStatus, readonly ListingRequestStatus[]> = {
  new: ["in_progress", "resolved", "rejected"],
  in_progress: ["new", "resolved", "rejected"],
  resolved: ["in_progress"],
  rejected: ["in_progress"],
};

/** Whether an administrator may move a request between two statuses. */
export function canTransitionListingRequest(from: ListingRequestStatus, to: ListingRequestStatus) {
  return allowedTransitions[from].includes(to);
}

/** Closing statuses record a decision and always need a reason. */
export function isClosedListingRequestStatus(status: ListingRequestStatus) {
  return status === "resolved" || status === "rejected";
}

export async function requireListingRequestReviewer(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "privacy.requests.manage");
}

export async function requireListingRequest(ctx: DatabaseCtx, requestId: Id<"listingRequests">) {
  const request = await ctx.db.get("listingRequests", requestId);
  if (request === null) {
    listingRequestError("LISTING_REQUEST_NOT_FOUND", "Request not found.");
  }
  return request;
}

/**
 * Fixed-window rate limiter. Safe under concurrency because a conflicting
 * increment makes Convex retry the whole mutation.
 */
export async function enforcePublicRequestRateLimit(
  ctx: MutationCtx,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
) {
  const row = await ctx.db
    .query("publicRequestRateLimits")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null) {
    await ctx.db.insert("publicRequestRateLimits", { key, windowStart: now, count: 1 });
    return;
  }
  if (now - row.windowStart >= windowMs) {
    await ctx.db.patch("publicRequestRateLimits", row._id, { windowStart: now, count: 1 });
    return;
  }
  if (row.count >= limit) {
    listingRequestError("LISTING_REQUEST_RATE_LIMITED", "Too many requests right now. Please try again later.");
  }
  await ctx.db.patch("publicRequestRateLimits", row._id, { count: row.count + 1 });
}

export async function digestRateLimitValue(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function getListingRequestTarget(ctx: DatabaseCtx, request: Doc<"listingRequests">) {
  const listing = request.targetKind === "professional"
    ? await ctx.db.get("professionals", request.professionalId)
    : await ctx.db.get("companies", request.companyId);
  return listing === null
    ? null
    : {
        kind: request.targetKind,
        id: listing._id,
        slug: listing.slug,
        displayName: listing.displayName,
        profileStatus: listing.profileStatus,
      };
}
