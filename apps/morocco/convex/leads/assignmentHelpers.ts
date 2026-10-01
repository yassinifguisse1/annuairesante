import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { MAXIMUM_COMPANY_MEMBERS } from "../companies/helpers";
import type { CompanyMemberRole } from "../companies/validators";
import { leadError } from "./helpers";
import type { CompanyLeadAssignmentDto } from "./assignmentValidators";

type DatabaseCtx = QueryCtx | MutationCtx;

export function isEligibleCompanyLeadAssigneeRole(
  role: CompanyMemberRole,
): boolean {
  return role === "owner" || role === "manager" || role === "sales";
}

export async function findCompanyLeadAssignment(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  leadId: Id<"leads">,
) {
  return await ctx.db
    .query("companyLeadAssignments")
    .withIndex("by_company_and_lead", (index) =>
      index.eq("companyId", companyId).eq("leadId", leadId),
    )
    .unique();
}

export async function requireEligibleCompanyLeadAssignee(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  membershipId: Id<"companyMembers">,
) {
  const membership = await ctx.db.get("companyMembers", membershipId);
  if (
    membership === null ||
    membership.companyId !== companyId ||
    membership.status !== "active" ||
    !isEligibleCompanyLeadAssigneeRole(membership.role)
  ) {
    leadError("INVALID_ASSIGNEE", "Select an eligible active Company member.");
  }
  const countryUser = await ctx.db.get(
    "countryUsers",
    membership.countryUserId,
  );
  if (countryUser === null || countryUser.status !== "active") {
    leadError("INVALID_ASSIGNEE", "Select an eligible active Company member.");
  }
  return { membership, countryUser };
}

export function assertAssignmentVersion(
  assignment: Doc<"companyLeadAssignments"> | null,
  expectedUpdatedAt: number | null,
) {
  if ((assignment?.updatedAt ?? null) !== expectedUpdatedAt) {
    leadError(
      "ASSIGNMENT_STALE",
      "This lead's assignment was updated by someone else.",
    );
  }
}

export async function presentCompanyLeadAssignment(
  ctx: DatabaseCtx,
  assignment: Doc<"companyLeadAssignments"> | null,
): Promise<CompanyLeadAssignmentDto | null> {
  if (assignment === null) return null;
  const membership = await ctx.db.get(
    "companyMembers",
    assignment.assigneeCompanyMemberId,
  );
  if (membership === null || membership.companyId !== assignment.companyId) {
    leadError("ASSIGNMENT_NOT_FOUND", "Lead assignment was not found.");
  }
  const countryUser = await ctx.db.get(
    "countryUsers",
    membership.countryUserId,
  );
  if (countryUser === null) {
    leadError("ASSIGNMENT_NOT_FOUND", "Lead assignment was not found.");
  }
  return {
    assignee: {
      membershipId: membership._id,
      displayName: countryUser.displayName,
      role: membership.role,
    },
    updatedAt: assignment.updatedAt,
  };
}

/**
 * Present a bounded page of already-loaded assignments with one cached point
 * read per distinct membership and Country User. This keeps the Sales
 * assignment-index path from turning repeated assignees into an N+1 chain.
 */
export async function presentCompanyLeadAssignmentRows(
  ctx: DatabaseCtx,
  assignments: readonly Doc<"companyLeadAssignments">[],
) {
  const membershipCache = new Map<
    Id<"companyMembers">,
    Promise<Doc<"companyMembers"> | null>
  >();
  const userCache = new Map<
    Id<"countryUsers">,
    Promise<Doc<"countryUsers"> | null>
  >();
  const result = new Map<
    Id<"companyLeadAssignments">,
    CompanyLeadAssignmentDto
  >();

  await Promise.all(
    assignments.map(async (assignment) => {
      let membershipPromise = membershipCache.get(
        assignment.assigneeCompanyMemberId,
      );
      if (membershipPromise === undefined) {
        membershipPromise = ctx.db.get(
          "companyMembers",
          assignment.assigneeCompanyMemberId,
        );
        membershipCache.set(
          assignment.assigneeCompanyMemberId,
          membershipPromise,
        );
      }
      const membership = await membershipPromise;
      if (
        membership === null ||
        membership.companyId !== assignment.companyId
      ) {
        leadError("ASSIGNMENT_NOT_FOUND", "Lead assignment was not found.");
      }
      let userPromise = userCache.get(membership.countryUserId);
      if (userPromise === undefined) {
        userPromise = ctx.db.get("countryUsers", membership.countryUserId);
        userCache.set(membership.countryUserId, userPromise);
      }
      const countryUser = await userPromise;
      if (countryUser === null) {
        leadError("ASSIGNMENT_NOT_FOUND", "Lead assignment was not found.");
      }
      result.set(assignment._id, {
        assignee: {
          membershipId: membership._id,
          displayName: countryUser.displayName,
          role: membership.role,
        },
        updatedAt: assignment.updatedAt,
      });
    }),
  );
  return result;
}

