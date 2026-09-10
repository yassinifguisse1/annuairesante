import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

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
  equipmentTypeFieldsValidator,
  professionSpecialtyFieldsValidator,
  serviceFieldsValidator,
} from "./taxonomies/validators";
import {
  languageFieldsValidator,
  professionalContactMethodFieldsValidator,
  professionalFieldsValidator,
  professionalLanguageFieldsValidator,
  professionalLocationFieldsValidator,
  professionalMemberFieldsValidator,
  professionalProfessionFieldsValidator,
  professionalServiceAreaFieldsValidator,
  professionalServiceFieldsValidator,
  professionalSpecialtyFieldsValidator,
} from "./professionals/validators";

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
    .index("by_auth_user", ["authUserId"]),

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
    .index("by_invitation_and_permission", [
      "invitationId",
      "permissionId",
    ])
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

  professions: defineTable(canonicalTaxonomyFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  specialties: defineTable(canonicalTaxonomyFieldsValidator.fields)
    .index("by_key", ["key"])
    .index("by_slug", ["slug"])
    .index("by_status", ["status"]),

  professionSpecialties: defineTable(
    professionSpecialtyFieldsValidator.fields,
  )
    .index("by_profession", ["professionId"])
    .index("by_specialty", ["specialtyId"])
    .index("by_profession_and_specialty", [
      "professionId",
      "specialtyId",
    ])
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
    .index("by_profile_status", ["profileStatus"])
    .index("by_profile_status_and_updated", ["profileStatus", "updatedAt"]),

  professionalMembers: defineTable(professionalMemberFieldsValidator.fields)
    .index("by_user", ["countryUserId"])
    .index("by_professional", ["professionalId"])
    .index("by_professional_and_user", ["professionalId", "countryUserId"])
    .index("by_professional_and_role", ["professionalId", "role"])
    .index("by_professional_and_status", ["professionalId", "status"])
    .index("by_user_and_status", ["countryUserId", "status"]),

  professionalProfessions: defineTable(
    professionalProfessionFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_profession", ["professionId"])
    .index("by_professional_and_profession", [
      "professionalId",
      "professionId",
    ])
    .index("by_profession_and_status", ["professionId", "status"])
    .index("by_professional_and_status", ["professionalId", "status"]),

  professionalSpecialties: defineTable(
    professionalSpecialtyFieldsValidator.fields,
  )
    .index("by_professional", ["professionalId"])
    .index("by_specialty", ["specialtyId"])
    .index("by_profession", ["professionId"])
    .index("by_professional_and_specialty", [
      "professionalId",
      "specialtyId",
    ])
    .index("by_specialty_and_status", ["specialtyId", "status"])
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
});
