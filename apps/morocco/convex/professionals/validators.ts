import { v } from "convex/values";

import { consultationFeeValidator } from "../providers/practicalValidators";
import {
  professionalMemberPermissionValidator,
  type ProfessionalInvitationRole,
  type ProfessionalMemberPermission,
  type ProfessionalMemberRole,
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

export const professionalProfileStatusValidator = v.union(
  v.literal("draft"),
  v.literal("pending_review"),
  v.literal("published"),
  v.literal("suspended"),
  v.literal("archived"),
);

export const professionalVerificationStatusValidator = v.union(
  v.literal("unverified"),
  v.literal("identity_verified"),
  v.literal("professional_verified"),
);

export const professionalMemberRoleValidator = v.union(
  v.literal("owner"),
  v.literal("manager"),
  v.literal("secretary"),
  v.literal("editor"),
);

export const professionalInvitationRoleValidator = v.union(
  v.literal("manager"),
  v.literal("secretary"),
  v.literal("editor"),
);

export const professionalMemberStatusValidator = v.union(
  v.literal("active"),
  v.literal("suspended"),
  v.literal("archived"),
);

export const professionalRelationshipStatusValidator =
  providerRelationshipStatusValidator;

export const professionalContactTypeValidator = providerContactTypeValidator;

export const serviceAreaScopeLevelValidator =
  providerServiceAreaScopeLevelValidator;

export const professionalFieldsValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  firstName: v.optional(v.string()),
  lastName: v.optional(v.string()),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  bioFr: v.optional(v.string()),
  bioAr: v.optional(v.string()),
  bioEn: v.optional(v.string()),
  consultationFee: v.optional(consultationFeeValidator),
  inpe: v.optional(v.string()),
  ordreNumber: v.optional(v.string()),
  profileStatus: professionalProfileStatusValidator,
  verificationStatus: professionalVerificationStatusValidator,
  publishedAt: v.optional(v.number()),
  /** Professional photo. Not an identity field: changing it keeps the Verification Status. */
  profileImage: v.optional(storedProfileImageValidator),
  /** Default opening hours, used for locations without their own hours. */
  openingHours: v.optional(storedOpeningHoursValidator),
  customProfessions: v.optional(v.array(v.string())),
  customSpecialties: v.optional(v.array(v.string())),
  customServices: v.optional(v.array(v.string())),
  customLanguages: v.optional(v.array(v.string())),
  updatedAt: v.number(),
});

export const professionalMemberFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  countryUserId: v.id("countryUsers"),
  role: professionalMemberRoleValidator,
  permissions: v.optional(v.array(professionalMemberPermissionValidator)),
  status: professionalMemberStatusValidator,
  updatedAt: v.number(),
});

export const professionalProfessionFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  professionId: v.id("professions"),
  isPrimary: v.boolean(),
  status: professionalRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const professionalSpecialtyFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  professionId: v.id("professions"),
  specialtyId: v.id("specialties"),
  isPrimary: v.optional(v.boolean()),
  status: professionalRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const professionalServiceFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  serviceId: v.id("services"),
  status: professionalRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const languageFieldsValidator = v.object({
  key: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.string(),
  slug: v.string(),
  status: professionalRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export const professionalLanguageFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  languageId: v.id("languages"),
  status: professionalRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const professionalLocationFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  locationId: v.id("locations"),
  isPrimary: v.boolean(),
  /** Hours of this practice location; when absent the Professional's default hours apply. */
  openingHours: v.optional(storedOpeningHoursValidator),
  status: professionalRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const professionalServiceAreaFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  scopeLevel: serviceAreaScopeLevelValidator,
  regionId: v.id("regions"),
  provincePrefectureId: v.optional(v.id("provincesPrefectures")),
  cityId: v.optional(v.id("cities")),
  neighborhoodId: v.optional(v.id("neighborhoods")),
  status: professionalRelationshipStatusValidator,
  updatedAt: v.number(),
});

export const professionalContactMethodFieldsValidator = v.object({
  professionalId: v.id("professionals"),
  type: professionalContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: professionalRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export type ProfessionalProfileStatus =
  "draft" | "pending_review" | "published" | "suspended" | "archived";

export type {
  ProfessionalInvitationRole,
  ProfessionalMemberPermission,
  ProfessionalMemberRole,
};
export type ProfessionalMemberStatus = "active" | "suspended" | "archived";
export type ProfessionalRelationshipStatus = ProviderRelationshipStatus;
export type ProfessionalContactType = ProviderContactType;
export type ServiceAreaScopeLevel = ProviderServiceAreaScopeLevel;
