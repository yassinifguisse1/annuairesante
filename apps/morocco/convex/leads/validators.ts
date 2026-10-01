import { v, type Infer } from "convex/values";
import { companyMemberRoleValidator } from "../companies/validators";
import {
  companyLeadAccessScopeValidator,
  companyLeadAssignmentDtoValidator,
} from "./assignmentValidators";
import { leadStatusValidator } from "./status";

export {
  DEFAULT_LEAD_STATUS,
  LEAD_STATUSES,
  leadStatusValidator,
  type LeadStatus,
} from "./status";

/**
 * Lead domain validators (Step 10.1).
 *
 * A Lead is a private customer request directed at exactly one Provider target —
 * a Professional OR a Company, never both and never neither. The stored document
 * is a discriminated union on `targetType`, so the exactly-one-target invariant
 * is enforced by the schema itself: it is impossible to persist a Lead that
 * carries both a `professionalId` and a `companyId`, or carries neither.
 *
 * Lead contact data is PRIVATE operational data and must never appear in any
 * public projection (profiles, cards, directory, discovery, sitemap, metadata,
 * JSON-LD).
 */

export const leadTargetTypeValidator = v.union(
  v.literal("professional"),
  v.literal("company"),
);
export type LeadTargetType = Infer<typeof leadTargetTypeValidator>;

/**
 * Where a Lead originated. Bounded enum aligned with the Step 9 public route
 * surface; `other` is the safe catch-all. This is attribution only and never
 * implies a Provider capability.
 */
export const leadSourceValidator = v.union(
  v.literal("professional_profile"),
  v.literal("company_profile"),
  v.literal("professional_directory"),
  v.literal("company_directory"),
  v.literal("home_care_service"),
  v.literal("medical_equipment"),
  v.literal("city"),
  v.literal("other"),
);
export type LeadSource = Infer<typeof leadSourceValidator>;

export const LEAD_SOURCES: readonly LeadSource[] = [
  "professional_profile",
  "company_profile",
  "professional_directory",
  "company_directory",
  "home_care_service",
  "medical_equipment",
  "city",
  "other",
] as const;

// Fields shared by both target variants. `contactEmailNormalized` is reserved
// (kept separate from the submitted display value) for future duplicate/spam
// detection in Step 10.2; Step 10.1 never writes it.
const leadSharedFields = {
  requesterCountryUserId: v.optional(v.id("countryUsers")),
  contactName: v.string(),
  contactEmail: v.optional(v.string()),
  contactEmailNormalized: v.optional(v.string()),
  contactPhone: v.optional(v.string()),
  message: v.string(),
  source: leadSourceValidator,
  sourcePath: v.optional(v.string()),
  serviceId: v.optional(v.id("services")),
  equipmentTypeId: v.optional(v.id("equipmentTypes")),
  cityId: v.optional(v.id("cities")),
  status: leadStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
};

export const leadDocumentValidator = v.union(
  v.object({
    targetType: v.literal("professional"),
    professionalId: v.id("professionals"),
    ...leadSharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    ...leadSharedFields,
  }),
);
export type LeadDocument = Infer<typeof leadDocumentValidator>;

const leadCatalogRefValidator = v.object({
  slug: v.string(),
  name: v.union(v.string(), v.null()),
});

/**
 * Private Provider CRM projection. Deliberately narrow: it carries Lead
 * operational data only. It never exposes `requesterCountryUserId` (only the
 * derived `requesterIsAuthenticated` presence fact), auth identity, memberships,
 * roles, permissions, claims, verification, or `contactEmailNormalized`.
 */
export const leadDtoValidator = v.object({
  id: v.id("leads"),
  targetType: leadTargetTypeValidator,
  provider: v.object({
    slug: v.string(),
    displayName: v.string(),
  }),
  contactName: v.string(),
  contactEmail: v.union(v.string(), v.null()),
  contactPhone: v.union(v.string(), v.null()),
  message: v.string(),
  source: leadSourceValidator,
  sourcePath: v.union(v.string(), v.null()),
  context: v.object({
    service: v.union(leadCatalogRefValidator, v.null()),
    equipmentType: v.union(leadCatalogRefValidator, v.null()),
    city: v.union(leadCatalogRefValidator, v.null()),
  }),
  requesterIsAuthenticated: v.boolean(),
  status: leadStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
});
export type LeadDto = Infer<typeof leadDtoValidator>;

export const companyLeadDtoValidator = leadDtoValidator.extend({
  assignment: v.union(companyLeadAssignmentDtoValidator, v.null()),
});
export type CompanyLeadDto = Infer<typeof companyLeadDtoValidator>;

/** Narrow route context for the private Professional Lead workspace. */
export const professionalLeadContextValidator = v.object({
  professionalId: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
});

/** Narrow route context for the private Company Lead workspace. */
export const companyLeadContextValidator = v.object({
  companyId: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  membershipRole: companyMemberRoleValidator,
  accessScope: companyLeadAccessScopeValidator,
});

/**
 * Step 10.4 — private status-transition history. One event per genuine status
 * change, written atomically with the Lead patch. The target is a discriminated
 * union mirroring `leads`, so a Professional event can never point at a Company.
 * `actorCountryUserId` is the server-resolved CountryUser; `authSubject` is never
 * stored. Same-status updates are no-ops and create no event.
 */
export const leadStatusEventDocumentValidator = v.union(
  v.object({
    targetType: v.literal("professional"),
    professionalId: v.id("professionals"),
    leadId: v.id("leads"),
    fromStatus: leadStatusValidator,
    toStatus: leadStatusValidator,
    actorCountryUserId: v.id("countryUsers"),
    createdAt: v.number(),
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    leadId: v.id("leads"),
    fromStatus: leadStatusValidator,
    toStatus: leadStatusValidator,
    actorCountryUserId: v.id("countryUsers"),
    createdAt: v.number(),
  }),
);
export type LeadStatusEventDocument = Infer<
  typeof leadStatusEventDocumentValidator
>;

/** Result of a Lead status mutation: applied, or an idempotent same-status no-op. */
export const leadStatusUpdateResultValidator = v.object({
  outcome: v.union(v.literal("updated"), v.literal("unchanged")),
});
