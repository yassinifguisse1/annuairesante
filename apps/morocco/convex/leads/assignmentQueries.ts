import { v } from "convex/values";

import { query } from "../_generated/server";
import {
  findCompanyLeadAssignment,
  listEligibleCompanyLeadAssignees,
  presentCompanyLeadAssignment,
} from "./assignmentHelpers";
import {
  companyLeadAssigneeValidator,
  companyLeadAssignmentDtoValidator,
} from "./assignmentValidators";
import {
  requireCompanyLeadAccess,
  requireCompanyLeadManagerAccess,
} from "./helpers";

export const getCompanyLeadAssignment = query({
  args: { companyId: v.id("companies"), leadId: v.id("leads") },
  returns: v.union(companyLeadAssignmentDtoValidator, v.null()),
  handler: async (ctx, args) => {
    await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const assignment = await findCompanyLeadAssignment(
      ctx,
      args.companyId,
      args.leadId,
    );
    return await presentCompanyLeadAssignment(ctx, assignment);
  },
});

export const listEligibleCompanyLeadAssignmentMembers = query({
  args: { companyId: v.id("companies") },
  returns: v.array(companyLeadAssigneeValidator),
  handler: async (ctx, args) => {
    await requireCompanyLeadManagerAccess(ctx, args.companyId);
    return await listEligibleCompanyLeadAssignees(ctx, args.companyId);
  },
});
