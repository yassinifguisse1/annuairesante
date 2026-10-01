import { v, type Infer } from "convex/values";

import { companyMemberRoleValidator } from "../companies/validators";
import { leadStatusValidator } from "./status";

export const LEAD_NOTE_MAX_LENGTH = 4_000;
export const LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH = 500;
export const LEAD_FOLLOW_UP_MAX_FUTURE_MS = 5 * 365 * 24 * 60 * 60 * 1_000;
export const MAXIMUM_LEAD_CRM_PAGE_SIZE = 20;

export const crmActorValidator = v.union(
  v.literal("you"),
  v.literal("workspace_member"),
);
export type CrmActor = Infer<typeof crmActorValidator>;

const noteSharedFields = {
  leadId: v.id("leads"),
  content: v.string(),
  createdByCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
  updatedAt: v.number(),
};

export const leadNoteDocumentValidator = v.union(
  v.object({
    targetType: v.literal("professional"),
    professionalId: v.id("professionals"),
    ...noteSharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    ...noteSharedFields,
  }),
);

export const leadNoteDtoValidator = v.object({
  id: v.id("leadNotes"),
  content: v.string(),
  actor: crmActorValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
});
export type LeadNoteDto = Infer<typeof leadNoteDtoValidator>;

export const leadFollowUpStatusValidator = v.union(
  v.literal("scheduled"),
  v.literal("completed"),
  v.literal("cancelled"),
);
export type LeadFollowUpStatus = Infer<typeof leadFollowUpStatusValidator>;

const followUpSharedFields = {
  leadId: v.id("leads"),
  dueAt: v.number(),
  description: v.optional(v.string()),
  status: leadFollowUpStatusValidator,
  createdByCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
  updatedAt: v.number(),
  completedAt: v.optional(v.number()),
  cancelledAt: v.optional(v.number()),
};

export const leadFollowUpDocumentValidator = v.union(
  v.object({
    targetType: v.literal("professional"),
    professionalId: v.id("professionals"),
    ...followUpSharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    ...followUpSharedFields,
  }),
);

export const leadFollowUpDtoValidator = v.object({
  id: v.id("leadFollowUps"),
  dueAt: v.number(),
  description: v.union(v.string(), v.null()),
  status: leadFollowUpStatusValidator,
  actor: crmActorValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
  completedAt: v.union(v.number(), v.null()),
  cancelledAt: v.union(v.number(), v.null()),
});
export type LeadFollowUpDto = Infer<typeof leadFollowUpDtoValidator>;

export const leadCrmItemActivityKindValidator = v.union(
  v.literal("note_created"),
  v.literal("note_updated"),
  v.literal("note_deleted"),
  v.literal("follow_up_scheduled"),
  v.literal("follow_up_rescheduled"),
  v.literal("follow_up_completed"),
  v.literal("follow_up_cancelled"),
);
export type LeadCrmItemActivityKind = Infer<
  typeof leadCrmItemActivityKindValidator
>;

export const companyLeadAssignmentActivityKindValidator = v.union(
  v.literal("lead_assigned"),
  v.literal("lead_reassigned"),
  v.literal("lead_unassigned"),
);

export const leadActivityKindValidator = v.union(
  leadCrmItemActivityKindValidator,
  companyLeadAssignmentActivityKindValidator,
);
export type LeadActivityKind = Infer<typeof leadActivityKindValidator>;

const activitySharedFields = {
  leadId: v.id("leads"),
  actorCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
};

export const leadActivityEventDocumentValidator = v.union(
  v.object({
    targetType: v.literal("professional"),
    professionalId: v.id("professionals"),
    kind: leadCrmItemActivityKindValidator,
    dueAt: v.optional(v.number()),
    ...activitySharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    kind: leadCrmItemActivityKindValidator,
    dueAt: v.optional(v.number()),
    ...activitySharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    kind: v.literal("lead_assigned"),
    toAssigneeCompanyMemberId: v.id("companyMembers"),
    ...activitySharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    kind: v.literal("lead_reassigned"),
    fromAssigneeCompanyMemberId: v.id("companyMembers"),
    toAssigneeCompanyMemberId: v.id("companyMembers"),
    ...activitySharedFields,
  }),
  v.object({
    targetType: v.literal("company"),
    companyId: v.id("companies"),
    kind: v.literal("lead_unassigned"),
    fromAssigneeCompanyMemberId: v.id("companyMembers"),
    ...activitySharedFields,
  }),
);

export const leadActivityDtoValidator = v.object({
  id: v.string(),
  kind: leadActivityKindValidator,
  actor: crmActorValidator,
  dueAt: v.union(v.number(), v.null()),
  fromAssignee: v.union(
    v.object({ displayName: v.string(), role: companyMemberRoleValidator }),
    v.null(),
  ),
  toAssignee: v.union(
    v.object({ displayName: v.string(), role: companyMemberRoleValidator }),
    v.null(),
  ),
  createdAt: v.number(),
});
export type LeadActivityDto = Infer<typeof leadActivityDtoValidator>;

export const leadStatusActivityDtoValidator = v.object({
  id: v.string(),
  kind: v.literal("status_changed"),
  fromStatus: leadStatusValidator,
  toStatus: leadStatusValidator,
  actor: crmActorValidator,
  createdAt: v.number(),
});
export type LeadStatusActivityDto = Infer<
  typeof leadStatusActivityDtoValidator
>;

export const crmMutationResultValidator = v.object({
  outcome: v.union(v.literal("created"), v.literal("updated"), v.literal("deleted"), v.literal("unchanged")),
});
