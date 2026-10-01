import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { findCompanyMembership } from "../companies/helpers";
import { findMembership } from "../professionals/helpers";
import { requireActiveCountryUser } from "../users/helpers";

type DatabaseCtx = QueryCtx | MutationCtx;
type ProfessionalLeadDocument = Extract<
  Doc<"leads">,
  { targetType: "professional" }
>;
export type CompanyLeadDocument = Extract<
  Doc<"leads">,
  { targetType: "company" }
>;

/** Bounded page size for Provider Lead lists. */
export const MAXIMUM_LEAD_PAGE_SIZE = 24;

export function leadError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

/**
 * A single generic denial for any unauthorized Lead access. Using one code for
 * "not a member" avoids leaking whether a given Provider exists.
 */
function forbidden(): never {
  leadError("FORBIDDEN", "You do not have access to these leads.");
}

/**
 * Roles that may read/manage Provider CRM leads in Step 10.1.
 *
 * Professional memberships are only ever `owner` or `manager`. Company
 * `sales` is handled separately by assignment-aware access; `staff` remains
 * excluded without weakening cross-Provider isolation.
 */
export function isLeadManagerRole(role: string): boolean {
  return role === "owner" || role === "manager";
}

export function isCompanyLeadSalesRole(role: string): boolean {
  return role === "sales";
}

export type ProfessionalLeadAccess = {
  countryUser: Doc<"countryUsers">;
  professional: Doc<"professionals">;
  membership: Doc<"professionalMembers">;
};

/**
 * Authorize the caller for a Professional's leads via an ACTIVE owner/manager
 * membership only. Global Admin capability never grants Provider CRM access, so
 * a Professional owner who is also an Admin is still authorized through their
 * membership (never demoted by Admin state), and an Admin without a membership
 * is denied. Existence of the Professional is never revealed to a non-member.
 */
export async function requireProfessionalLeadAccess(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
): Promise<ProfessionalLeadAccess> {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findMembership(ctx, professionalId, countryUser._id);
  if (
    membership === null ||
    membership.status !== "active" ||
    !isLeadManagerRole(membership.role)
  ) {
    forbidden();
  }
  const professional = await ctx.db.get("professionals", professionalId);
  if (professional === null) forbidden();
  return { countryUser, professional, membership };
}

export type CompanyLeadAccess = {
  countryUser: Doc<"countryUsers">;
  company: Doc<"companies">;
  membership: Doc<"companyMembers">;
  scope: "company_wide" | "assigned_only";
};

/**
 * Resolve the Company's CRM workspace scope from the caller's ACTIVE Company
 * membership. Owners/managers receive Company-wide CRM; Sales receives an
 * assigned-only scope; Staff is denied. Admin capability never grants access.
 */
export async function requireCompanyLeadWorkspaceAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
): Promise<CompanyLeadAccess> {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findCompanyMembership(
    ctx,
    companyId,
    countryUser._id,
  );
  if (
    membership === null ||
    membership.status !== "active" ||
    (!isLeadManagerRole(membership.role) &&
      !isCompanyLeadSalesRole(membership.role))
  ) {
    forbidden();
  }
  const company = await ctx.db.get("companies", companyId);
  if (company === null) forbidden();
  return {
    countryUser,
    company,
    membership,
    scope: isLeadManagerRole(membership.role)
      ? "company_wide"
      : "assigned_only",
  };
}

/** Assignment management remains owner/manager-only and membership-derived. */
export async function requireCompanyLeadManagerAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
): Promise<CompanyLeadAccess & { scope: "company_wide" }> {
  const access = await requireCompanyLeadWorkspaceAccess(ctx, companyId);
  if (access.scope !== "company_wide") forbidden();
  return { ...access, scope: "company_wide" };
}

/**
 * Load a Lead that must belong to the given Professional target. Returns the
 * same `LEAD_NOT_FOUND` for a missing Lead, a Company-target Lead, or a Lead
 * owned by a different Professional, so an authorized caller cannot use it as an
 * oracle for other Providers' leads.
 */
export async function requireProfessionalLead(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  leadId: Id<"leads">,
): Promise<ProfessionalLeadDocument> {
  const lead = await ctx.db.get("leads", leadId);
  if (
    lead === null ||
    lead.targetType !== "professional" ||
    lead.professionalId !== professionalId
  ) {
    leadError("LEAD_NOT_FOUND", "Lead was not found.");
  }
  return lead;
}

