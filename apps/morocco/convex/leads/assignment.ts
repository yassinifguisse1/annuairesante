import { v } from "convex/values";

import { mutation, query } from "../_generated/server";
import { MAXIMUM_COMPANY_MEMBERS } from "../companies/helpers";
import { companyMemberRoleValidator } from "../companies/validators";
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
    await requireCompanyLeadAccess(ctx, companyId);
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
    await requireCompanyLeadAccess(ctx, companyId);
    const lead = await requireCompanyLead(ctx, companyId, leadId);
    const revision = lead.assignment?.revision ?? 0;
    if (revision !== expectedRevision) {
      leadError("LEAD_ASSIGNMENT_CHANGED", "The Lead assignment has already changed.");
    }

    if (memberId !== null) {
      const membership = await ctx.db.get("companyMembers", memberId);
      if (await resolveCompanyLeadMember(ctx, companyId, membership) === null) {
        leadError("LEAD_ASSIGNEE_UNAVAILABLE", "Choose an active member of this Company.");
      }
    }
    if ((lead.assignment?.memberId ?? null) !== memberId) {
      await ctx.db.patch("leads", leadId, {
        assignment: { memberId, revision: revision + 1 },
        updatedAt: Date.now(),
      });
    }
    return null;
  },
});
