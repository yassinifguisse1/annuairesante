import { getConvexErrorCode } from "@/lib/provider-errors";

const CLAIM_ERROR_KEYS = {
  CLAIM_TARGET_NOT_FOUND: "errors.notFound",
  CLAIM_TARGET_MANAGED: "errors.managed",
  CLAIM_TARGET_LIMIT: "errors.limit",
  CLAIM_ACCOUNT_LIMIT: "errors.accountLimit",
  CLAIM_RATE_LIMITED: "errors.rateLimited",
  PROFESSIONAL_SELF_ATTESTATION_REQUIRED: "errors.attestation",
  INVALID_CLAIM_TEXT: "errors.text",
  INVALID_CLAIM_EMAIL: "errors.email",
  INVALID_CLAIM_PHONE: "errors.phone",
  CLAIM_ACTION_FORBIDDEN: "errors.forbidden",
  INVALID_CLAIM_STATUS_TRANSITION: "errors.status",
  CLAIM_TARGET_UNAVAILABLE: "errors.unavailable",
  CLAIMANT_INACTIVE: "errors.inactive",
  ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP: "errors.adminAccount",
} as const;

export type ClaimErrorKey =
  (typeof CLAIM_ERROR_KEYS)[keyof typeof CLAIM_ERROR_KEYS] | "errors.generic";

export function claimErrorMessageKey(error: unknown): ClaimErrorKey {
  const code = getConvexErrorCode(error);
  if (code && code in CLAIM_ERROR_KEYS) {
    return CLAIM_ERROR_KEYS[code as keyof typeof CLAIM_ERROR_KEYS];
  }
  return "errors.generic";
}
