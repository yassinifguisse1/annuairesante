import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { findCompanyMembership } from "../companies/helpers";
import { findMembership } from "../professionals/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import type { LeadProviderRef } from "./validators";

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

/** Provider CRM read and write access is restricted to owners and managers. */
function isLeadManagerRole(role: string): boolean {
  return role === "owner" || role === "manager";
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
};

/**
 * Authorize the caller for a Company's leads via an ACTIVE owner/manager
 * membership only. Company `sales` and `staff` are denied. Admin capability
 * never grants access; membership is authoritative.
 */
export async function requireCompanyLeadAccess(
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
    !isLeadManagerRole(membership.role)
  ) {
    forbidden();
  }
  const company = await ctx.db.get("companies", companyId);
  if (company === null) forbidden();
  return { countryUser, company, membership };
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
  companyId: Id<"companies">,
  leadId: Id<"leads">,
): Promise<Extract<Doc<"leads">, { targetType: "company" }>> {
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
  const { countryUser } = await requireLeadProviderAccess(ctx, provider);
  const lead = provider.kind === "professional"
    ? await requireProfessionalLead(ctx, provider.id, leadId)
    : await requireCompanyLead(ctx, provider.id, leadId);
  return { countryUser, lead };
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
  if (membership === null || membership.companyId !== companyId || membership.status !== "active") {
    return null;
  }
  const user = await ctx.db.get("countryUsers", membership.countryUserId);
  if (user === null || user.status !== "active") return null;
  return { memberId: membership._id, displayName: user.displayName, role: membership.role };
}
