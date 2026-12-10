import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { MAXIMUM_COMPANY_MEMBERS, hasCompanyCrmRole } from "../companies/helpers";
import type { LeadProviderRef } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

/** Upper bound on memberships read for one listing (Professionals have far fewer). */
const MEMBERSHIP_SCAN = MAXIMUM_COMPANY_MEMBERS;

export type LeadWorker = { countryUserId: Id<"countryUsers">; user: Doc<"countryUsers"> };

function isManagerRole(role: string) {
  return role === "owner" || role === "manager";
}

async function activeUser(ctx: DatabaseCtx, countryUserId: Id<"countryUsers">) {
  const user = await ctx.db.get("countryUsers", countryUserId);
  return user !== null && user.status === "active" ? user : null;
}

/**
 * Active owners and managers of a listing whose accounts are active. Archived
 * (removed) and suspended memberships, and suspended accounts, are left out.
 * `rolePredicate` narrows the roles (for example owners only).
 */
export async function listListingManagers(
  ctx: DatabaseCtx,
  provider: LeadProviderRef,
  { ownersOnly = false, limit = MEMBERSHIP_SCAN }: { ownersOnly?: boolean; limit?: number } = {},
): Promise<LeadWorker[]> {
  const memberships = provider.kind === "professional"
    ? await ctx.db.query("professionalMembers")
        .withIndex("by_professional_and_status", (q) => q.eq("professionalId", provider.id).eq("status", "active"))
        .take(MEMBERSHIP_SCAN)
    : await ctx.db.query("companyMembers")
        .withIndex("by_company_and_status", (q) => q.eq("companyId", provider.id).eq("status", "active"))
        .take(MEMBERSHIP_SCAN);
  const workers: LeadWorker[] = [];
  for (const membership of memberships) {
    if (ownersOnly ? membership.role !== "owner" : !isManagerRole(membership.role)) continue;
    const user = await activeUser(ctx, membership.countryUserId);
    if (user === null) continue;
    workers.push({ countryUserId: user._id, user });
    if (workers.length >= limit) break;
  }
  return workers;
}

/**
 * A listing accepts Leads only when someone can read them: at least one active
 * owner or manager membership held by an active (not suspended) account.
 */
export async function listingAcceptsLeads(ctx: DatabaseCtx, provider: LeadProviderRef) {
  return (await listListingManagers(ctx, provider, { limit: 1 })).length > 0;
}

/** The Sales (or other CRM) member a Company Lead is assigned to, if still active. */
export async function activeCompanyAssignee(
  ctx: DatabaseCtx,
  lead: Doc<"leads">,
): Promise<LeadWorker | null> {
  if (lead.targetType !== "company") return null;
  const memberId = lead.assignment?.memberId;
  if (!memberId) return null;
  const membership = await ctx.db.get("companyMembers", memberId);
  if (membership === null || membership.companyId !== lead.companyId ||
      membership.status !== "active" || !hasCompanyCrmRole(membership.role)) return null;
  const user = await activeUser(ctx, membership.countryUserId);
  return user === null ? null : { countryUserId: user._id, user };
}

export function leadProvider(lead: Doc<"leads">): LeadProviderRef {
  return lead.targetType === "professional"
    ? { kind: "professional", id: lead.professionalId }
    : { kind: "company", id: lead.companyId };
}

/** Everyone who may work a new Lead: managers, plus the assignee of a Company Lead. */
export async function listNewLeadRecipients(ctx: DatabaseCtx, lead: Doc<"leads">) {
  const workers = await listListingManagers(ctx, leadProvider(lead));
  const assignee = await activeCompanyAssignee(ctx, lead);
  if (assignee !== null && !workers.some((worker) => worker.countryUserId === assignee.countryUserId)) {
    workers.push(assignee);
  }
  return workers;
}