/**
 * Resolve assignment presentation for one bounded Lead page. Assignment rows
 * are looked up by their exact Company+Lead index, while membership and user
 * documents are cached by unique ID so repeated assignees never create a
 * per-card member lookup chain.
 */
export async function loadCompanyLeadAssignmentMap(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  leadIds: readonly Id<"leads">[],
) {
  const assignments = await Promise.all(
    leadIds.map((leadId) => findCompanyLeadAssignment(ctx, companyId, leadId)),
  );
  const membershipCache = new Map<
    Id<"companyMembers">,
    Promise<Doc<"companyMembers"> | null>
  >();
  const userCache = new Map<
    Id<"countryUsers">,
    Promise<Doc<"countryUsers"> | null>
  >();
  const result = new Map<Id<"leads">, CompanyLeadAssignmentDto | null>();

  await Promise.all(
    assignments.map(async (assignment, index) => {
      const leadId = leadIds[index]!;
      if (assignment === null) {
        result.set(leadId, null);
        return;
      }
      let membershipPromise = membershipCache.get(
        assignment.assigneeCompanyMemberId,
      );
      if (membershipPromise === undefined) {
        membershipPromise = ctx.db.get(
          "companyMembers",
          assignment.assigneeCompanyMemberId,
        );
        membershipCache.set(
          assignment.assigneeCompanyMemberId,
          membershipPromise,
        );
      }
      const membership = await membershipPromise;
      if (membership === null || membership.companyId !== companyId) {
        leadError("ASSIGNMENT_NOT_FOUND", "Lead assignment was not found.");
      }
      let userPromise = userCache.get(membership.countryUserId);
      if (userPromise === undefined) {
        userPromise = ctx.db.get("countryUsers", membership.countryUserId);
        userCache.set(membership.countryUserId, userPromise);
      }
      const countryUser = await userPromise;
      if (countryUser === null) {
        leadError("ASSIGNMENT_NOT_FOUND", "Lead assignment was not found.");
      }
      result.set(leadId, {
        assignee: {
          membershipId: membership._id,
          displayName: countryUser.displayName,
          role: membership.role,
        },
        updatedAt: assignment.updatedAt,
      });
    }),
  );
  return result;
}

export async function listEligibleCompanyLeadAssignees(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const memberships = await ctx.db
    .query("companyMembers")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_MEMBERS + 1);
  if (memberships.length > MAXIMUM_COMPANY_MEMBERS) {
    leadError("COMPANY_MEMBER_LIMIT", "This Company has too many memberships.");
  }
  const candidates = await Promise.all(
    memberships
      .filter((membership) =>
        isEligibleCompanyLeadAssigneeRole(membership.role),
      )
      .map(async (membership) => {
        const countryUser = await ctx.db.get(
          "countryUsers",
          membership.countryUserId,
        );
        return countryUser?.status === "active"
          ? {
              membershipId: membership._id,
              displayName: countryUser.displayName,
              role: membership.role,
            }
          : null;
      }),
  );
  return candidates
    .filter((candidate) => candidate !== null)
    .sort((left, right) =>
      left.displayName.localeCompare(right.displayName, "fr"),
    );
}

export async function insertCompanyAssignmentActivity(
  ctx: MutationCtx,
  lead: Doc<"leads"> & { targetType: "company" },
  actorCountryUserId: Id<"countryUsers">,
  event:
    | {
        kind: "lead_assigned";
        toAssigneeCompanyMemberId: Id<"companyMembers">;
      }
    | {
        kind: "lead_reassigned";
        fromAssigneeCompanyMemberId: Id<"companyMembers">;
        toAssigneeCompanyMemberId: Id<"companyMembers">;
      }
    | {
        kind: "lead_unassigned";
        fromAssigneeCompanyMemberId: Id<"companyMembers">;
      },
  createdAt: number,
) {
  await ctx.db.insert("leadActivityEvents", {
    targetType: "company",
    companyId: lead.companyId,
    leadId: lead._id,
    actorCountryUserId,
    createdAt,
    ...event,
  });
}
