/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminAnalytics_aggregates from "../adminAnalytics/aggregates.js";
import type * as adminAnalytics_backfill from "../adminAnalytics/backfill.js";
import type * as adminAnalytics_functions from "../adminAnalytics/functions.js";
import type * as adminAnalytics_queries from "../adminAnalytics/queries.js";
import type * as adminAnalytics_time from "../adminAnalytics/time.js";
import type * as adminAnalytics_validators from "../adminAnalytics/validators.js";
import type * as adminProviders_helpers from "../adminProviders/helpers.js";
import type * as adminProviders_queries from "../adminProviders/queries.js";
import type * as adminProviders_validators from "../adminProviders/validators.js";
import type * as affiliations_helpers from "../affiliations/helpers.js";
import type * as affiliations_mutations from "../affiliations/mutations.js";
import type * as affiliations_queries from "../affiliations/queries.js";
import type * as affiliations_validators from "../affiliations/validators.js";
import type * as auth from "../auth.js";
import type * as authorization_admin from "../authorization/admin.js";
import type * as authorization_catalog from "../authorization/catalog.js";
import type * as authorization_helpers from "../authorization/helpers.js";
import type * as authorization_queries from "../authorization/queries.js";
import type * as authorization_seed from "../authorization/seed.js";
import type * as authorization_validators from "../authorization/validators.js";
import type * as claims_helpers from "../claims/helpers.js";
import type * as claims_mutations from "../claims/mutations.js";
import type * as claims_queries from "../claims/queries.js";
import type * as claims_validators from "../claims/validators.js";
import type * as companies_branches from "../companies/branches.js";
import type * as companies_contacts from "../companies/contacts.js";
import type * as companies_coverage from "../companies/coverage.js";
import type * as companies_equipment from "../companies/equipment.js";
import type * as companies_helpers from "../companies/helpers.js";
import type * as companies_mutations from "../companies/mutations.js";
import type * as companies_present from "../companies/present.js";
import type * as companies_queries from "../companies/queries.js";
import type * as companies_relations from "../companies/relations.js";
import type * as companies_selfService from "../companies/selfService.js";
import type * as companies_validators from "../companies/validators.js";
import type * as devQa from "../devQa.js";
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
import type * as geography_seed from "../geography/seed.js";
import type * as geography_validators from "../geography/validators.js";
import type * as http from "../http.js";
import type * as leads_adminQueries from "../leads/adminQueries.js";
import type * as leads_adminValidators from "../leads/adminValidators.js";
import type * as leads_assignmentHelpers from "../leads/assignmentHelpers.js";
import type * as leads_assignmentMutations from "../leads/assignmentMutations.js";
import type * as leads_assignmentQueries from "../leads/assignmentQueries.js";
import type * as leads_assignmentValidators from "../leads/assignmentValidators.js";
import type * as leads_crmHelpers from "../leads/crmHelpers.js";
import type * as leads_crmMutations from "../leads/crmMutations.js";
import type * as leads_crmQueries from "../leads/crmQueries.js";
import type * as leads_crmValidators from "../leads/crmValidators.js";
import type * as leads_helpers from "../leads/helpers.js";
import type * as leads_mutations from "../leads/mutations.js";
import type * as leads_present from "../leads/present.js";
import type * as leads_queries from "../leads/queries.js";
import type * as leads_status from "../leads/status.js";
import type * as leads_submission from "../leads/submission.js";
import type * as leads_validators from "../leads/validators.js";
import type * as localization from "../localization.js";
import type * as localizationAudit from "../localizationAudit.js";
import type * as professionals_contacts from "../professionals/contacts.js";
import type * as professionals_coverage from "../professionals/coverage.js";
import type * as professionals_data_reviewed from "../professionals/data/reviewed.js";
import type * as professionals_helpers from "../professionals/helpers.js";
import type * as professionals_mutations from "../professionals/mutations.js";
import type * as professionals_present from "../professionals/present.js";
import type * as professionals_queries from "../professionals/queries.js";
import type * as professionals_relations from "../professionals/relations.js";
import type * as professionals_seed from "../professionals/seed.js";
import type * as professionals_selfService from "../professionals/selfService.js";
import type * as professionals_validators from "../professionals/validators.js";
import type * as providers_contactValidation from "../providers/contactValidation.js";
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
import type * as users_helpers from "../users/helpers.js";
import type * as users_migrations from "../users/migrations.js";
import type * as users_mutations from "../users/mutations.js";
import type * as users_present from "../users/present.js";
import type * as users_queries from "../users/queries.js";
import type * as users_validators from "../users/validators.js";
import type * as verification_actions from "../verification/actions.js";
import type * as verification_helpers from "../verification/helpers.js";
import type * as verification_internal from "../verification/internal.js";
import type * as verification_mutations from "../verification/mutations.js";
import type * as verification_queries from "../verification/queries.js";
import type * as verification_validators from "../verification/validators.js";
import type * as workspace_postLoginDestination from "../workspace/postLoginDestination.js";
import type * as workspace_queries from "../workspace/queries.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "adminAnalytics/aggregates": typeof adminAnalytics_aggregates;
  "adminAnalytics/backfill": typeof adminAnalytics_backfill;
  "adminAnalytics/functions": typeof adminAnalytics_functions;
  "adminAnalytics/queries": typeof adminAnalytics_queries;
  "adminAnalytics/time": typeof adminAnalytics_time;
  "adminAnalytics/validators": typeof adminAnalytics_validators;
  "adminProviders/helpers": typeof adminProviders_helpers;
  "adminProviders/queries": typeof adminProviders_queries;
  "adminProviders/validators": typeof adminProviders_validators;
  "affiliations/helpers": typeof affiliations_helpers;
  "affiliations/mutations": typeof affiliations_mutations;
  "affiliations/queries": typeof affiliations_queries;
  "affiliations/validators": typeof affiliations_validators;
  auth: typeof auth;
  "authorization/admin": typeof authorization_admin;
  "authorization/catalog": typeof authorization_catalog;
  "authorization/helpers": typeof authorization_helpers;
  "authorization/queries": typeof authorization_queries;
  "authorization/seed": typeof authorization_seed;
  "authorization/validators": typeof authorization_validators;
  "claims/helpers": typeof claims_helpers;
  "claims/mutations": typeof claims_mutations;
  "claims/queries": typeof claims_queries;
  "claims/validators": typeof claims_validators;
  "companies/branches": typeof companies_branches;
  "companies/contacts": typeof companies_contacts;
  "companies/coverage": typeof companies_coverage;
  "companies/equipment": typeof companies_equipment;
  "companies/helpers": typeof companies_helpers;
  "companies/mutations": typeof companies_mutations;
  "companies/present": typeof companies_present;
  "companies/queries": typeof companies_queries;
  "companies/relations": typeof companies_relations;
  "companies/selfService": typeof companies_selfService;
  "companies/validators": typeof companies_validators;
  devQa: typeof devQa;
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
  "geography/seed": typeof geography_seed;
  "geography/validators": typeof geography_validators;
  http: typeof http;
  "leads/adminQueries": typeof leads_adminQueries;
  "leads/adminValidators": typeof leads_adminValidators;
  "leads/assignmentHelpers": typeof leads_assignmentHelpers;
  "leads/assignmentMutations": typeof leads_assignmentMutations;
  "leads/assignmentQueries": typeof leads_assignmentQueries;
  "leads/assignmentValidators": typeof leads_assignmentValidators;
  "leads/crmHelpers": typeof leads_crmHelpers;
  "leads/crmMutations": typeof leads_crmMutations;
  "leads/crmQueries": typeof leads_crmQueries;
  "leads/crmValidators": typeof leads_crmValidators;
  "leads/helpers": typeof leads_helpers;
  "leads/mutations": typeof leads_mutations;
  "leads/present": typeof leads_present;
  "leads/queries": typeof leads_queries;
  "leads/status": typeof leads_status;
  "leads/submission": typeof leads_submission;
  "leads/validators": typeof leads_validators;
  localization: typeof localization;
  localizationAudit: typeof localizationAudit;
  "professionals/contacts": typeof professionals_contacts;
  "professionals/coverage": typeof professionals_coverage;
  "professionals/data/reviewed": typeof professionals_data_reviewed;
  "professionals/helpers": typeof professionals_helpers;
  "professionals/mutations": typeof professionals_mutations;
  "professionals/present": typeof professionals_present;
  "professionals/queries": typeof professionals_queries;
  "professionals/relations": typeof professionals_relations;
  "professionals/seed": typeof professionals_seed;
  "professionals/selfService": typeof professionals_selfService;
  "professionals/validators": typeof professionals_validators;
  "providers/contactValidation": typeof providers_contactValidation;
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
  "users/helpers": typeof users_helpers;
  "users/migrations": typeof users_migrations;
  "users/mutations": typeof users_mutations;
  "users/present": typeof users_present;
  "users/queries": typeof users_queries;
  "users/validators": typeof users_validators;
  "verification/actions": typeof verification_actions;
  "verification/helpers": typeof verification_helpers;
  "verification/internal": typeof verification_internal;
  "verification/mutations": typeof verification_mutations;
  "verification/queries": typeof verification_queries;
  "verification/validators": typeof verification_validators;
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

export declare const components: {
  professionalsCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"professionalsCurrent">;
  professionalCreation: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"professionalCreation">;
  companiesCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"companiesCurrent">;
  companyCreation: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"companyCreation">;
  leadsCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"leadsCurrent">;
  leadCreation: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"leadCreation">;
  professionalClaimsCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"professionalClaimsCurrent">;
  companyClaimsCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"companyClaimsCurrent">;
  professionalVerificationCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"professionalVerificationCurrent">;
  companyVerificationCurrent: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"companyVerificationCurrent">;
};
