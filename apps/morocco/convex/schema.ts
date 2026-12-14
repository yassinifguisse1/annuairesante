import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { countryUserStatusEventFieldsValidator } from "./accounts/validators";
import {
  leadActivityDocumentValidator,
  leadDocumentValidator,
  leadSpamEventDocumentValidator,
  leadFollowUpDocumentValidator,
  leadNoteDocumentValidator,
  leadStatusEventDocumentValidator,
} from "./leads/validators";

import {
  countryUserStatusValidator,
  preferredLocaleValidator,
} from "./users/validators";
import {
  administrativeInvitationStatusValidator,
  authorizationAuditActionValidator,
  authorizationAuditSourceValidator,
} from "./authorization/validators";
import {
  cityFieldsValidator,
  locationFieldsValidator,
  neighborhoodFieldsValidator,
  provincePrefectureFieldsValidator,
  regionFieldsValidator,
} from "./geography/validators";
import {
  canonicalTaxonomyFieldsValidator,
  professionFieldsValidator,
  equipmentTypeFieldsValidator,
  professionSpecialtyFieldsValidator,
  serviceFieldsValidator,
} from "./taxonomies/validators";
import {
  companyEquipmentImageDocumentValidator,
  companyEquipmentImageUploadGrantDocumentValidator,
} from "./companies/equipmentValidators";
import {
  branchContactMethodFieldsValidator,
  companyBranchFieldsValidator,
  companyCategoryLinkFieldsValidator,
  companyCustomRoleFieldsValidator,
  companyContactMethodFieldsValidator,
  companyEquipmentFieldsValidator,
  companyFieldsValidator,
  companyMemberFieldsValidator,
  invitedCompanyMemberRoleValidator,
  companyServiceAreaFieldsValidator,
  companyServiceFieldsValidator,
} from "./companies/validators";
import {
  languageFieldsValidator,
  professionalContactMethodFieldsValidator,
  professionalFieldsValidator,
  professionalInvitationRoleValidator,
  professionalLanguageFieldsValidator,
  professionalLocationFieldsValidator,
  professionalMemberFieldsValidator,
  professionalProfessionFieldsValidator,
  professionalServiceAreaFieldsValidator,
  professionalServiceFieldsValidator,
  professionalSpecialtyFieldsValidator,
} from "./professionals/validators";
import {
  companyMemberPermissionValidator,
  invitationDeliveryValidator,
  professionalMemberPermissionValidator,
} from "./providers/permissions";
import {
  professionalAffiliationBranchFieldsValidator,
  professionalCompanyAffiliationFieldsValidator,
} from "./affiliations/validators";
import {
  companyClaimFieldsValidator,
  professionalClaimFieldsValidator,
} from "./claims/validators";
import {
  companyVerificationEvidenceFieldsValidator,
  companyVerificationEventFieldsValidator,
  companyVerificationRequestFieldsValidator,
  professionalVerificationEvidenceFieldsValidator,
  professionalVerificationEventFieldsValidator,
  professionalVerificationRequestFieldsValidator,
} from "./verification/validators";
import {
  companyStatusEventFieldsValidator,
  professionalStatusEventFieldsValidator,
} from "./providers/validators";
import {
  listingNameKeyDocumentValidator,
  listingQualityIssueDocumentValidator,
} from "./listingQuality/validators";
import {
  listingImportBatchDocumentValidator,
  listingImportRowDocumentValidator,
} from "./listingImports/validators";
import {
  listingMediaEventDocumentValidator,
  profileImageUploadGrantDocumentValidator,
} from "./listingMedia/validators";
import {
  listingRequestDocumentValidator,
  listingRequestEventDocumentValidator,
  listingRequestUploadGrantDocumentValidator,
  publicRequestRateLimitDocumentValidator,
} from "./listingRequests/validators";

import {
  editorialAuthorFieldsValidator,
  editorialAuthorLocaleFieldsValidator,
  editorialCategoryFieldsValidator,
  editorialCategoryLocaleFieldsValidator,
  editorialContentFieldsValidator,
  editorialContentLocaleFieldsValidator,
  editorialContributorFieldsValidator,
  editorialDiscoveryLinkFieldsValidator,
  editorialEntityRelationFieldsValidator,
  editorialRelatedContentFieldsValidator,
  editorialSourceFieldsValidator,
} from "./editorial/validators";
import {
  internalTeamMemberFieldsValidator,
  internalTeamPermissionFieldsValidator,
} from "./studio/validators";

