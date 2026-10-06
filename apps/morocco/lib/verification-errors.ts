import { getConvexErrorCode } from "@/lib/provider-errors";

const VERIFICATION_ERROR_KEYS = {
  VERIFICATION_TARGET_NOT_FOUND: "errors.notFound",
  VERIFICATION_TARGET_UNAVAILABLE: "errors.unavailable",
  VERIFICATION_ACTION_FORBIDDEN: "errors.forbidden",
  FORBIDDEN: "errors.forbidden",
  INVALID_VERIFICATION_STATUS_TRANSITION: "errors.status",
  INVALID_VERIFICATION_TEXT: "errors.text",
  INVALID_EVIDENCE_FILE: "errors.file",
  VERIFICATION_EVIDENCE_REQUIRED: "errors.evidenceRequired",
  VERIFICATION_EVIDENCE_LIMIT: "errors.evidenceLimit",
  VERIFICATION_REQUEST_LIMIT: "errors.limit",
  VERIFICATION_LEVEL_UNAVAILABLE: "errors.level",
  VERIFICATION_SUBMITTER_INACTIVE: "errors.inactive",
  PROFESSIONAL_OWNER_REQUIRED: "errors.owner",
  COMPANY_OWNER_REQUIRED: "errors.owner",
  PROFESSIONAL_MEMBER_REQUIRED: "errors.forbidden",
  COMPANY_MEMBER_REQUIRED: "errors.forbidden",
} as const;

export type VerificationErrorKey =
  | (typeof VERIFICATION_ERROR_KEYS)[keyof typeof VERIFICATION_ERROR_KEYS]
  | "errors.generic";

export function verificationErrorMessageKey(
  error: unknown,
): VerificationErrorKey {
  const code = getConvexErrorCode(error);
  if (code && code in VERIFICATION_ERROR_KEYS) {
    return VERIFICATION_ERROR_KEYS[code as keyof typeof VERIFICATION_ERROR_KEYS];
  }
  return "errors.generic";
}
