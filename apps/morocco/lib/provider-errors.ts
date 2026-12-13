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
  ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP: "errors.adminAccount",
  DUPLICATE_PROFESSIONAL_SLUG: "errors.duplicateSlug",
  DUPLICATE_COMPANY_SLUG: "errors.duplicateSlug",
  DUPLICATE_COMPANY_CATEGORY: "errors.duplicateCategory",
  DUPLICATE_COMPANY_EQUIPMENT: "errors.duplicateEquipment",
  DUPLICATE_PROFESSIONAL_PROFESSION: "errors.duplicateProfession",
  DUPLICATE_PROFESSIONAL_SPECIALTY: "errors.duplicateSpecialty",
  DUPLICATE_PROFESSIONAL_LANGUAGE: "errors.duplicateLanguage",
  DUPLICATE_PROFESSIONAL_LOCATION: "errors.duplicateLocation",
  DUPLICATE_COMPANY_BRANCH_LOCATION: "errors.duplicateLocation",
  DUPLICATE_PROFESSIONAL_SERVICE: "errors.duplicateService",
  DUPLICATE_COMPANY_SERVICE: "errors.duplicateService",
  DUPLICATE_SERVICE_AREA: "errors.duplicateServiceArea",
  DUPLICATE_COMPANY_SERVICE_AREA: "errors.duplicateServiceArea",
  INCOMPATIBLE_SPECIALTY: "errors.incompatibleSpecialty",
  PROFESSION_NOT_ASSIGNED: "errors.professionNotAssigned",
  ACTIVE_SPECIALTY_DEPENDENTS: "errors.specialtyDepends",
  EMPTY_EQUIPMENT_CAPABILITIES: "errors.equipmentCapability",
  INVALID_PROVIDER_SLUG: "errors.invalidSlug",
  INVALID_DISPLAY_NAME: "errors.invalidName",
  INVALID_COMPANY_DISPLAY_NAME: "errors.invalidName",
  INVALID_PROFILE_CONTENT: "errors.invalidContent",
  INVALID_COMPANY_CONTENT: "errors.invalidContent",
  INVALID_CONTACT_VALUE: "errors.invalidContact",
  INVALID_PHONE: "errors.invalidPhone",
  INVALID_EMAIL: "errors.invalidEmail",
  INVALID_WEBSITE_URL: "errors.invalidWebsite",
  UNSAFE_WEBSITE_URL: "errors.invalidWebsite",
  INVALID_ADDRESS: "errors.invalidAddress",
  INVALID_GEOGRAPHY_VALUE: "errors.invalidGeographyValue",
  INVALID_SERVICE_AREA_SCOPE: "errors.invalidGeography",
  INCONSISTENT_CITY_HIERARCHY: "errors.invalidGeography",
  INCONSISTENT_LOCATION_HIERARCHY: "errors.invalidGeography",
  INCONSISTENT_LOCATION_NEIGHBORHOOD: "errors.invalidGeography",
  INVALID_BRANCH_LOCATION: "errors.invalidGeography",
  INACTIVE_GEOGRAPHY: "errors.invalidGeography",
  INACTIVE_GEOGRAPHY_PARENT: "errors.invalidGeography",
  ARCHIVED_GEOGRAPHY_PARENT: "errors.invalidGeography",
  INACTIVE_PROFESSION: "errors.unavailableItem",
  INACTIVE_SPECIALTY: "errors.unavailableItem",
  INACTIVE_PROFESSION_SPECIALTY: "errors.unavailableItem",
  INACTIVE_SERVICE: "errors.unavailableItem",
  INACTIVE_SERVICE_CATEGORY: "errors.unavailableItem",
  INACTIVE_COMPANY_CATEGORY: "errors.unavailableItem",
  INACTIVE_EQUIPMENT_TYPE: "errors.unavailableItem",
  INACTIVE_LANGUAGE: "errors.unavailableItem",
  CONTACT_METHOD_NOT_FOUND: "errors.unavailableItem",
  PROFESSIONAL_LOCATION_NOT_FOUND: "errors.unavailableItem",
  PROFESSIONAL_SPECIALTY_NOT_FOUND: "errors.unavailableItem",
  COMPANY_BRANCH_LOCATION_UNAVAILABLE: "errors.unavailableItem",
  PROFESSIONAL_LOCATION_CHANGED: "errors.locationChanged",
  SETTINGS_ENTRY_CHANGED: "errors.settingsEntryChanged",
  ARCHIVED_CONTACT_IMMUTABLE: "errors.unavailableItem",
  ARCHIVED_COMPANY_CONTACT_IMMUTABLE: "errors.unavailableItem",
  ARCHIVED_BRANCH_CONTACT_IMMUTABLE: "errors.unavailableItem",
  ARCHIVED_COMPANY_BRANCH_IMMUTABLE: "errors.unavailableItem",
  COUNTRY_USER_INACTIVE: "errors.forbidden",
  ACCOUNT_SUSPENDED: "errors.forbidden",
  FORBIDDEN: "errors.forbidden",
  AFFILIATION_ALREADY_EXISTS: "errors.affiliationExists",
  BRANCH_AFFILIATION_ALREADY_EXISTS: "errors.affiliationExists",
  AFFILIATION_TARGET_UNCLAIMED: "errors.affiliationUnclaimed",
  AFFILIATION_TARGET_UNAVAILABLE: "errors.affiliationUnavailable",
  PROFESSIONAL_OWNER_REQUIRED: "errors.ownerRequired",
  COMPANY_OWNER_REQUIRED: "errors.ownerRequired",
  LISTING_NOT_DELETABLE: "errors.listingNotDeletable",
  LISTING_PREVIOUSLY_PUBLISHED: "errors.listingNotDeletable",
  LISTING_HAS_EXTERNAL_RECORDS: "errors.listingNotDeletable",
  INVALID_PROFESSIONAL_STATUS_TRANSITION: "errors.listingStatusChanged",
  INVALID_COMPANY_STATUS_TRANSITION: "errors.listingStatusChanged",
  ARCHIVED_PROFESSIONAL_IMMUTABLE: "errors.listingStatusChanged",
  ARCHIVED_COMPANY_IMMUTABLE: "errors.listingStatusChanged",
  LISTING_ARCHIVED: "errors.listingStatusChanged",
  PROFILE_IMAGE_INVALID_TYPE: "errors.imageType",
  PROFILE_IMAGE_TOO_LARGE: "errors.imageTooLarge",
  PROFILE_IMAGE_INVALID_DIMENSIONS: "errors.imageDimensions",
  PROFILE_IMAGE_RATE_LIMITED: "errors.imageRateLimited",
  PROFILE_IMAGE_UPLOAD_NOT_FOUND: "errors.imageUploadFailed",
  EQUIPMENT_NAME_REQUIRED: "errors.equipmentNameRequired",
  INVALID_EQUIPMENT_PRICE: "errors.equipmentPrice",
  EQUIPMENT_IMAGE_LIMIT: "errors.equipmentImageLimit",
  OPENING_HOURS_INVALID: "errors.openingHoursInvalid",
  OPENING_HOURS_PLACE_NOT_FOUND: "errors.unavailableItem",
} as const;

export type ProviderErrorMessageKey =
  | (typeof PROVIDER_ERROR_MESSAGE_KEYS)[keyof typeof PROVIDER_ERROR_MESSAGE_KEYS]
  | "errors.generic"
  | "errors.itemLimit";

export function providerErrorMessageKey(
  error: unknown,
): ProviderErrorMessageKey {
  const code = getConvexErrorCode(error);
  if (code && Object.hasOwn(PROVIDER_ERROR_MESSAGE_KEYS, code)) {
    return PROVIDER_ERROR_MESSAGE_KEYS[
      code as keyof typeof PROVIDER_ERROR_MESSAGE_KEYS
    ];
  }
  if (code?.endsWith("_LIMIT")) return "errors.itemLimit";
  return "errors.generic";
}
