import { getConvexErrorCode } from "@/lib/provider-errors";

const LEAD_ERROR_KEYS = {
  LEAD_CONTACT_CHANNEL_REQUIRED: "errors.contactRequired",
  INVALID_LEAD_EMAIL: "errors.invalidEmail",
  INVALID_LEAD_PHONE: "errors.invalidPhone",
  INVALID_LEAD_CONTACT_NAME: "errors.invalidName",
  INVALID_LEAD_MESSAGE: "errors.invalidMessage",
  LEAD_RATE_LIMITED: "errors.rateLimited",
  LEAD_TARGET_UNAVAILABLE: "errors.unavailable",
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

/** A CRM status update rejected because the Lead changed underneath the caller. */
export function isLeadStaleError(error: unknown): boolean {
  return getConvexErrorCode(error) === "LEAD_STALE";
}

/** A Note or Follow-up write rejected because its independent version changed. */
export function isCrmStaleError(error: unknown): boolean {
  return getConvexErrorCode(error) === "CRM_STALE";
}

/** A Company Lead assignment changed after the manager loaded the control. */
export function isAssignmentStaleError(error: unknown): boolean {
  return getConvexErrorCode(error) === "ASSIGNMENT_STALE";
}
