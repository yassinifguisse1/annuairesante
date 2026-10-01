import { v, type Infer } from "convex/values";

import { companyMemberRoleValidator } from "../companies/validators";
import { leadStatusValidator } from "./status";

export const COMPANY_LEAD_ASSIGNABLE_ROLES = [
  "owner",
  "manager",
  "sales",
] as const;

export const companyLeadAccessScopeValidator = v.union(
  v.literal("company_wide"),
  v.literal("assigned_only"),
);
export type CompanyLeadAccessScope = Infer<
  typeof companyLeadAccessScopeValidator
>;

export const companyLeadAssignmentDocumentValidator = v.object({
  companyId: v.id("companies"),
  leadId: v.id("leads"),
  assigneeCompanyMemberId: v.id("companyMembers"),
  assignedByCountryUserId: v.id("countryUsers"),
  // Read-model fields used only to keep Sales Inbox/Pipeline pagination indexed.
  // Status changes update `leadStatus` without touching this row's concurrency
  // token; Lead creation time is immutable.
  leadStatus: leadStatusValidator,
  leadCreatedAt: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const companyLeadAssigneeValidator = v.object({
  membershipId: v.id("companyMembers"),
  displayName: v.string(),
  role: companyMemberRoleValidator,
});
export type CompanyLeadAssignee = Infer<typeof companyLeadAssigneeValidator>;

export const companyLeadAssignmentDtoValidator = v.object({
  assignee: companyLeadAssigneeValidator,
  updatedAt: v.number(),
});
export type CompanyLeadAssignmentDto = Infer<
  typeof companyLeadAssignmentDtoValidator
>;

export const companyLeadAssignmentMutationResultValidator = v.object({
  outcome: v.union(
    v.literal("assigned"),
    v.literal("reassigned"),
    v.literal("unassigned"),
    v.literal("unchanged"),
  ),
});
