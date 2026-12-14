import { v, type Infer } from "convex/values";

import { publicProfileImageValidator } from "../listingMedia/validators";
import { appLocaleValidator } from "../localization";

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

export const leadProviderValidator = v.union(
  v.object({ kind: v.literal("professional"), id: v.id("professionals") }),
  v.object({ kind: v.literal("company"), id: v.id("companies") }),
);
export type LeadProviderRef = Infer<typeof leadProviderValidator>;


/** Stable, language-neutral CRM lifecycle. Translated labels live in UI catalogs later. */
export const leadStatusValidator = v.union(
  v.literal("new"),
  v.literal("contacted"),
  v.literal("qualified"),
  v.literal("in_progress"),
  v.literal("won"),
  v.literal("lost"),
);
export type LeadStatus = Infer<typeof leadStatusValidator>;

export const LEAD_STATUSES: readonly LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "in_progress",
  "won",
  "lost",
] as const;

export const DEFAULT_LEAD_STATUS: LeadStatus = "new";

export const leadStatusEventFields = {
  leadId: v.id("leads"),
  previousStatus: leadStatusValidator,
  status: leadStatusValidator,
  actorDisplayName: v.string(),
  actorCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
};

export const leadStatusEventDtoValidator = v.object({
  id: v.id("leadStatusEvents"),
  previousStatus: leadStatusEventFields.previousStatus,
  status: leadStatusEventFields.status,
  actorDisplayName: v.union(v.string(), v.null()),
  createdAt: leadStatusEventFields.createdAt,
});


/**
 * Where a Lead originated. Bounded enum aligned with the Step 9 public route
 * surface plus manual CRM entries (`manual_phone`, `manual_walk_in`); `other`
 * is the safe catch-all. This is attribution only and never implies a Provider
 * capability.
 */
export const manualLeadSourceValidator = v.union(
  v.literal("manual_phone"),
  v.literal("manual_walk_in"),
);
export type ManualLeadSource = Infer<typeof manualLeadSourceValidator>;

export const MANUAL_LEAD_SOURCES: readonly ManualLeadSource[] = [
  "manual_phone",
  "manual_walk_in",
] as const;

export const leadSourceValidator = v.union(
  v.literal("professional_profile"),
  v.literal("company_profile"),
  v.literal("professional_directory"),
  v.literal("company_directory"),
  v.literal("home_care_service"),
  v.literal("medical_equipment"),
  v.literal("city"),
  v.literal("manual_phone"),
  v.literal("manual_walk_in"),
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
  "manual_phone",
  "manual_walk_in",
  "other",
] as const;

/** Splits Company Leads into requests about equipment and everything else. */
export const leadSubjectValidator = v.union(v.literal("equipment"), v.literal("other"));
export type LeadSubject = Infer<typeof leadSubjectValidator>;

export const LEAD_NOTE_MAX_LENGTH = 2_000;

export const leadNoteFields = {
  leadId: v.id("leads"),
  body: v.string(),
  authorCountryUserId: v.id("countryUsers"),
  authorDisplayName: v.union(v.string(), v.null()),
  createdAt: v.number(),
  updatedAt: v.number(),
  revision: v.number(),
};

export const leadNoteDtoValidator = v.object({
  id: v.id("leadNotes"),
  body: leadNoteFields.body,
  authorDisplayName: leadNoteFields.authorDisplayName,
  createdAt: leadNoteFields.createdAt,
  updatedAt: leadNoteFields.updatedAt,
  revision: leadNoteFields.revision,
  /** The caller wrote the note. */
  canEdit: v.boolean(),
  /** The caller wrote the note, or is an owner or manager. */
  canDelete: v.boolean(),
});
export type LeadNoteDto = Infer<typeof leadNoteDtoValidator>;

