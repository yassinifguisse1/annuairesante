import { v } from "convex/values";

import {
  companyMemberPermissionValidator,
  type CompanyInvitationRole,
  type CompanyMemberPermission,
  type CompanyMemberRole,
} from "../providers/permissions";
import {
  providerContactTypeValidator,
  providerRelationshipStatusValidator,
  providerServiceAreaScopeLevelValidator,
  type ProviderContactType,
  type ProviderRelationshipStatus,
  type ProviderServiceAreaScopeLevel,
} from "../providers/validators";
import { storedProfileImageValidator } from "../listingMedia/validators";
import { storedOpeningHoursValidator } from "../openingHours/validators";
import { equipmentDetailsValidator } from "./equipmentValidators";

export const companyProfileStatusValidator = v.union(
  v.literal("draft"),
  v.literal("pending_review"),
  v.literal("published"),
  v.literal("suspended"),
  v.literal("archived"),
);

export const companyVerificationStatusValidator = v.union(
  v.literal("unverified"),
  v.literal("identity_verified"),
  v.literal("company_verified"),
);

export const companyMemberRoleValidator = v.union(
  v.literal("owner"),
  v.literal("manager"),
  v.literal("sales"),
  v.literal("staff"),
);

export const companyMemberStatusValidator = v.union(
  v.literal("active"),
  v.literal("suspended"),
  v.literal("archived"),
);

/** Roles stored on Company Invitations, including legacy Staff invitations. */
export const invitedCompanyMemberRoleValidator = v.union(
  v.literal("manager"), v.literal("sales"), v.literal("staff"),
);

/** Roles an Owner may offer in a new Company Invitation. Staff is no longer offered. */
export const companyInvitationRoleValidator = v.union(
  v.literal("manager"), v.literal("sales"),
);

export const companyBranchStatusValidator = v.union(
  v.literal("active"),
  v.literal("inactive"),
  v.literal("archived"),
);

export const companyRelationshipStatusValidator =
  providerRelationshipStatusValidator;
export const companyContactTypeValidator = providerContactTypeValidator;
export const companyServiceAreaScopeLevelValidator =
  providerServiceAreaScopeLevelValidator;

export const companyFieldsValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  descriptionFr: v.optional(v.string()),
  descriptionAr: v.optional(v.string()),
  descriptionEn: v.optional(v.string()),
  ice: v.optional(v.string()),
  rcNumber: v.optional(v.string()),
  profileStatus: companyProfileStatusValidator,
  verificationStatus: companyVerificationStatusValidator,
  publishedAt: v.optional(v.number()),
  /** Company logo. Not an identity field: changing it keeps the Verification Status. */
  profileImage: v.optional(storedProfileImageValidator),
  /** Company-level default hours, used for Branches without their own hours and Companies without Branches. */
  openingHours: v.optional(storedOpeningHoursValidator),
  /** Services the Company named itself because the catalogue lacks them. */
  customServices: v.optional(v.array(v.string())),
  updatedAt: v.number(),
});

export const companyMemberFieldsValidator = v.object({
  companyId: v.id("companies"),
  countryUserId: v.id("countryUsers"),
  role: companyMemberRoleValidator,
  permissions: v.optional(v.array(companyMemberPermissionValidator)),
  /** Set when the member holds a Custom Company Role; `role` is then "staff". */
  customRoleId: v.optional(v.id("companyCustomRoles")),
  status: companyMemberStatusValidator,
  updatedAt: v.number(),
});

/** A named permission set the Owners of one Company define for their team. */
export const companyCustomRoleFieldsValidator = v.object({
  companyId: v.id("companies"),
  name: v.string(),
  permissions: v.array(companyMemberPermissionValidator),
  createdBy: v.id("countryUsers"),
  updatedAt: v.number(),
});

export const companyCategoryLinkFieldsValidator = v.object({
  companyId: v.id("companies"),
  companyCategoryId: v.id("companyCategories"),
  isPrimary: v.boolean(),
  status: companyRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const companyServiceFieldsValidator = v.object({
  companyId: v.id("companies"),
  serviceId: v.id("services"),
  status: companyRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const companyEquipmentFieldsValidator = v.object({
  companyId: v.id("companies"),
  /** Absent on equipment missing from the catalogue; `name` and `slug` are then always set. */
  equipmentTypeId: v.optional(v.id("equipmentTypes")),
  offersSale: v.boolean(),
  offersRental: v.boolean(),
  offersDelivery: v.boolean(),
  offersInstallation: v.boolean(),
  offersMaintenance: v.boolean(),
  /** Public product URL part, unique in the Company. Absent on entries older than products. */
  slug: v.optional(v.string()),
  ...equipmentDetailsValidator.fields,
  /** Built by `productSearchText`. Absent until the backfill reaches entries older than product search. */
  searchText: v.optional(v.string()),
  status: companyRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const companyBranchFieldsValidator = v.object({
  companyId: v.id("companies"),
  locationId: v.id("locations"),
  branchLabel: v.optional(v.string()),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  /** Hours of this Branch; when absent the Company's default hours apply. */
  openingHours: v.optional(storedOpeningHoursValidator),
  status: companyBranchStatusValidator,
  updatedAt: v.number(),
});

export const companyServiceAreaFieldsValidator = v.object({
  companyId: v.id("companies"),
  scopeLevel: companyServiceAreaScopeLevelValidator,
  regionId: v.id("regions"),
  provincePrefectureId: v.optional(v.id("provincesPrefectures")),
  cityId: v.optional(v.id("cities")),
  neighborhoodId: v.optional(v.id("neighborhoods")),
  status: companyRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const companyContactMethodFieldsValidator = v.object({
  companyId: v.id("companies"),
  type: companyContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: companyRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export const branchContactMethodFieldsValidator = v.object({
  branchId: v.id("companyBranches"),
  type: companyContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: companyRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export type CompanyProfileStatus =
  "draft" | "pending_review" | "published" | "suspended" | "archived";
export type CompanyVerificationStatus =
  "unverified" | "identity_verified" | "company_verified";
export type {
  CompanyInvitationRole,
  CompanyMemberPermission,
  CompanyMemberRole,
};
export type CompanyBranchStatus = "active" | "inactive" | "archived";
export type CompanyRelationshipStatus = ProviderRelationshipStatus;
export type CompanyContactType = ProviderContactType;
export type CompanyServiceAreaScopeLevel = ProviderServiceAreaScopeLevel;