export async function requireCompanyLead(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  leadId: Id<"leads">,
): Promise<CompanyLeadDocument> {
  const lead = await ctx.db.get("leads", leadId);
  if (
    lead === null ||
    lead.targetType !== "company" ||
    lead.companyId !== companyId
  ) {
    leadError("LEAD_NOT_FOUND", "Lead was not found.");
  }
  return lead;
}

/**
 * Authorize one exact Company Lead. Owners/managers retain Company-wide access;
 * Sales must be the currently assigned active membership. Missing, cross-target,
 * cross-Company, unassigned, or another Sales member's Lead all use the same
 * LEAD_NOT_FOUND result so IDs cannot become an existence oracle.
 */
export async function requireCompanyLeadAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  leadId: Id<"leads">,
): Promise<CompanyLeadAccess & { lead: CompanyLeadDocument }> {
  const access = await requireCompanyLeadWorkspaceAccess(ctx, companyId);
  const lead = await requireCompanyLead(ctx, companyId, leadId);
  if (access.scope === "assigned_only") {
    const assignment = await ctx.db
      .query("companyLeadAssignments")
      .withIndex("by_company_and_lead", (index) =>
        index.eq("companyId", companyId).eq("leadId", leadId),
      )
      .unique();
    if (
      assignment === null ||
      assignment.assigneeCompanyMemberId !== access.membership._id
    ) {
      leadError("LEAD_NOT_FOUND", "Lead was not found.");
    }
  }
  return { ...access, lead };
}

/**
 * Apply a CRM status change with optimistic concurrency, writing the Lead patch
 * and exactly one status event in the same transaction.
 *
 * - Same-status requests are an idempotent no-op: no patch, no event.
 * - A stale `expectedUpdatedAt` (someone else changed the Lead first) is
 *   rejected with `LEAD_STALE` and never silently overwrites.
 * - The destination status is already validated by the mutation arg validator.
 * - The event target mirrors the Lead's discriminated target, so a Professional
 *   event can never point at a Company. `actorCountryUserId` is the
 *   server-resolved caller; no client-supplied actor or `authSubject` is stored.
 */
export async function commitLeadStatusChange(
  ctx: MutationCtx,
  lead: Doc<"leads">,
  actorCountryUserId: Id<"countryUsers">,
  newStatus: Doc<"leads">["status"],
  expectedUpdatedAt: number,
): Promise<"updated" | "unchanged"> {
  if (lead.status === newStatus) return "unchanged";
  if (lead.updatedAt !== expectedUpdatedAt) {
    leadError(
      "LEAD_STALE",
      "This lead was updated by someone else. Refreshing the latest status.",
    );
  }
  const now = Date.now();
  const fromStatus = lead.status;
  await ctx.db.patch("leads", lead._id, { status: newStatus, updatedAt: now });
  if (lead.targetType === "company") {
    const assignment = await ctx.db
      .query("companyLeadAssignments")
      .withIndex("by_company_and_lead", (index) =>
        index.eq("companyId", lead.companyId).eq("leadId", lead._id),
      )
      .unique();
    if (assignment !== null) {
      // Keep Sales Pipeline's indexed status read model in sync without
      // changing the independent assignment concurrency token.
      await ctx.db.patch("companyLeadAssignments", assignment._id, {
        leadStatus: newStatus,
      });
    }
  }
  const base = {
    leadId: lead._id,
    fromStatus,
    toStatus: newStatus,
    actorCountryUserId,
    createdAt: now,
  } as const;
  if (lead.targetType === "professional") {
    await ctx.db.insert("leadStatusEvents", {
      targetType: "professional",
      professionalId: lead.professionalId,
      ...base,
    });
  } else {
    await ctx.db.insert("leadStatusEvents", {
      targetType: "company",
      companyId: lead.companyId,
      ...base,
    });
  }
  return "updated";
}

export function assertLeadPageSize(paginationOpts: { numItems: number }) {
  if (
    !Number.isSafeInteger(paginationOpts.numItems) ||
    paginationOpts.numItems < 1 ||
    paginationOpts.numItems > MAXIMUM_LEAD_PAGE_SIZE
  ) {
    leadError(
      "INVALID_LEAD_PAGE_SIZE",
      `Lead pages must request between 1 and ${MAXIMUM_LEAD_PAGE_SIZE} items.`,
    );
  }
}
