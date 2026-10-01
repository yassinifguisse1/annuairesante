import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { query } from "../_generated/server";
import {
  requireCompanyLeadAccess,
  requireProfessionalLead,
  requireProfessionalLeadAccess,
} from "./helpers";
import { assertCrmPageSize, crmActor } from "./crmHelpers";
import {
  leadActivityDtoValidator,
  leadFollowUpDtoValidator,
  leadNoteDtoValidator,
  leadStatusActivityDtoValidator,
} from "./crmValidators";

function presentNote(
  row: Doc<"leadNotes">,
  currentCountryUserId: Id<"countryUsers">,
) {
  return {
    id: row._id,
    content: row.content,
    actor: crmActor(row.createdByCountryUserId, currentCountryUserId),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function presentFollowUp(
  row: Doc<"leadFollowUps">,
  currentCountryUserId: Id<"countryUsers">,
) {
  return {
    id: row._id,
    dueAt: row.dueAt,
    description: row.description ?? null,
    status: row.status,
    actor: crmActor(row.createdByCountryUserId, currentCountryUserId),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt ?? null,
    cancelledAt: row.cancelledAt ?? null,
  };
}

function presentActivity(
  row: Doc<"leadActivityEvents">,
  currentCountryUserId: Id<"countryUsers">,
  assignees: Map<
    Id<"companyMembers">,
    { displayName: string; role: Doc<"companyMembers">["role"] }
  >,
) {
  const fromAssigneeCompanyMemberId =
    row.kind === "lead_reassigned" || row.kind === "lead_unassigned"
      ? row.fromAssigneeCompanyMemberId
      : null;
  const toAssigneeCompanyMemberId =
    row.kind === "lead_assigned" || row.kind === "lead_reassigned"
      ? row.toAssigneeCompanyMemberId
      : null;
  return {
    id: `activity:${row._id}`,
    kind: row.kind,
    actor: crmActor(row.actorCountryUserId, currentCountryUserId),
    dueAt:
      row.kind === "lead_assigned" ||
      row.kind === "lead_reassigned" ||
      row.kind === "lead_unassigned"
        ? null
        : (row.dueAt ?? null),
    fromAssignee:
      fromAssigneeCompanyMemberId === null
        ? null
        : (assignees.get(fromAssigneeCompanyMemberId) ?? null),
    toAssignee:
      toAssigneeCompanyMemberId === null
        ? null
        : (assignees.get(toAssigneeCompanyMemberId) ?? null),
    createdAt: row.createdAt,
  };
}

async function loadActivityAssignees(
  ctx: QueryCtx,
  rows: readonly Doc<"leadActivityEvents">[],
) {
  const ids = new Set<Id<"companyMembers">>();
  for (const row of rows) {
    if (row.kind === "lead_reassigned" || row.kind === "lead_unassigned") {
      ids.add(row.fromAssigneeCompanyMemberId);
    }
    if (row.kind === "lead_assigned" || row.kind === "lead_reassigned") {
      ids.add(row.toAssigneeCompanyMemberId);
    }
  }
  const pairs = await Promise.all(
    [...ids].map(async (membershipId) => {
      const membership = await ctx.db.get("companyMembers", membershipId);
      if (membership === null) return null;
      const countryUser = await ctx.db.get(
        "countryUsers",
        membership.countryUserId,
      );
      return countryUser === null
        ? null
        : ([
            membershipId,
            { displayName: countryUser.displayName, role: membership.role },
          ] as const);
    }),
  );
  return new Map(pairs.filter((pair) => pair !== null));
}

function presentStatusActivity(
  row: Doc<"leadStatusEvents">,
  currentCountryUserId: Id<"countryUsers">,
) {
  return {
    id: `status:${row._id}`,
    kind: "status_changed" as const,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    actor: crmActor(row.actorCountryUserId, currentCountryUserId),
    createdAt: row.createdAt,
  };
}

const professionalListArgs = {
  professionalId: v.id("professionals"),
  leadId: v.id("leads"),
  paginationOpts: paginationOptsValidator,
};
const companyListArgs = {
  companyId: v.id("companies"),
  leadId: v.id("leads"),
  paginationOpts: paginationOptsValidator,
};

export const listProfessionalLeadNotes = query({
  args: professionalListArgs,
  returns: paginationResultValidator(leadNoteDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const result = await ctx.db
      .query("leadNotes")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map((row) => presentNote(row, countryUser._id)) };
  },
});

export const listCompanyLeadNotes = query({
  args: companyListArgs,
  returns: paginationResultValidator(leadNoteDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const result = await ctx.db
      .query("leadNotes")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map((row) => presentNote(row, countryUser._id)) };
  },
});

