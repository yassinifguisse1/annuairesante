import { v } from "convex/values";

import { mutation } from "../_generated/server";
import {
  assertAssignmentVersion,
  findCompanyLeadAssignment,
  insertCompanyAssignmentActivity,
  requireEligibleCompanyLeadAssignee,
} from "./assignmentHelpers";
import { companyLeadAssignmentMutationResultValidator } from "./assignmentValidators";
import {
  requireCompanyLead,
  requireCompanyLeadManagerAccess,
} from "./helpers";

/**
 * Explicitly set or clear one Company Lead's current assignment. The nullable
 * expected version also protects the observed-unassigned state from stale
 * first-assignment races. Actor, timestamps, role, status and activity are all
 * resolved server-side.
 */
export const setCompanyLeadAssignment = mutation({
  args: {
    companyId: v.id("companies"),
    leadId: v.id("leads"),
    assigneeCompanyMemberId: v.union(v.id("companyMembers"), v.null()),
    expectedUpdatedAt: v.union(v.number(), v.null()),
  },
  returns: companyLeadAssignmentMutationResultValidator,
  handler: async (ctx, args) => {
    const { countryUser } = await requireCompanyLeadManagerAccess(
      ctx,
      args.companyId,
    );
    const lead = await requireCompanyLead(ctx, args.companyId, args.leadId);
    const current = await findCompanyLeadAssignment(
      ctx,
      args.companyId,
      args.leadId,
    );
    assertAssignmentVersion(current, args.expectedUpdatedAt);

    if (args.assigneeCompanyMemberId === null) {
      if (current === null) return { outcome: "unchanged" as const };
      const now = Math.max(Date.now(), current.updatedAt + 1);
      await ctx.db.delete("companyLeadAssignments", current._id);
      await insertCompanyAssignmentActivity(
        ctx,
        lead,
        countryUser._id,
        {
          kind: "lead_unassigned",
          fromAssigneeCompanyMemberId: current.assigneeCompanyMemberId,
        },
        now,
      );
      return { outcome: "unassigned" as const };
    }

    await requireEligibleCompanyLeadAssignee(
      ctx,
      args.companyId,
      args.assigneeCompanyMemberId,
    );
    if (
      current !== null &&
      current.assigneeCompanyMemberId === args.assigneeCompanyMemberId
    ) {
      return { outcome: "unchanged" as const };
    }

    const now =
      current === null
        ? Date.now()
        : Math.max(Date.now(), current.updatedAt + 1);
    if (current === null) {
      await ctx.db.insert("companyLeadAssignments", {
        companyId: args.companyId,
        leadId: lead._id,
        assigneeCompanyMemberId: args.assigneeCompanyMemberId,
        assignedByCountryUserId: countryUser._id,
        leadStatus: lead.status,
        leadCreatedAt: lead.createdAt,
        createdAt: now,
        updatedAt: now,
      });
      await insertCompanyAssignmentActivity(
        ctx,
        lead,
        countryUser._id,
        {
          kind: "lead_assigned",
          toAssigneeCompanyMemberId: args.assigneeCompanyMemberId,
        },
        now,
      );
      return { outcome: "assigned" as const };
    }

    const previousAssignee = current.assigneeCompanyMemberId;
    await ctx.db.patch("companyLeadAssignments", current._id, {
      assigneeCompanyMemberId: args.assigneeCompanyMemberId,
      assignedByCountryUserId: countryUser._id,
      updatedAt: now,
    });
    await insertCompanyAssignmentActivity(
      ctx,
      lead,
      countryUser._id,
      {
        kind: "lead_reassigned",
        fromAssigneeCompanyMemberId: previousAssignee,
        toAssigneeCompanyMemberId: args.assigneeCompanyMemberId,
      },
      now,
    );
    return { outcome: "reassigned" as const };
  },
});
