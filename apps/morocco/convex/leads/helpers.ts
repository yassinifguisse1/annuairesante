import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { findActingCompanyMembership, hasCompanyCrmAccess, presentCustomRoleName } from "../companies/helpers";
import { findActingMembership, MAXIMUM_PROFESSIONAL_MEMBERS } from "../professionals/helpers";
import {
  canManageAllCompanyLeads,
  canManageProfessionalLeads,
} from "../providers/permissions";
import { requireActiveCountryUser } from "../users/helpers";
import type { CompanyLeadAssignmentScope, LeadAssignmentScope, LeadProviderRef,
  LeadSubject,
} from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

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

export type ProfessionalLeadAccess = {
  countryUser: Doc<"countryUsers">;
  professional: Doc<"professionals">;
  membership: Doc<"professionalMembers">;
};

/**
 * Authorize the caller for a Professional's leads via an ACTIVE membership
 * holding `leads.manage` only. Global Admin capability never grants Provider
 * CRM access, and an account with administrative access never acts through a
 * membership (account separation). Existence of the Professional is never revealed.
 */
export async function requireProfessionalLeadAccess(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
): Promise<ProfessionalLeadAccess> {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findActingMembership(ctx, professionalId, countryUser._id);
  if (
    membership === null ||
    membership.status !== "active" ||
    !canManageProfessionalLeads(membership)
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
  canAssign: boolean;
};

/**
 * Active Company membership + effective CRM permissions are authoritative.
 * Members with `leads.manage` see and assign all Company leads; members with
 * `leads.assigned` only see and work leads assigned to their membership.
 */
export async function requireCompanyLeadAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  managersOnly = false,
): Promise<CompanyLeadAccess> {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findActingCompanyMembership(
    ctx,
    companyId,
    countryUser._id,
  );
  const canAssign =
    membership !== null &&
    membership.status === "active" &&
    canManageAllCompanyLeads(membership);
  const hasAccess =
    membership !== null &&
    membership.status === "active" &&
    (managersOnly ? canAssign : hasCompanyCrmAccess(membership));
  if (!hasAccess || membership === null) {
    forbidden();
  }
  const company = await ctx.db.get("companies", companyId);
  if (company === null) forbidden();
  return { countryUser, company, membership, canAssign };
}

/** An omitted scope defaults to the broadest scope the member may use. */
export function companyLeadAssigneeFilter(
  access: CompanyLeadAccess,
  scope: CompanyLeadAssignmentScope = access.canAssign ? "all" : "mine",
): Id<"companyMembers"> | null | undefined {
  if (!access.canAssign && scope !== "mine") forbidden();
  if (scope === "mine") return access.membership._id;
  return scope === "unassigned" ? null : undefined;
}

/**
 * Every Professional member with Lead access works all of that Professional's
 * Leads, so any scope is allowed; it only narrows the inbox.
 */
export function professionalLeadAssigneeFilter(
  access: ProfessionalLeadAccess,
  scope: LeadAssignmentScope = "all",
): Id<"professionalMembers"> | null | undefined {
  if (scope === "mine") return access.membership._id;
  return scope === "unassigned" ? null : undefined;
}

/** Assignee filter for either listing type: an ID, `null` for unassigned, or `undefined` for all. */
export type LeadAssigneeFilter = Id<"companyMembers"> | Id<"professionalMembers"> | null | undefined;

export function leadAssigneeFilter(
  access: ProfessionalLeadAccess | CompanyLeadAccess,
  scope?: LeadAssignmentScope,
): LeadAssigneeFilter {
  return "company" in access
    ? companyLeadAssigneeFilter(access, scope)
    : professionalLeadAssigneeFilter(access, scope);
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
): Promise<Doc<"leads">> {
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
  access: CompanyLeadAccess,
  leadId: Id<"leads">,
): Promise<Extract<Doc<"leads">, { targetType: "company" }>> {
  const lead = await ctx.db.get("leads", leadId);
  if (
    lead === null ||
    lead.targetType !== "company" ||
    lead.companyId !== access.company._id ||
    (!access.canAssign && lead.assignment?.memberId !== access.membership._id)
  ) {
    leadError("LEAD_NOT_FOUND", "Lead was not found.");
  }
  return lead;
}