export default defineSchema({
  ...authTables,

  countryUsers: defineTable({
    // authSubject is the provider-neutral identity boundary. authUserId remains
    // optional during the Convex Auth migration and is not used as an
    // authorization input supplied by clients.
    authSubject: v.optional(v.string()),
    authUserId: v.optional(v.id("users")),
    displayName: v.string(),
    email: v.string(),
    preferredLocale: preferredLocaleValidator,
    status: countryUserStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_auth_subject", ["authSubject"])
    .index("by_auth_user", ["authUserId"])
    .index("by_email", ["email"])
    .index("by_status_and_updated", ["status", "updatedAt"]),

  // Admin account suspension history. Every suspend / reinstate writes one row.
  countryUserStatusEvents: defineTable(
    countryUserStatusEventFieldsValidator.fields,
  ).index("by_country_user_and_created", ["countryUserId", "createdAt"]),

  // Development-only mail sink, written only when EMAIL_DEV_OUTBOX=enabled and
  // no Resend key is configured (browser tests). Always empty in production.
  devEmailOutbox: defineTable({
    to: v.string(),
    subject: v.string(),
    text: v.string(),
    idempotencyKey: v.string(),
    createdAt: v.number(),
  }).index("by_idempotency_key", ["idempotencyKey"]),

  emailSendLimits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]),

  roles: defineTable({
    key: v.string(),
    name: v.string(),
    description: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  permissions: defineTable({
    key: v.string(),
    description: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  rolePermissions: defineTable({
    roleId: v.id("roles"),
    permissionId: v.id("permissions"),
    createdAt: v.number(),
  })
    .index("by_role", ["roleId"])
    .index("by_permission", ["permissionId"])
    .index("by_role_and_permission", ["roleId", "permissionId"]),

  roleAssignments: defineTable({
    countryUserId: v.id("countryUsers"),
    roleId: v.id("roles"),
    grantedBy: v.optional(v.id("countryUsers")),
    createdAt: v.number(),
  })
    .index("by_user", ["countryUserId"])
    .index("by_user_and_role", ["countryUserId", "roleId"])
    .index("by_role", ["roleId"]),

  permissionAssignments: defineTable({
    countryUserId: v.id("countryUsers"),
    permissionId: v.id("permissions"),
    grantedBy: v.id("countryUsers"),
    createdAt: v.number(),
  })
    .index("by_user", ["countryUserId"])
    .index("by_user_and_permission", ["countryUserId", "permissionId"])
    .index("by_permission", ["permissionId"]),

  administrativeInvitations: defineTable({
    email: v.string(),
    roleId: v.id("roles"),
    status: administrativeInvitationStatusValidator,
    invitedBy: v.id("countryUsers"),
    createdAt: v.number(),
    expiresAt: v.number(),
    acceptedBy: v.optional(v.id("countryUsers")),
    acceptedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  })
    .index("by_email_and_status", ["email", "status"])
    .index("by_invited_by", ["invitedBy"])
    .index("by_status", ["status"]),

  invitationPermissions: defineTable({
    invitationId: v.id("administrativeInvitations"),
    permissionId: v.id("permissions"),
    createdAt: v.number(),
  })
    .index("by_invitation", ["invitationId"])
    .index("by_invitation_and_permission", ["invitationId", "permissionId"])
    .index("by_permission", ["permissionId"]),

  authorizationAuditEvents: defineTable({
    action: authorizationAuditActionValidator,
    source: authorizationAuditSourceValidator,
    actorCountryUserId: v.optional(v.id("countryUsers")),
    targetCountryUserId: v.optional(v.id("countryUsers")),
    roleId: v.optional(v.id("roles")),
    permissionId: v.optional(v.id("permissions")),
    invitationId: v.optional(v.id("administrativeInvitations")),
    occurredAt: v.number(),
  })
    .index("by_occurred_at", ["occurredAt"])
    .index("by_actor", ["actorCountryUserId"])
    .index("by_target", ["targetCountryUserId"]),

  regions: defineTable(regionFieldsValidator.fields)
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_code", ["code"]),

  provincesPrefectures: defineTable(provincePrefectureFieldsValidator.fields)
    .index("by_region", ["regionId"])
    .index("by_region_and_status", ["regionId", "status"])
    .index("by_slug", ["slug"])
    .index("by_region_and_slug", ["regionId", "slug"])
    .index("by_code", ["code"]),

  cities: defineTable(cityFieldsValidator.fields)
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_region", ["regionId"])
    .index("by_region_and_status", ["regionId", "status"])
    .index("by_province_prefecture", ["provincePrefectureId"])
    .index("by_province_prefecture_and_status", [
      "provincePrefectureId",
      "status",
    ])
    .index("by_code", ["code"])
    .searchIndex("search_name_fr", {
      searchField: "nameFr",
      filterFields: ["status"],
    })
    .searchIndex("search_name_ar", {
      searchField: "nameAr",
      filterFields: ["status"],
    })
    .searchIndex("search_name_en", {
      searchField: "nameEn",
      filterFields: ["status"],
    }),

  neighborhoods: defineTable(neighborhoodFieldsValidator.fields)
    .index("by_city", ["cityId"])
    .index("by_city_and_status", ["cityId", "status"])
    .index("by_city_and_slug", ["cityId", "slug"]),

  locations: defineTable(locationFieldsValidator.fields)
    .index("by_city", ["cityId"])
    .index("by_city_and_status", ["cityId", "status"])
    .index("by_neighborhood", ["neighborhoodId"])
    .index("by_neighborhood_and_status", ["neighborhoodId", "status"])
    .index("by_region", ["regionId"])
    .index("by_region_and_status", ["regionId", "status"])
    .index("by_province_prefecture", ["provincePrefectureId"])
    .index("by_province_prefecture_and_status", [
      "provincePrefectureId",
      "status",
    ]),

  professions: defineTable(professionFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  specialties: defineTable(canonicalTaxonomyFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  professionSpecialties: defineTable(professionSpecialtyFieldsValidator.fields)
    .index("by_profession", ["professionId"])
    .index("by_specialty", ["specialtyId"])
    .index("by_profession_and_specialty", ["professionId", "specialtyId"])
    .index("by_profession_and_status", ["professionId", "status"])
    .index("by_specialty_and_status", ["specialtyId", "status"]),

  serviceCategories: defineTable(canonicalTaxonomyFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  services: defineTable(serviceFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_category", ["serviceCategoryId"])
    .index("by_category_and_status", ["serviceCategoryId", "status"])
    .index("by_category_and_slug", ["serviceCategoryId", "slug"]),

  companyCategories: defineTable(canonicalTaxonomyFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  equipmentCategories: defineTable(canonicalTaxonomyFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  equipmentTypes: defineTable(equipmentTypeFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_category", ["equipmentCategoryId"])
    .index("by_category_and_status", ["equipmentCategoryId", "status"])
    .index("by_category_and_slug", ["equipmentCategoryId", "slug"]),

  professionals: defineTable(professionalFieldsValidator.fields)
    .index("by_slug", ["slug"])
    .index("by_inpe", ["inpe"])
    .index("by_profile_status", ["profileStatus"])
    .index("by_profile_status_and_updated", ["profileStatus", "updatedAt"])
    // Lets the upload sweep recognise a blob that is a listing's profile image.
    .index("by_profile_image_storage", ["profileImage.storageId"])
    .searchIndex("search_display_name", {
      searchField: "displayName",
      filterFields: ["profileStatus"],
    }),

  professionalMembers: defineTable(professionalMemberFieldsValidator.fields)
    .index("by_user", ["countryUserId"])
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_user", ["professionalId", "countryUserId"])
    .index("by_professional_and_role", ["professionalId", "role"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_user_and_status", ["countryUserId", "status"]),

  /** Professional Invitation: an Owner (or Team Manager) invites a teammate with a role and permissions. */
  professionalInvitations: defineTable({
    professionalId: v.id("professionals"),
    email: v.string(),
    role: professionalInvitationRoleValidator,
    permissions: v.optional(v.array(professionalMemberPermissionValidator)),
    invitedBy: v.id("countryUsers"),
    tokenDigest: v.string(),
    sentAt: v.number(),
    expiresAt: v.number(),
    status: v.union(v.literal("pending"), v.literal("revoked"), v.literal("accepted")),
    delivery: invitationDeliveryValidator,
  })
    .index("by_professional_and_email", ["professionalId", "email"])
    .index("by_professional_status_and_expiry", ["professionalId", "status", "expiresAt"])
    .index("by_token_digest", ["tokenDigest"]),

  professionalProfessions: defineTable(
    professionalProfessionFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_profession", ["professionId"])
    .index("by_professional_and_profession", ["professionalId", "professionId"])
    .index("by_profession_and_status", ["professionId", "status"])
    .index("by_professional_and_status", ["professionalId", "status"]),

  professionalSpecialties: defineTable(
    professionalSpecialtyFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_specialty", ["specialtyId"])
    .index("by_profession", ["professionId"])
    .index("by_professional_and_specialty", ["professionalId", "specialtyId"])
    .index("by_specialty_and_status", ["specialtyId", "status"])
    .index("by_profession_and_specialty_and_status", ["professionId", "specialtyId", "status"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_professional_and_profession", [
      "professionalId",
      "professionId",
    ]),

  professionalServices: defineTable(professionalServiceFieldsValidator.fields)
    .index("by_professional", ["professionalId"])
    .index("by_service", ["serviceId"])
    .index("by_professional_and_service", ["professionalId", "serviceId"])
    .index("by_service_and_status", ["serviceId", "status"])
    .index("by_professional_and_status", ["professionalId", "status"]),

  languages: defineTable(languageFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  professionalLanguages: defineTable(professionalLanguageFieldsValidator.fields)
    .index("by_professional", ["professionalId"])
    .index("by_language", ["languageId"])
    .index("by_professional_and_language", ["professionalId", "languageId"])
    .index("by_language_and_status", ["languageId", "status"])
    .index("by_professional_and_status", ["professionalId", "status"]),

  professionalLocations: defineTable(professionalLocationFieldsValidator.fields)
    .index("by_professional", ["professionalId"])
    .index("by_location", ["locationId"])
    .index("by_professional_and_location", ["professionalId", "locationId"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_location_and_status", ["locationId", "status"]),

  professionalServiceAreas: defineTable(
    professionalServiceAreaFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_region", ["regionId"])
    .index("by_province_prefecture", ["provincePrefectureId"])
    .index("by_city", ["cityId"])
    .index("by_neighborhood", ["neighborhoodId"])
    .index("by_professional_and_region", ["professionalId", "regionId"])
    .index("by_professional_and_city", ["professionalId", "cityId"])
    .index("by_region_and_status", ["regionId", "status"])
    .index("by_province_prefecture_and_status", [
      "provincePrefectureId",
      "status",
    ])
    .index("by_city_and_status", ["cityId", "status"])
    .index("by_neighborhood_and_status", ["neighborhoodId", "status"]),

  professionalContactMethods: defineTable(
    professionalContactMethodFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_type", ["professionalId", "type"])
    .index("by_professional_and_status", ["professionalId", "status"]),

  companies: defineTable(companyFieldsValidator.fields)
    .index("by_slug", ["slug"])
    .index("by_ice", ["ice"])
    .index("by_profile_status", ["profileStatus"])
    .index("by_profile_status_and_updated", ["profileStatus", "updatedAt"])
    .index("by_profile_image_storage", ["profileImage.storageId"])
    .searchIndex("search_display_name", {
      searchField: "displayName",
      filterFields: ["profileStatus"],
    }),

  companyMembers: defineTable(companyMemberFieldsValidator.fields)
    .index("by_user", ["countryUserId"])
    .index("by_user_and_status", ["countryUserId", "status"])
    .index("by_company", ["companyId"])
    .index("by_company_and_user", ["companyId", "countryUserId"])
    .index("by_company_and_role", ["companyId", "role"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_custom_role_and_status", ["customRoleId", "status"]),

  companyCustomRoles: defineTable(companyCustomRoleFieldsValidator.fields)
    .index("by_company", ["companyId"]),

  companyInvitations: defineTable({
    companyId: v.id("companies"),
    email: v.string(),
    role: invitedCompanyMemberRoleValidator,
    permissions: v.optional(v.array(companyMemberPermissionValidator)),
    customRoleId: v.optional(v.id("companyCustomRoles")),
    invitedBy: v.id("countryUsers"),
    tokenDigest: v.string(),
    sentAt: v.number(),
    expiresAt: v.number(),
    status: v.union(v.literal("pending"), v.literal("revoked"), v.literal("accepted")),
    delivery: invitationDeliveryValidator,
  })
    .index("by_company_and_email", ["companyId", "email"])
    .index("by_company_status_and_expiry", ["companyId", "status", "expiresAt"])
    .index("by_custom_role_status_and_expiry", ["customRoleId", "status", "expiresAt"])
    .index("by_token_digest", ["tokenDigest"]),

  companyCategoryLinks: defineTable(companyCategoryLinkFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_category", ["companyCategoryId"])
    .index("by_company_and_category", ["companyId", "companyCategoryId"])
    .index("by_category_and_status", ["companyCategoryId", "status"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_company_status_and_primary", [
      "companyId",
      "status",
      "isPrimary",
    ]),

  companyServices: defineTable(companyServiceFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_service", ["serviceId"])
    .index("by_company_and_service", ["companyId", "serviceId"])
    .index("by_service_and_status", ["serviceId", "status"])
    .index("by_company_and_status", ["companyId", "status"]),

  companyEquipment: defineTable(companyEquipmentFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_equipment_type", ["equipmentTypeId"])
    .index("by_company_type_and_status", ["companyId", "equipmentTypeId", "status"])
    .index("by_equipment_type_and_status", ["equipmentTypeId", "status"])
    .index("by_company_and_status", ["companyId", "status"])
    .searchIndex("search_text", {
      searchField: "searchText",
      filterFields: ["status"],
    }),

  companyEquipmentImages: defineTable(companyEquipmentImageDocumentValidator)
    .index("by_equipment_and_position", ["companyEquipmentId", "position"])
    .index("by_company", ["companyId"])
    .index("by_storage", ["storageId"]),

  companyBranches: defineTable(companyBranchFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_location", ["locationId"])
    .index("by_company_and_location", ["companyId", "locationId"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_company_status_and_primary", [
      "companyId",
      "status",
      "isPrimary",
    ]),

  professionalCompanyAffiliations: defineTable(
    professionalCompanyAffiliationFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_company", ["professionalId", "companyId"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_company", ["companyId"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_status", ["status"]),

  professionalAffiliationBranches: defineTable(
    professionalAffiliationBranchFieldsValidator.fields,
  )
    .index("by_affiliation_and_branch", ["affiliationId", "branchId"])
    .index("by_affiliation_and_status", ["affiliationId", "status"])
    .index("by_branch_and_status", ["branchId", "status"]),

  professionalClaims: defineTable(professionalClaimFieldsValidator.fields)
    .index("by_professional", ["professionalId"])
    .index("by_claimant_and_target", [
      "claimantCountryUserId",
      "professionalId",
    ])
    .index("by_claimant_and_status", ["claimantCountryUserId", "status"])
    .index("by_target_and_status", ["professionalId", "status"])
    .index("by_status", ["status"])
    .index("by_status_and_updated", ["status", "updatedAt"]),

  companyClaims: defineTable(companyClaimFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_claimant_and_target", ["claimantCountryUserId", "companyId"])
    .index("by_claimant_and_status", ["claimantCountryUserId", "status"])
    .index("by_target_and_status", ["companyId", "status"])
    .index("by_status", ["status"])
    .index("by_status_and_updated", ["status", "updatedAt"]),

  professionalVerificationRequests: defineTable(
    professionalVerificationRequestFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_submitted", ["professionalId", "submittedAt"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_submitter_and_status", ["submittedByCountryUserId", "status"])
    .index("by_status", ["status"])
    .index("by_status_and_updated", ["status", "updatedAt"]),

  companyVerificationRequests: defineTable(
    companyVerificationRequestFieldsValidator.fields,
  )
    .index("by_company", ["companyId"])
    .index("by_company_and_submitted_at", ["companyId", "submittedAt"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_submitter_and_status", ["submittedByCountryUserId", "status"])
    .index("by_status", ["status"])
    .index("by_status_and_updated", ["status", "updatedAt"]),

  professionalVerificationEvidence: defineTable(
    professionalVerificationEvidenceFieldsValidator.fields,
  )
    .index("by_request", ["requestId"])
    .index("by_storage", ["storageId"]),

  companyVerificationEvidence: defineTable(
    companyVerificationEvidenceFieldsValidator.fields,
  )
    .index("by_request", ["requestId"])
    .index("by_storage", ["storageId"]),

  // One row per verification upload URL minted. Rate-limits minting per
  // account, ties an uploaded blob to the account that asked for the URL,
  // and lets the scheduled sweep recognise unattached verification uploads.
  verificationUploadGrants: defineTable({
    countryUserId: v.id("countryUsers"),
    target: v.union(
      v.object({
        kind: v.literal("professional"),
        requestId: v.id("professionalVerificationRequests"),
      }),
      v.object({
        kind: v.literal("company"),
        requestId: v.id("companyVerificationRequests"),
      }),
    ),
    createdAt: v.number(),
    consumedStorageId: v.optional(v.id("_storage")),
  })
    .index("by_user_and_created", ["countryUserId", "createdAt"])
    .index("by_created", ["createdAt"]),

  // One row per profile image (photo / logo) upload URL minted: rate limit,
  // proof the caller uploaded the blob, and recognition by the upload sweep.
  profileImageUploadGrants: defineTable(profileImageUploadGrantDocumentValidator)
    .index("by_user_and_created", ["countryUserId", "createdAt"])
    .index("by_created", ["createdAt"]),

  // Same purpose for product photos of Company Equipment.
  companyEquipmentImageUploadGrants: defineTable(companyEquipmentImageUploadGrantDocumentValidator)
    .index("by_user_and_created", ["countryUserId", "createdAt"])
    .index("by_created", ["createdAt"]),

  // Profile image changes, shown in the listing history next to status events.
  listingMediaEvents: defineTable(listingMediaEventDocumentValidator)
    .index("by_professional_and_created", ["professionalId", "createdAt"])
    .index("by_company_and_created", ["companyId", "createdAt"]),

  verificationUploadSweepState: defineTable({
    key: v.literal("unattachedUploads"),
    watermark: v.number(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  professionalVerificationEvents: defineTable(
    professionalVerificationEventFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_eventType", ["professionalId", "eventType"]),

  companyVerificationEvents: defineTable(
    companyVerificationEventFieldsValidator.fields,
  )
    .index("by_company", ["companyId"])
    .index("by_company_and_eventType", ["companyId", "eventType"]),

  professionalStatusEvents: defineTable(
    professionalStatusEventFieldsValidator.fields,
  ).index("by_professional", ["professionalId"]),

  companyStatusEvents: defineTable(
    companyStatusEventFieldsValidator.fields,
  ).index("by_company", ["companyId"]),

  // Public correction / removal / objection requests (Law 09-08). Requester
  // data is private; indexes back the paginated admin queue and its filters.
  listingRequests: defineTable(listingRequestDocumentValidator)
    .index("by_created", ["createdAt"])
    .index("by_status_and_created", ["status", "createdAt"])
    .index("by_type_and_created", ["requestType", "createdAt"])
    .index("by_type_status_and_created", ["requestType", "status", "createdAt"])
    .index("by_professional_and_created", ["professionalId", "createdAt"])
    .index("by_company_and_created", ["companyId", "createdAt"])
    .index("by_submission_token", ["submissionToken"])
    .index("by_attachment_storage", ["attachmentStorageId"]),

  listingRequestEvents: defineTable(listingRequestEventDocumentValidator)
    .index("by_request_and_created", ["requestId", "createdAt"]),

  // One row per anonymous upload URL minted for a request attachment. Ties the
  // blob to the browser submission token and lets the upload sweep recognise
  // unattached request uploads.
  listingRequestUploadGrants: defineTable(listingRequestUploadGrantDocumentValidator)
    .index("by_token_and_created", ["submissionToken", "createdAt"])
    .index("by_created", ["createdAt"]),

  // Fixed-window counters for listing requests and claims, deleted once expired.
  publicRequestRateLimits: defineTable(publicRequestRateLimitDocumentValidator)
    .index("by_key", ["key"])
    .index("by_window_start", ["windowStart"]),

  listingImportBatches: defineTable(listingImportBatchDocumentValidator)
    .index("by_kind_and_created", ["kind", "createdAt"]),

  listingImportRows: defineTable(listingImportRowDocumentValidator)
    .index("by_batch_and_row", ["batchId", "rowNumber"]),

  listingQualityIssues: defineTable(listingQualityIssueDocumentValidator)
    .index("by_issue_kind_and_updated", ["issue", "listingKind", "listingUpdatedAt"])
    .index("by_professional", ["professionalId"])
    .index("by_company", ["companyId"]),

  listingNameKeys: defineTable(listingNameKeyDocumentValidator)
    .index("by_kind_name_city", ["listingKind", "nameKey", "cityId"])
    .index("by_professional", ["professionalId"])
    .index("by_company", ["companyId"]),

  companyServiceAreas: defineTable(companyServiceAreaFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_company_and_scope", [
      "companyId",
      "scopeLevel",
      "regionId",
      "provincePrefectureId",
      "cityId",
      "neighborhoodId",
    ])
    .index("by_region", ["regionId"])
    .index("by_region_and_status", ["regionId", "status"])
    .index("by_province_prefecture", ["provincePrefectureId"])
    .index("by_province_prefecture_and_status", [
      "provincePrefectureId",
      "status",
    ])
    .index("by_city", ["cityId"])
    .index("by_city_and_status", ["cityId", "status"])
    .index("by_neighborhood", ["neighborhoodId"])
    .index("by_neighborhood_and_status", ["neighborhoodId", "status"]),

  companyContactMethods: defineTable(companyContactMethodFieldsValidator.fields)
    .index("by_company", ["companyId"])
    .index("by_company_and_type", ["companyId", "type"])
    .index("by_company_and_status", ["companyId", "status"])
    .index("by_company_type_status_and_primary", [
      "companyId",
      "type",
      "status",
      "isPrimary",
    ]),

  branchContactMethods: defineTable(branchContactMethodFieldsValidator.fields)
    .index("by_branch", ["branchId"])
    .index("by_branch_and_type", ["branchId", "type"])
    .index("by_branch_and_status", ["branchId", "status"])
    .index("by_branch_type_status_and_primary", [
      "branchId",
      "type",
      "status",
      "isPrimary",
    ]),

  // Step 11.2 — Morocco-local editorial content. Structural records carry the
  // stable slug and semantic relationships; localized records own lifecycle,
  // copy, metadata, and indexability so no locale ever falls back implicitly.
  editorialCategories: defineTable(editorialCategoryFieldsValidator.fields)
    .index("by_slug", ["stablePublicSlug"])
    .index("by_status_and_sort_order", ["status", "sortOrder"]),

  editorialCategoryLocales: defineTable(
    editorialCategoryLocaleFieldsValidator.fields,
  )
    .index("by_category_and_locale", ["categoryId", "locale"])
    .index("by_locale", ["locale"]),

  editorialContents: defineTable(editorialContentFieldsValidator.fields)
    .index("by_slug", ["stablePublicSlug"])
    .index("by_role", ["role"])
    .index("by_primary_pillar", ["primaryPillarId"])
    .index("by_category", ["categoryId"]),

  editorialContentLocales: defineTable(
    editorialContentLocaleFieldsValidator.fields,
  )
    .index("by_content_and_locale", ["contentId", "locale"])
    .index("by_locale_status_and_published", [
      "locale",
      "status",
      "publishedAt",
    ])
    .index("by_locale_status_visibility_and_published", [
      "locale",
      "status",
      "searchVisibility",
      "publishedAt",
    ]),

  editorialAuthors: defineTable(editorialAuthorFieldsValidator.fields)
    .index("by_slug", ["stablePublicSlug"])
    .index("by_status", ["status"]),

  editorialAuthorLocales: defineTable(
    editorialAuthorLocaleFieldsValidator.fields,
  )
    .index("by_author_and_locale", ["authorId", "locale"])
    .index("by_locale", ["locale"]),

  editorialContributors: defineTable(editorialContributorFieldsValidator.fields)
    .index("by_content_locale", ["contentLocaleId"])
    .index("by_author", ["authorId"])
    .index("by_content_locale_and_role", ["contentLocaleId", "role"])
    .index("by_content_locale_author_and_role", [
      "contentLocaleId",
      "authorId",
      "role",
    ]),

  editorialSources: defineTable(editorialSourceFieldsValidator.fields).index(
    "by_content_locale_and_sort_order",
    ["contentLocaleId", "sortOrder"],
  ),

  editorialEntityRelations: defineTable(
    editorialEntityRelationFieldsValidator.fields,
  )
    .index("by_content", ["contentId"])
    .index("by_target_key", ["targetKey"])
    .index("by_content_and_target_key", ["contentId", "targetKey"])
    .index("by_content_and_relation_type", ["contentId", "relationType"]),

  editorialDiscoveryLinks: defineTable(
    editorialDiscoveryLinkFieldsValidator.fields,
  )
    .index("by_content_and_sort_order", ["contentId", "sortOrder"])
    .index("by_content_and_key", ["contentId", "relationKey"])
    .index("by_target_city", ["target.cityId"])
    .index("by_target_specialty", ["target.specialtyId"])
    .index("by_target_service", ["target.serviceId"])
    .index("by_target_equipment_type", ["target.equipmentTypeId"]),

  editorialRelatedContents: defineTable(
    editorialRelatedContentFieldsValidator.fields,
  )
    .index("by_content_and_sort_order", ["contentId", "sortOrder"])
    .index("by_related", ["relatedContentId"])
    .index("by_content_and_related", ["contentId", "relatedContentId"]),

  // Step 11.3 — Internal Editorial Studio security boundary. A SEPARATE
  // authorization domain from Country Administration: an active internal team
  // membership plus editorial capabilities gate `/studio`, and neither
  // platform_owner nor any admin permission grants access. Membership is
  // provisioned only through the env-gated internal bootstrap.
  internalTeamMembers: defineTable(internalTeamMemberFieldsValidator.fields)
    .index("by_country_user", ["countryUserId"])
    .index("by_status", ["status"]),

  internalTeamPermissions: defineTable(
    internalTeamPermissionFieldsValidator.fields,
  )
    .index("by_member", ["memberId"])
    .index("by_member_and_permission", ["memberId", "permissionKey"]),

  // Step 10.1 — private Provider CRM leads. Discriminated union on targetType
  // guarantees exactly one Provider target. Provider-scoped indexes back the
  // authenticated list reads; the requester index backs a future authenticated
  // visitor history (Step 10.2+).
  leads: defineTable(leadDocumentValidator)
    // `spamHidden` follows the scope fields so default lists and counts skip
    // hidden Leads through the index; it is undefined for visible Leads.
    .index("by_visibility_and_created", ["spamHidden", "createdAt"])
    .index("by_visibility_status_and_created", ["spamHidden", "status", "createdAt"])
    .index("by_visibility_target_type_and_created", ["spamHidden", "targetType", "createdAt"])
    .index("by_visibility_target_type_status_and_created", ["spamHidden", "targetType", "status", "createdAt"])
    .index("by_visibility_city_and_created", ["spamHidden", "cityId", "createdAt"])
    .index("by_city_and_created", ["cityId", "createdAt"])
    .index("by_spam_state_and_created", ["spamState", "createdAt"])
    .index("by_professional_visibility_and_created", ["professionalId", "spamHidden", "createdAt"])
    .index("by_professional_visibility_status_and_created", [
      "professionalId",
      "spamHidden",
      "status",
      "createdAt",
    ])
    // Professional team assignment: "Assigned to me" and "Unassigned" inbox scopes.
    .index("by_professional_visibility_assignee_and_created", [
      "professionalId",
      "spamHidden",
      "assignment.memberId",
      "createdAt",
    ])
    .index("by_professional_visibility_status_assignee_and_created", [
      "professionalId",
      "spamHidden",
      "status",
      "assignment.memberId",
      "createdAt",
    ])
    .index("by_company_visibility_and_created", ["companyId", "spamHidden", "createdAt"])
    .index("by_company_visibility_status_and_created", [
      "companyId",
      "spamHidden",
      "status",
      "createdAt",
    ])
    .index("by_company_visibility_assignee_and_created", ["companyId", "spamHidden", "assignment.memberId", "createdAt"])
    .index("by_company_visibility_status_assignee_and_created", [
      "companyId",
      "spamHidden",
      "status",
      "assignment.memberId",
      "createdAt",
    ])
    .index("by_requester_and_created", ["requesterCountryUserId", "createdAt"])
    // Data-rights requests from visitors who were not signed in.
    .index("by_contact_email_and_created", ["contactEmailNormalized", "createdAt"])
    // Lead retention sweep (S21).
    .index("by_last_activity", ["lastActivityAt"])
    .searchIndex("search_contact_name", {
      searchField: "contactName",
      filterFields: ["professionalId", "companyId", "status", "assignment.memberId", "spamHidden"],
    }),

  leadSpamEvents: defineTable(leadSpamEventDocumentValidator)
    .index("by_lead_and_created", ["leadId", "createdAt"]),

  leadStatusEvents: defineTable(leadStatusEventDocumentValidator)
    .index("by_lead_and_created_at", ["leadId", "createdAt"]),

  leadActivityEvents: defineTable(leadActivityDocumentValidator)
    .index("by_lead_and_created_at", ["leadId", "createdAt"]),

  leadNotes: defineTable(leadNoteDocumentValidator)
    .index("by_lead_and_created_at", ["leadId", "createdAt"]),

  leadFollowUps: defineTable(leadFollowUpDocumentValidator)
    .index("by_lead_cancelled_completed_due_date_schedule_at",
      ["leadId", "cancelledAt", "completedAt", "dueDate", "scheduleAt"])
    .index("by_provider_cancelled_completed_schedule_at",
      ["provider.kind", "provider.id", "cancelledAt", "completedAt", "scheduleAt"])
    // Sales members' reminders card: their assigned Leads only.
    .index("by_provider_assignee_cancelled_completed_schedule_at",
      ["provider.kind", "provider.id", "assigneeMemberId", "cancelledAt", "completedAt", "scheduleAt"])
    // Daily reminder digest: every open follow-up due by the end of the day.
    .index("by_cancelled_completed_schedule_at", ["cancelledAt", "completedAt", "scheduleAt"]),

  // Daily follow-up digest being assembled: one row per recipient and day,
  // deleted once its email is scheduled. Holds counts and Lead ids only.
  leadFollowUpDigests: defineTable({
    digestDate: v.string(),
    countryUserId: v.id("countryUsers"),
    dueCount: v.number(),
    overdueCount: v.number(),
    leads: v.array(v.object({
      kind: v.union(v.literal("professional"), v.literal("company")),
      slug: v.string(),
      leadId: v.id("leads"),
    })),
  }).index("by_date_and_user", ["digestDate", "countryUserId"]),

  // Step 10.2 anti-abuse — kept separate from the canonical Lead record.
  // Fixed-window counters keyed by account, target, or a digest (sender network,
  // confirmation address). Expired rows are deleted hourly.
  leadRateLimits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]).index("by_window_start", ["windowStart"]),

  // Idempotency: a client-generated submission token dedups double-submits and
  // network retries into a single Lead.
  leadSubmissionTokens: defineTable({
    token: v.string(),
    leadId: v.id("leads"),
    createdAt: v.number(),
  }).index("by_token", ["token"]),
});
