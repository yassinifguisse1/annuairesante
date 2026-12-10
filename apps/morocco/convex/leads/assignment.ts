import { v } from "convex/values";

import { mutation, query } from "../_generated/server";
import { MAXIMUM_COMPANY_MEMBERS } from "../companies/helpers";
import { companyMemberRoleValidator } from "../companies/validators";
import { appendLeadActivity, getCompanyAssigneeActivityName } from "./activity";
import { reassignOpenLeadFollowUps } from "./followUps";
import {
  leadError,
  requireCompanyLead,
  requireCompanyLeadAccess,
  resolveCompanyLeadMember,
} from "./helpers";
import { companyLeadAssignmentValidator } from "./validators";

export const listCompanyLeadAssignees = query({
  args: { companyId: v.id("companies") },
  returns: v.array(v.object({
    memberId: v.id("companyMembers"),
    displayName: v.string(),
    role: companyMemberRoleValidator,
  })),
  handler: async (ctx, { companyId }) => {
    await requireCompanyLeadAccess(ctx, companyId, true);
    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", companyId).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_MEMBERS);
    const candidates = await Promise.all(
      memberships.map((membership) => resolveCompanyLeadMember(ctx, companyId, membership)),
    );
    return candidates.filter((candidate) => candidate !== null);
  },
});

export const setCompanyLeadAssignee = mutation({
  args: {
    companyId: v.id("companies"),
    leadId: v.id("leads"),
    memberId: companyLeadAssignmentValidator.fields.memberId,
    expectedRevision: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { companyId, leadId, memberId, expectedRevision }) => {
    const access = await requireCompanyLeadAccess(ctx, companyId, true);
    const lead = await requireCompanyLead(ctx, access, leadId);
    const revision = lead.assignment?.revision ?? 0;
    if (revision !== expectedRevision) {
      leadError("LEAD_ASSIGNMENT_CHANGED", "The Lead assignment has already changed.");
    }

    let nextAssigneeName: string | undefined;
    if (memberId !== null) {
      const membership = await ctx.db.get("companyMembers", memberId);
      const candidate = await resolveCompanyLeadMember(ctx, companyId, membership);
      if (candidate === null) {
        leadError("LEAD_ASSIGNEE_UNAVAILABLE", "Choose an eligible active member of this Company.");
      }
      nextAssigneeName = candidate.displayName;
    }
    const previous = lead.assignment?.memberId ?? null;
    if (previous === memberId) return;

    const previousAssigneeName = await getCompanyAssigneeActivityName(ctx, companyId, previous ?? undefined);
    const now = Date.now();
    await ctx.db.patch("leads", leadId, {
      assignment: { memberId, revision: revision + 1 },
      updatedAt: now,
    });
    await reassignOpenLeadFollowUps(ctx, leadId, memberId);
    const kind = previous === null ? "lead_assigned" : memberId === null ? "lead_unassigned" : "lead_reassigned";
    await appendLeadActivity(ctx, leadId, access.countryUser, kind, now, {
      ...(previous === null ? {} : { fromAssigneeCompanyMemberId: previous }),
      ...(memberId === null ? {} : { toAssigneeCompanyMemberId: memberId }),
      ...(previousAssigneeName === null ? {} : { fromAssigneeDisplayName: previousAssigneeName }),
      ...(nextAssigneeName === undefined ? {} : { toAssigneeDisplayName: nextAssigneeName }),
    });
  },
});
