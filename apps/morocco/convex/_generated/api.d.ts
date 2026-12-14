/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts_dataDeletion from "../accounts/dataDeletion.js";
import type * as accounts_helpers from "../accounts/helpers.js";
import type * as accounts_queries from "../accounts/queries.js";
import type * as accounts_suspension from "../accounts/suspension.js";
import type * as accounts_validators from "../accounts/validators.js";
import type * as adminOverview_queries from "../adminOverview/queries.js";
import type * as affiliations_helpers from "../affiliations/helpers.js";
import type * as affiliations_mutations from "../affiliations/mutations.js";
import type * as affiliations_queries from "../affiliations/queries.js";
import type * as affiliations_search from "../affiliations/search.js";
import type * as affiliations_validators from "../affiliations/validators.js";
import type * as auth from "../auth.js";
import type * as authorization_accountSeparation from "../authorization/accountSeparation.js";
import type * as authorization_admin from "../authorization/admin.js";
import type * as authorization_audit from "../authorization/audit.js";
import type * as authorization_catalog from "../authorization/catalog.js";
import type * as authorization_helpers from "../authorization/helpers.js";
import type * as authorization_queries from "../authorization/queries.js";
import type * as authorization_seed from "../authorization/seed.js";
import type * as authorization_validators from "../authorization/validators.js";
import type * as catalogs_sync from "../catalogs/sync.js";
import type * as claims_helpers from "../claims/helpers.js";
import type * as claims_mutations from "../claims/mutations.js";
import type * as claims_publicClaimability from "../claims/publicClaimability.js";
import type * as claims_queries from "../claims/queries.js";
import type * as claims_validators from "../claims/validators.js";
import type * as companies_branches from "../companies/branches.js";
import type * as companies_contacts from "../companies/contacts.js";
import type * as companies_coverage from "../companies/coverage.js";
import type * as companies_customRoles from "../companies/customRoles.js";
import type * as companies_equipment from "../companies/equipment.js";
import type * as companies_equipmentHelpers from "../companies/equipmentHelpers.js";
import type * as companies_equipmentImages from "../companies/equipmentImages.js";
import type * as companies_equipmentSearch from "../companies/equipmentSearch.js";
import type * as companies_equipmentValidators from "../companies/equipmentValidators.js";
import type * as companies_helpers from "../companies/helpers.js";
import type * as companies_invitations from "../companies/invitations.js";
import type * as companies_listingControl from "../companies/listingControl.js";
import type * as companies_mutations from "../companies/mutations.js";
import type * as companies_present from "../companies/present.js";
import type * as companies_publicationReview from "../companies/publicationReview.js";
import type * as companies_queries from "../companies/queries.js";
import type * as companies_relations from "../companies/relations.js";
import type * as companies_selfService from "../companies/selfService.js";
import type * as companies_team from "../companies/team.js";
import type * as companies_validators from "../companies/validators.js";
import type * as crons from "../crons.js";
import type * as devQaStep9 from "../devQaStep9.js";
import type * as editorial_helpers from "../editorial/helpers.js";
import type * as editorial_internalMutations from "../editorial/internalMutations.js";
import type * as editorial_migration from "../editorial/migration.js";
import type * as editorial_publicValidators from "../editorial/publicValidators.js";
import type * as editorial_queries from "../editorial/queries.js";
import type * as editorial_validators from "../editorial/validators.js";
import type * as geography_data_reviewed from "../geography/data/reviewed.js";
import type * as geography_helpers from "../geography/helpers.js";
import type * as geography_mutations from "../geography/mutations.js";
import type * as geography_queries from "../geography/queries.js";
import type * as geography_references from "../geography/references.js";
import type * as geography_seed from "../geography/seed.js";
import type * as geography_validators from "../geography/validators.js";
import type * as http from "../http.js";
import type * as leads_activity from "../leads/activity.js";
import type * as leads_adminQueries from "../leads/adminQueries.js";
import type * as leads_adminValidators from "../leads/adminValidators.js";
import type * as leads_assignment from "../leads/assignment.js";
import type * as leads_availability from "../leads/availability.js";
import type * as leads_bulk from "../leads/bulk.js";
import type * as leads_equipment from "../leads/equipment.js";
import type * as leads_export from "../leads/export.js";
import type * as leads_followUpAlerts from "../leads/followUpAlerts.js";
import type * as leads_followUps from "../leads/followUps.js";
import type * as leads_helpers from "../leads/helpers.js";
import type * as leads_manual from "../leads/manual.js";
import type * as leads_mutations from "../leads/mutations.js";
import type * as leads_notes from "../leads/notes.js";
import type * as leads_present from "../leads/present.js";
import type * as leads_queries from "../leads/queries.js";
import type * as leads_recipients from "../leads/recipients.js";
import type * as leads_reminders from "../leads/reminders.js";
import type * as leads_retention from "../leads/retention.js";
import type * as leads_spam from "../leads/spam.js";
import type * as leads_submission from "../leads/submission.js";
import type * as leads_validators from "../leads/validators.js";
import type * as listingImports_helpers from "../listingImports/helpers.js";
import type * as listingImports_mutations from "../listingImports/mutations.js";
import type * as listingImports_queries from "../listingImports/queries.js";
import type * as listingImports_validators from "../listingImports/validators.js";
import type * as listingMedia_actions from "../listingMedia/actions.js";
import type * as listingMedia_helpers from "../listingMedia/helpers.js";
import type * as listingMedia_internal from "../listingMedia/internal.js";
import type * as listingMedia_mutations from "../listingMedia/mutations.js";
import type * as listingMedia_queries from "../listingMedia/queries.js";
import type * as listingMedia_validators from "../listingMedia/validators.js";
import type * as listingQuality_queries from "../listingQuality/queries.js";
import type * as listingQuality_refresh from "../listingQuality/refresh.js";
import type * as listingQuality_trackedMutation from "../listingQuality/trackedMutation.js";
import type * as listingQuality_validators from "../listingQuality/validators.js";
import type * as listingRequests_actions from "../listingRequests/actions.js";
import type * as listingRequests_helpers from "../listingRequests/helpers.js";
import type * as listingRequests_mutations from "../listingRequests/mutations.js";
import type * as listingRequests_queries from "../listingRequests/queries.js";
import type * as listingRequests_validators from "../listingRequests/validators.js";
import type * as localization from "../localization.js";
import type * as localizationAudit from "../localizationAudit.js";
import type * as notifications_copy from "../notifications/copy.js";
import type * as notifications_delivery from "../notifications/delivery.js";
import type * as notifications_validators from "../notifications/validators.js";
import type * as openingHours_helpers from "../openingHours/helpers.js";
import type * as openingHours_mutations from "../openingHours/mutations.js";
import type * as openingHours_queries from "../openingHours/queries.js";
import type * as openingHours_validators from "../openingHours/validators.js";
import type * as professionals_contacts from "../professionals/contacts.js";
import type * as professionals_coverage from "../professionals/coverage.js";
import type * as professionals_customAttributes from "../professionals/customAttributes.js";
import type * as professionals_data_reviewed from "../professionals/data/reviewed.js";
import type * as professionals_helpers from "../professionals/helpers.js";
import type * as professionals_invitations from "../professionals/invitations.js";
import type * as professionals_listingControl from "../professionals/listingControl.js";
import type * as professionals_mutations from "../professionals/mutations.js";
import type * as professionals_present from "../professionals/present.js";
import type * as professionals_primaryActions from "../professionals/primaryActions.js";
import type * as professionals_queries from "../professionals/queries.js";
import type * as professionals_relations from "../professionals/relations.js";
import type * as professionals_seed from "../professionals/seed.js";
import type * as professionals_selfService from "../professionals/selfService.js";
import type * as professionals_team from "../professionals/team.js";
import type * as professionals_validators from "../professionals/validators.js";
import type * as providers_contactValidation from "../providers/contactValidation.js";
import type * as providers_deleteDraftListing from "../providers/deleteDraftListing.js";
import type * as providers_listingStatus from "../providers/listingStatus.js";
import type * as providers_memberCandidates from "../providers/memberCandidates.js";
import type * as providers_onboardingLookup from "../providers/onboardingLookup.js";
import type * as providers_permissions from "../providers/permissions.js";
import type * as providers_practical from "../providers/practical.js";
import type * as providers_practicalValidators from "../providers/practicalValidators.js";
import type * as providers_registration from "../providers/registration.js";
import type * as providers_registrationValidators from "../providers/registrationValidators.js";
import type * as providers_slug from "../providers/slug.js";
import type * as providers_validators from "../providers/validators.js";
import type * as publicDirectory_present from "../publicDirectory/present.js";
import type * as publicDirectory_queries from "../publicDirectory/queries.js";
import type * as publicDirectory_validators from "../publicDirectory/validators.js";
import type * as studio_bootstrap from "../studio/bootstrap.js";
import type * as studio_catalog from "../studio/catalog.js";
import type * as studio_helpers from "../studio/helpers.js";
import type * as studio_queries from "../studio/queries.js";
import type * as studio_validators from "../studio/validators.js";
import type * as taxonomies_data_reviewed from "../taxonomies/data/reviewed.js";
import type * as taxonomies_helpers from "../taxonomies/helpers.js";
import type * as taxonomies_mutations from "../taxonomies/mutations.js";
import type * as taxonomies_queries from "../taxonomies/queries.js";
import type * as taxonomies_seed from "../taxonomies/seed.js";
import type * as taxonomies_validators from "../taxonomies/validators.js";
import type * as users_devEmailOutbox from "../users/devEmailOutbox.js";
import type * as users_email from "../users/email.js";
import type * as users_emailCode from "../users/emailCode.js";
import type * as users_google from "../users/google.js";
import type * as users_helpers from "../users/helpers.js";
import type * as users_identity from "../users/identity.js";
import type * as users_migrations from "../users/migrations.js";
import type * as users_mutations from "../users/mutations.js";
import type * as users_present from "../users/present.js";
import type * as users_queries from "../users/queries.js";
import type * as users_validators from "../users/validators.js";
import type * as verification_actions from "../verification/actions.js";
import type * as verification_cleanup from "../verification/cleanup.js";
import type * as verification_helpers from "../verification/helpers.js";
import type * as verification_identityEdit from "../verification/identityEdit.js";
import type * as verification_internal from "../verification/internal.js";
import type * as verification_mutations from "../verification/mutations.js";
import type * as verification_queries from "../verification/queries.js";
import type * as verification_validators from "../verification/validators.js";
import type * as workspace_pending from "../workspace/pending.js";
import type * as workspace_postLoginDestination from "../workspace/postLoginDestination.js";
import type * as workspace_queries from "../workspace/queries.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "accounts/dataDeletion": typeof accounts_dataDeletion;
  "accounts/helpers": typeof accounts_helpers;
  "accounts/queries": typeof accounts_queries;
  "accounts/suspension": typeof accounts_suspension;
  "accounts/validators": typeof accounts_validators;
  "adminOverview/queries": typeof adminOverview_queries;
  "affiliations/helpers": typeof affiliations_helpers;
  "affiliations/mutations": typeof affiliations_mutations;
  "affiliations/queries": typeof affiliations_queries;
  "affiliations/search": typeof affiliations_search;
  "affiliations/validators": typeof affiliations_validators;
  auth: typeof auth;
  "authorization/accountSeparation": typeof authorization_accountSeparation;
  "authorization/admin": typeof authorization_admin;
  "authorization/audit": typeof authorization_audit;
  "authorization/catalog": typeof authorization_catalog;
  "authorization/helpers": typeof authorization_helpers;
  "authorization/queries": typeof authorization_queries;
  "authorization/seed": typeof authorization_seed;
  "authorization/validators": typeof authorization_validators;
  "catalogs/sync": typeof catalogs_sync;
  "claims/helpers": typeof claims_helpers;
  "claims/mutations": typeof claims_mutations;
  "claims/publicClaimability": typeof claims_publicClaimability;
  "claims/queries": typeof claims_queries;
  "claims/validators": typeof claims_validators;
  "companies/branches": typeof companies_branches;
  "companies/contacts": typeof companies_contacts;
  "companies/coverage": typeof companies_coverage;
  "companies/customRoles": typeof companies_customRoles;
  "companies/equipment": typeof companies_equipment;
  "companies/equipmentHelpers": typeof companies_equipmentHelpers;
  "companies/equipmentImages": typeof companies_equipmentImages;
  "companies/equipmentSearch": typeof companies_equipmentSearch;
  "companies/equipmentValidators": typeof companies_equipmentValidators;
  "companies/helpers": typeof companies_helpers;
  "companies/invitations": typeof companies_invitations;
  "companies/listingControl": typeof companies_listingControl;
  "companies/mutations": typeof companies_mutations;
  "companies/present": typeof companies_present;
  "companies/publicationReview": typeof companies_publicationReview;
  "companies/queries": typeof companies_queries;
  "companies/relations": typeof companies_relations;
  "companies/selfService": typeof companies_selfService;
  "companies/team": typeof companies_team;
  "companies/validators": typeof companies_validators;
  crons: typeof crons;
  devQaStep9: typeof devQaStep9;
  "editorial/helpers": typeof editorial_helpers;
  "editorial/internalMutations": typeof editorial_internalMutations;
  "editorial/migration": typeof editorial_migration;
  "editorial/publicValidators": typeof editorial_publicValidators;
  "editorial/queries": typeof editorial_queries;
  "editorial/validators": typeof editorial_validators;
  "geography/data/reviewed": typeof geography_data_reviewed;
  "geography/helpers": typeof geography_helpers;
  "geography/mutations": typeof geography_mutations;
  "geography/queries": typeof geography_queries;
  "geography/references": typeof geography_references;
  "geography/seed": typeof geography_seed;
  "geography/validators": typeof geography_validators;
  http: typeof http;
  "leads/activity": typeof leads_activity;
  "leads/adminQueries": typeof leads_adminQueries;
  "leads/adminValidators": typeof leads_adminValidators;
  "leads/assignment": typeof leads_assignment;
  "leads/availability": typeof leads_availability;
  "leads/bulk": typeof leads_bulk;
  "leads/equipment": typeof leads_equipment;
  "leads/export": typeof leads_export;
  "leads/followUpAlerts": typeof leads_followUpAlerts;
  "leads/followUps": typeof leads_followUps;
  "leads/helpers": typeof leads_helpers;
  "leads/manual": typeof leads_manual;
  "leads/mutations": typeof leads_mutations;
  "leads/notes": typeof leads_notes;
  "leads/present": typeof leads_present;
  "leads/queries": typeof leads_queries;
  "leads/recipients": typeof leads_recipients;
  "leads/reminders": typeof leads_reminders;
  "leads/retention": typeof leads_retention;
  "leads/spam": typeof leads_spam;
  "leads/submission": typeof leads_submission;
  "leads/validators": typeof leads_validators;
  "listingImports/helpers": typeof listingImports_helpers;
  "listingImports/mutations": typeof listingImports_mutations;
  "listingImports/queries": typeof listingImports_queries;
  "listingImports/validators": typeof listingImports_validators;
  "listingMedia/actions": typeof listingMedia_actions;
  "listingMedia/helpers": typeof listingMedia_helpers;
  "listingMedia/internal": typeof listingMedia_internal;
  "listingMedia/mutations": typeof listingMedia_mutations;
  "listingMedia/queries": typeof listingMedia_queries;
  "listingMedia/validators": typeof listingMedia_validators;
  "listingQuality/queries": typeof listingQuality_queries;
  "listingQuality/refresh": typeof listingQuality_refresh;
  "listingQuality/trackedMutation": typeof listingQuality_trackedMutation;
  "listingQuality/validators": typeof listingQuality_validators;
  "listingRequests/actions": typeof listingRequests_actions;
  "listingRequests/helpers": typeof listingRequests_helpers;
  "listingRequests/mutations": typeof listingRequests_mutations;
  "listingRequests/queries": typeof listingRequests_queries;
  "listingRequests/validators": typeof listingRequests_validators;
  localization: typeof localization;
  localizationAudit: typeof localizationAudit;
  "notifications/copy": typeof notifications_copy;
  "notifications/delivery": typeof notifications_delivery;
  "notifications/validators": typeof notifications_validators;
  "openingHours/helpers": typeof openingHours_helpers;
  "openingHours/mutations": typeof openingHours_mutations;
  "openingHours/queries": typeof openingHours_queries;
  "openingHours/validators": typeof openingHours_validators;
  "professionals/contacts": typeof professionals_contacts;
  "professionals/coverage": typeof professionals_coverage;
  "professionals/customAttributes": typeof professionals_customAttributes;
  "professionals/data/reviewed": typeof professionals_data_reviewed;
  "professionals/helpers": typeof professionals_helpers;
  "professionals/invitations": typeof professionals_invitations;
  "professionals/listingControl": typeof professionals_listingControl;
  "professionals/mutations": typeof professionals_mutations;
  "professionals/present": typeof professionals_present;
  "professionals/primaryActions": typeof professionals_primaryActions;
  "professionals/queries": typeof professionals_queries;
  "professionals/relations": typeof professionals_relations;
  "professionals/seed": typeof professionals_seed;
  "professionals/selfService": typeof professionals_selfService;
  "professionals/team": typeof professionals_team;
  "professionals/validators": typeof professionals_validators;
  "providers/contactValidation": typeof providers_contactValidation;
  "providers/deleteDraftListing": typeof providers_deleteDraftListing;
  "providers/listingStatus": typeof providers_listingStatus;
  "providers/memberCandidates": typeof providers_memberCandidates;
  "providers/onboardingLookup": typeof providers_onboardingLookup;
  "providers/permissions": typeof providers_permissions;
  "providers/practical": typeof providers_practical;
  "providers/practicalValidators": typeof providers_practicalValidators;
  "providers/registration": typeof providers_registration;
  "providers/registrationValidators": typeof providers_registrationValidators;
  "providers/slug": typeof providers_slug;
  "providers/validators": typeof providers_validators;
  "publicDirectory/present": typeof publicDirectory_present;
  "publicDirectory/queries": typeof publicDirectory_queries;
  "publicDirectory/validators": typeof publicDirectory_validators;
  "studio/bootstrap": typeof studio_bootstrap;
  "studio/catalog": typeof studio_catalog;
  "studio/helpers": typeof studio_helpers;
  "studio/queries": typeof studio_queries;
  "studio/validators": typeof studio_validators;
  "taxonomies/data/reviewed": typeof taxonomies_data_reviewed;
  "taxonomies/helpers": typeof taxonomies_helpers;
  "taxonomies/mutations": typeof taxonomies_mutations;
  "taxonomies/queries": typeof taxonomies_queries;
  "taxonomies/seed": typeof taxonomies_seed;
  "taxonomies/validators": typeof taxonomies_validators;
  "users/devEmailOutbox": typeof users_devEmailOutbox;
  "users/email": typeof users_email;
  "users/emailCode": typeof users_emailCode;
  "users/google": typeof users_google;
  "users/helpers": typeof users_helpers;
  "users/identity": typeof users_identity;
  "users/migrations": typeof users_migrations;
  "users/mutations": typeof users_mutations;
  "users/present": typeof users_present;
  "users/queries": typeof users_queries;
  "users/validators": typeof users_validators;
  "verification/actions": typeof verification_actions;
  "verification/cleanup": typeof verification_cleanup;
  "verification/helpers": typeof verification_helpers;
  "verification/identityEdit": typeof verification_identityEdit;
  "verification/internal": typeof verification_internal;
  "verification/mutations": typeof verification_mutations;
  "verification/queries": typeof verification_queries;
  "verification/validators": typeof verification_validators;
  "workspace/pending": typeof workspace_pending;
  "workspace/postLoginDestination": typeof workspace_postLoginDestination;
  "workspace/queries": typeof workspace_queries;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
