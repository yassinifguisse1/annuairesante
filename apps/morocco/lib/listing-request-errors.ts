import { getConvexErrorCode } from "@/lib/provider-errors";

const ERROR_KEYS = {
  INVALID_REQUESTER_NAME: "errors.invalidName",
  INVALID_REQUESTER_EMAIL: "errors.invalidEmail",
  INVALID_REQUEST_MESSAGE: "errors.invalidMessage",
  INVALID_REQUEST_ATTACHMENT: "errors.file",
  INVALID_EVIDENCE_FILE: "errors.file",
  LISTING_REQUEST_RATE_LIMITED: "errors.rateLimited",
  LISTING_REQUEST_TARGET_UNAVAILABLE: "errors.unavailable",
  ACCOUNT_SUSPENDED: "errors.accountSuspended",
} as const;

export type ListingRequestErrorKey = (typeof ERROR_KEYS)[keyof typeof ERROR_KEYS] | "errors.generic";

/** Maps a server error code from `submitListingRequest` to a public copy key. */
export function listingRequestErrorMessageKey(error: unknown): ListingRequestErrorKey {
  const code = getConvexErrorCode(error);
  return code && code in ERROR_KEYS ? ERROR_KEYS[code as keyof typeof ERROR_KEYS] : "errors.generic";
}

/** Supporting files accepted by the public request form. Matches the server allow-list. */
export const LISTING_REQUEST_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export const LISTING_REQUEST_MAX_FILE_BYTES = 5 * 1024 * 1024;
