import { getConvexErrorCode } from "@/lib/provider-errors";

const LEAD_ERROR_KEYS = {
  LEAD_CONTACT_CHANNEL_REQUIRED: "errors.contactRequired",
  INVALID_LEAD_EMAIL: "errors.invalidEmail",
  INVALID_LEAD_PHONE: "errors.invalidPhone",
  INVALID_LEAD_CONTACT_NAME: "errors.invalidName",
  INVALID_LEAD_MESSAGE: "errors.invalidMessage",
  LEAD_RATE_LIMITED: "errors.rateLimited",
  LEAD_TARGET_UNAVAILABLE: "errors.unavailable",
  LEAD_TARGET_UNMANAGED: "errors.unmanaged",
  ACCOUNT_SUSPENDED: "errors.accountSuspended",
} as const;

export type LeadErrorKey =
  | (typeof LEAD_ERROR_KEYS)[keyof typeof LEAD_ERROR_KEYS]
  | "errors.generic";

export function leadErrorMessageKey(error: unknown): LeadErrorKey {
  const code = getConvexErrorCode(error);
  if (code && code in LEAD_ERROR_KEYS) {
    return LEAD_ERROR_KEYS[code as keyof typeof LEAD_ERROR_KEYS];
  }
  return "errors.generic";
}