export const leadFollowUpFields = {
  leadId: v.id("leads"),
  dueDate: v.string(),
  dueAt: v.optional(v.number()),
  // scheduleAt also indexes earlier date-only reminders at the end of their due day.
  scheduleAt: v.optional(v.number()),
  provider: v.optional(leadProviderValidator),
  /** Company Lead assignee at scheduling or reassignment; scopes Sales members' reminders. */
  assigneeMemberId: v.optional(v.id("companyMembers")),
  title: v.optional(v.string()),
  description: v.optional(v.string()),
  completedAt: v.union(v.number(), v.null()),
  cancelledAt: v.optional(v.number()),
  revision: v.number(),
  legacy: v.optional(v.object({
    dueAt: v.number(),
    description: v.optional(v.string()),
    createdByCountryUserId: v.id("countryUsers"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })),
};

export const leadFollowUpDtoValidator = v.object({
  id: v.id("leadFollowUps"),
  dueDate: leadFollowUpFields.dueDate,
  dueAt: leadFollowUpFields.dueAt,
  title: leadFollowUpFields.title,
  completedAt: leadFollowUpFields.completedAt,
  revision: leadFollowUpFields.revision,
  description: v.optional(v.string()),
});
export type LeadFollowUpDto = Infer<typeof leadFollowUpDtoValidator>;
export const nextLeadFollowUpValidator = leadFollowUpDtoValidator.pick("id", "title", "dueDate", "dueAt");
export type NextLeadFollowUp = Infer<typeof nextLeadFollowUpValidator>;
export const LEAD_FOLLOW_UP_TITLE_MAX_LENGTH = 120;
export const LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH = 500;

// Earlier CRM records include the Provider on every child record.
const legacyProfessionalTarget = {
  targetType: v.literal("professional"),
  professionalId: v.id("professionals"),
};
const legacyCompanyTarget = {
  targetType: v.literal("company"),
  companyId: v.id("companies"),
};
const legacyStatusEventFields = {
  leadId: leadStatusEventFields.leadId,
  actorCountryUserId: leadStatusEventFields.actorCountryUserId,
  createdAt: leadStatusEventFields.createdAt,
  fromStatus: leadStatusValidator,
  toStatus: leadStatusValidator,
};
const legacyNoteFields = {
  leadId: leadNoteFields.leadId,
  content: v.string(),
  createdByCountryUserId: leadNoteFields.authorCountryUserId,
  createdAt: leadNoteFields.createdAt,
  updatedAt: leadNoteFields.updatedAt,
};
const legacyFollowUpFields = {
  leadId: leadFollowUpFields.leadId,
  ...leadFollowUpFields.legacy.fields,
  status: v.union(v.literal("scheduled"), v.literal("completed"), v.literal("cancelled")),
  completedAt: v.optional(v.number()),
  cancelledAt: v.optional(v.number()),
};

export const leadStatusEventDocumentValidator = v.union(
  v.object(leadStatusEventFields),
  v.object({ ...legacyProfessionalTarget, ...legacyStatusEventFields }),
  v.object({ ...legacyCompanyTarget, ...legacyStatusEventFields }),
);
export const leadNoteDocumentValidator = v.union(
  v.object(leadNoteFields),
  v.object({ ...legacyProfessionalTarget, ...legacyNoteFields }),
  v.object({ ...legacyCompanyTarget, ...legacyNoteFields }),
);
export const leadFollowUpDocumentValidator = v.union(
  v.object(leadFollowUpFields),
  v.object({ ...legacyProfessionalTarget, ...legacyFollowUpFields }),
  v.object({ ...legacyCompanyTarget, ...legacyFollowUpFields }),
);

// Preserve the checkpoint's activity kinds and record shape alongside new
// entries. Projections never include note text, follow-up descriptions or IDs
// for the people involved.
export const leadActivityKindValidator = v.union(
  v.literal("note_created"), v.literal("note_updated"), v.literal("note_deleted"),
  v.literal("follow_up_scheduled"), v.literal("follow_up_edited"),
  v.literal("follow_up_rescheduled"), v.literal("follow_up_completed"),
  v.literal("follow_up_cancelled"),
  v.literal("lead_assigned"), v.literal("lead_reassigned"), v.literal("lead_unassigned"),
);
export type LeadActivityKind = Infer<typeof leadActivityKindValidator>;

const leadActivityFields = {
  leadId: v.id("leads"),
  kind: leadActivityKindValidator,
  actorCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
  dueAt: v.optional(v.number()),
};

const legacyAssignmentFields = {
  fromAssigneeCompanyMemberId: v.optional(v.id("companyMembers")),
  toAssigneeCompanyMemberId: v.optional(v.id("companyMembers")),
};

export const leadActivityDocumentValidator = v.union(
  v.object({
    ...leadActivityFields,
    ...legacyAssignmentFields,
    actorDisplayName: v.string(),
    fromAssigneeDisplayName: v.optional(v.string()),
    toAssigneeDisplayName: v.optional(v.string()),
  }),
  v.object({ ...legacyProfessionalTarget, ...leadActivityFields }),
  v.object({ ...legacyCompanyTarget, ...leadActivityFields, ...legacyAssignmentFields }),
);

export const leadActivityDtoValidator = v.object({
  id: v.id("leadActivityEvents"),
  kind: leadActivityKindValidator,
  actorDisplayName: v.union(v.string(), v.null()),
  fromAssigneeDisplayName: v.union(v.string(), v.null()),
  toAssigneeDisplayName: v.union(v.string(), v.null()),
  createdAt: v.number(),
  dueAt: v.union(v.number(), v.null()),
});
export type LeadActivityDto = Infer<typeof leadActivityDtoValidator>;

// Fields shared by both target variants. `contactEmailNormalized` is reserved
// (kept separate from the submitted display value) for future duplicate/spam
// detection in Step 10.2; Step 10.1 never writes it.
export const leadSpamStateValidator = v.union(v.literal("suspected"), v.literal("spam"), v.literal("not_spam"));
export const leadSpamSignalValidator = v.union(v.literal("honeypot"), v.literal("links"), v.literal("high_volume"));
export const leadSpamFilterValidator = v.union(v.literal("clean"), v.literal("suspected"), v.literal("spam"));

export const leadSpamEventDocumentValidator = v.object({
  leadId: v.id("leads"),
  action: v.union(v.literal("flagged_suspected"), v.literal("marked_spam"), v.literal("marked_not_spam")),
  signals: v.optional(v.array(leadSpamSignalValidator)),
  reason: v.optional(v.string()),
  actorCountryUserId: v.optional(v.id("countryUsers")),
  createdAt: v.number(),
});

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
  /** The Company Equipment item whose page the request was sent from, or picked for a manual Lead. */
  companyEquipmentId: v.optional(v.id("companyEquipment")),
  /** Its own name at that time, kept when the Company renames or removes it. */
  equipmentName: v.optional(v.string()),
  cityId: v.optional(v.id("cities")),
  status: leadStatusValidator,
  /** Set only while the Lead is hidden from its Provider (confirmed spam, or a honeypot hit). */
  spamHidden: v.optional(v.literal(true)),
  spamState: v.optional(leadSpamStateValidator),
  spamSignals: v.optional(v.array(leadSpamSignalValidator)),
  /** Page language at submission; picks the language of the visitor's confirmation email. */
  contactLocale: v.optional(appLocaleValidator),
  /**
   * Last Provider or visitor activity (submission, status, spam decision,
   * note, follow-up, assignment). Lead retention counts from it. Absent only
   * on Leads written before retention; `backfillLeadLastActivity` sets it.
   */
  lastActivityAt: v.optional(v.number()),
  createdAt: v.number(),
  updatedAt: v.number(),
};