export const listProfessionalLeadFollowUps = query({
  args: professionalListArgs,
  returns: paginationResultValidator(leadFollowUpDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const result = await ctx.db
      .query("leadFollowUps")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map((row) => presentFollowUp(row, countryUser._id)) };
  },
});

export const listCompanyLeadFollowUps = query({
  args: companyListArgs,
  returns: paginationResultValidator(leadFollowUpDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const result = await ctx.db
      .query("leadFollowUps")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map((row) => presentFollowUp(row, countryUser._id)) };
  },
});

export const getProfessionalNextLeadFollowUp = query({
  args: { professionalId: v.id("professionals"), leadId: v.id("leads") },
  returns: v.union(leadFollowUpDtoValidator, v.null()),
  handler: async (ctx, args) => {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const row = await ctx.db
      .query("leadFollowUps")
      .withIndex("by_lead_status_and_due", (index) =>
        index.eq("leadId", args.leadId).eq("status", "scheduled"),
      )
      .order("asc")
      .first();
    return row === null ? null : presentFollowUp(row, countryUser._id);
  },
});

export const getCompanyNextLeadFollowUp = query({
  args: { companyId: v.id("companies"), leadId: v.id("leads") },
  returns: v.union(leadFollowUpDtoValidator, v.null()),
  handler: async (ctx, args) => {
    const { countryUser } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const row = await ctx.db
      .query("leadFollowUps")
      .withIndex("by_lead_status_and_due", (index) =>
        index.eq("leadId", args.leadId).eq("status", "scheduled"),
      )
      .order("asc")
      .first();
    return row === null ? null : presentFollowUp(row, countryUser._id);
  },
});

export const listProfessionalLeadActivity = query({
  args: professionalListArgs,
  returns: paginationResultValidator(leadActivityDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const result = await ctx.db
      .query("leadActivityEvents")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: result.page.map((row) =>
        presentActivity(row, countryUser._id, new Map()),
      ),
    };
  },
});

export const listCompanyLeadActivity = query({
  args: companyListArgs,
  returns: paginationResultValidator(leadActivityDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const result = await ctx.db
      .query("leadActivityEvents")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    const assignees = await loadActivityAssignees(ctx, result.page);
    return {
      ...result,
      page: result.page.map((row) =>
        presentActivity(row, countryUser._id, assignees),
      ),
    };
  },
});

export const listProfessionalLeadStatusActivity = query({
  args: professionalListArgs,
  returns: paginationResultValidator(leadStatusActivityDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireProfessionalLeadAccess(ctx, args.professionalId);
    await requireProfessionalLead(ctx, args.professionalId, args.leadId);
    const result = await ctx.db
      .query("leadStatusEvents")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map((row) => presentStatusActivity(row, countryUser._id)) };
  },
});

export const listCompanyLeadStatusActivity = query({
  args: companyListArgs,
  returns: paginationResultValidator(leadStatusActivityDtoValidator),
  handler: async (ctx, args) => {
    assertCrmPageSize(args.paginationOpts);
    const { countryUser } = await requireCompanyLeadAccess(ctx, args.companyId, args.leadId);
    const result = await ctx.db
      .query("leadStatusEvents")
      .withIndex("by_lead_and_created", (index) => index.eq("leadId", args.leadId))
      .order("desc")
      .paginate(args.paginationOpts);
    return { ...result, page: result.page.map((row) => presentStatusActivity(row, countryUser._id)) };
  },
});
