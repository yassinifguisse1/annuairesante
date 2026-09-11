type ConvexErrorLike = {
  data?: { code?: string; message?: string; suggestion?: string };
  message?: string;
};

export function getConvexErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const data = (error as ConvexErrorLike).data;
  return typeof data?.code === "string" ? data.code : null;
}

export function getConvexErrorSuggestion(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const suggestion = (error as ConvexErrorLike).data?.suggestion;
  return typeof suggestion === "string" ? suggestion : null;
}

const PROVIDER_ERROR_MESSAGE_KEYS = {
  DUPLICATE_PROFESSIONAL_SLUG: "errors.duplicateSlug",
  DUPLICATE_COMPANY_SLUG: "errors.duplicateSlug",
  DUPLICATE_COMPANY_CATEGORY: "errors.duplicateCategory",
  DUPLICATE_PROFESSIONAL_PROFESSION: "errors.duplicateProfession",
  DUPLICATE_PROFESSIONAL_SERVICE: "errors.duplicateService",
  DUPLICATE_COMPANY_SERVICE: "errors.duplicateService",
  DUPLICATE_SERVICE_AREA: "errors.duplicateServiceArea",
  DUPLICATE_COMPANY_SERVICE_AREA: "errors.duplicateServiceArea",
  INCOMPATIBLE_SPECIALTY: "errors.incompatibleSpecialty",
  INVALID_PROVIDER_SLUG: "errors.invalidSlug",
  INVALID_DISPLAY_NAME: "errors.invalidName",
  INVALID_COMPANY_DISPLAY_NAME: "errors.invalidName",
  FORBIDDEN: "errors.forbidden",
  AFFILIATION_ALREADY_EXISTS: "errors.affiliationExists",
  BRANCH_AFFILIATION_ALREADY_EXISTS: "errors.affiliationExists",
  AFFILIATION_TARGET_UNCLAIMED: "errors.affiliationUnclaimed",
  AFFILIATION_TARGET_UNAVAILABLE: "errors.affiliationUnavailable",
} as const;

export type ProviderErrorMessageKey =
  (typeof PROVIDER_ERROR_MESSAGE_KEYS)[keyof typeof PROVIDER_ERROR_MESSAGE_KEYS]
  | "errors.generic";

export function providerErrorMessageKey(error: unknown): ProviderErrorMessageKey {
  const code = getConvexErrorCode(error);
  if (code && code in PROVIDER_ERROR_MESSAGE_KEYS) {
    return PROVIDER_ERROR_MESSAGE_KEYS[code as keyof typeof PROVIDER_ERROR_MESSAGE_KEYS];
  }
  return "errors.generic";
}