const companyLeadMemberIdValidator = v.id("companyMembers");

export const companyLeadAssignmentScopeValidator = v.union(
  v.literal("all"), v.literal("mine"), v.literal("unassigned"),
);
export type CompanyLeadAssignmentScope = Infer<typeof companyLeadAssignmentScopeValidator>;
/** Inbox assignment scopes; the same values apply to Professional and Company Leads. */
export const leadAssignmentScopeValidator = companyLeadAssignmentScopeValidator;
export type LeadAssignmentScope = CompanyLeadAssignmentScope;

export const companyLeadAssignmentValidator = v.object({
  memberId: v.union(companyLeadMemberIdValidator, v.null()),
  revision: v.number(),
});

const professionalLeadMemberIdValidator = v.id("professionalMembers");

/** A Professional Lead's assignee: one member of that Professional's team. */
export const professionalLeadAssignmentValidator = v.object({
  memberId: v.union(professionalLeadMemberIdValidator, v.null()),
  revision: v.number(),
});

/** A Lead assignee ID: a Company or a Professional membership. */
export type LeadAssigneeMemberId =
  | Infer<typeof companyLeadMemberIdValidator>
  | Infer<typeof professionalLeadMemberIdValidator>;

const leadAssigneeValidator = v.union(
  v.object({
    status: v.literal("active"),
    memberId: v.union(companyLeadMemberIdValidator, professionalLeadMemberIdValidator),
    displayName: v.string(),
  }),
  v.object({ status: v.literal("inactive") }),
  v.null(),
);

const leadAssignmentDtoValidator = v.object({
  assignee: leadAssigneeValidator,
  revision: companyLeadAssignmentValidator.fields.revision,
});
export type LeadAssignmentDto = Infer<typeof leadAssignmentDtoValidator>;

export const leadDocumentValidator = v.union(
  v.object({
    targetType: v.literal("professional"),
    professionalId: v.id("professionals"),
    assignment: v.optional(professionalLeadAssignmentValidator),
    ...leadSharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    assignment: v.optional(companyLeadAssignmentValidator),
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
    /** The requested item. `productSlug` and `image` are null once it is removed. */
    product: v.union(
      v.object({
        name: v.union(v.string(), v.null()),
        productSlug: v.union(v.string(), v.null()),
        image: v.union(publicProfileImageValidator, v.null()),
      }),
      v.null(),
    ),
  }),
  requesterIsAuthenticated: v.boolean(),
  assignment: v.optional(leadAssignmentDtoValidator),
  nextFollowUp: v.optional(nextLeadFollowUpValidator),
  status: leadStatusValidator,
  /** Provider-facing spam review: automatic signals and the Provider's decision. */
  spam: v.object({
    state: v.union(leadSpamStateValidator, v.null()),
    signals: v.array(leadSpamSignalValidator),
    hidden: v.boolean(),
  }),
  createdAt: v.number(),
  updatedAt: v.number(),
});
export type LeadDto = Infer<typeof leadDtoValidator>;

/** Narrow route context for the private Professional Lead workspace. */
export const professionalLeadContextValidator = v.object({
  professionalId: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  /**
   * Assignment is offered once the team has another member who can work Leads.
   * Every member with Lead access may assign; a solo practice sees no assignee UI.
   */
  canAssign: v.boolean(),
});

/** Narrow route context for the private Company Lead workspace. */
export const companyLeadContextValidator = v.object({
  companyId: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  canAssign: v.boolean(),
});