export async function requireLeadProviderAccess(ctx: DatabaseCtx, provider: LeadProviderRef) {
  return provider.kind === "professional"
    ? await requireProfessionalLeadAccess(ctx, provider.id)
    : await requireCompanyLeadAccess(ctx, provider.id);
}

export async function requireProviderLead(
  ctx: DatabaseCtx,
  provider: LeadProviderRef,
  leadId: Id<"leads">,
) {
  if (provider.kind === "professional") {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, provider.id);
    return { countryUser, lead: await requireProfessionalLead(ctx, provider.id, leadId) };
  }
  const access = await requireCompanyLeadAccess(ctx, provider.id);
  return { countryUser: access.countryUser, lead: await requireCompanyLead(ctx, access, leadId) };
}

/** Like `requireProviderLead`, and says whether the caller is an owner or manager. */
export async function requireProviderLeadWithRole(
  ctx: DatabaseCtx,
  provider: LeadProviderRef,
  leadId: Id<"leads">,
) {
  if (provider.kind === "professional") {
    const { countryUser } = await requireProfessionalLeadAccess(ctx, provider.id);
    return { countryUser, lead: await requireProfessionalLead(ctx, provider.id, leadId), isManager: true };
  }
  const access = await requireCompanyLeadAccess(ctx, provider.id);
  return {
    countryUser: access.countryUser,
    lead: await requireCompanyLead(ctx, access, leadId),
    isManager: access.canAssign,
  };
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

/** Resolve an assignment candidate only through an active membership in the exact Company. */
export async function resolveCompanyLeadMember(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  membership: Doc<"companyMembers"> | null,
) {
  if (membership === null || membership.companyId !== companyId ||
      membership.status !== "active" || !hasCompanyCrmAccess(membership)) {
    return null;
  }
  const user = await ctx.db.get("countryUsers", membership.countryUserId);
  if (user === null || user.status !== "active") return null;
  return {
    memberId: membership._id,
    displayName: user.displayName,
    role: membership.role,
    ...(await presentCustomRoleName(ctx, membership)),
  };
}

/** Resolve an assignment candidate only through an active, Lead-working membership of the exact Professional. */
export async function resolveProfessionalLeadMember(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  membership: Doc<"professionalMembers"> | null,
) {
  if (membership === null || membership.professionalId !== professionalId ||
      membership.status !== "active" || !canManageProfessionalLeads(membership)) {
    return null;
  }
  const user = await ctx.db.get("countryUsers", membership.countryUserId);
  if (user === null || user.status !== "active") return null;
  return { memberId: membership._id, displayName: user.displayName, role: membership.role };
}

/** Every active member of a Professional who can be assigned its Leads (bounded by the team limit). */
export async function listProfessionalLeadMembers(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const memberships = await ctx.db
    .query("professionalMembers")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_MEMBERS);
  const candidates = await Promise.all(
    memberships.map((membership) => resolveProfessionalLeadMember(ctx, professionalId, membership)),
  );
  return candidates.filter((candidate) => candidate !== null);
}

/** A Lead is about equipment when it names an item or an Equipment Type, or came from an equipment page. */
export function matchesLeadSubject(
  lead: Pick<Doc<"leads">, "companyEquipmentId" | "equipmentTypeId" | "source">,
  subject: LeadSubject | undefined,
) {
  const equipment =
    lead.equipmentTypeId !== undefined ||
    lead.companyEquipmentId !== undefined ||
    lead.source === "medical_equipment";
  return subject === undefined || equipment === (subject === "equipment");
}
