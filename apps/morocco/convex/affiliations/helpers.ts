import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { hasPermission } from "../authorization/helpers";
import {
  assertCompanyMutable,
  findActingCompanyMembership,
  requireCompany,
} from "../companies/helpers";
import {
  assertProfessionalMutable,
  findActingMembership,
  requireProfessional,
} from "../professionals/helpers";
import {
  hasCompanyPermission,
  hasProfessionalPermission,
} from "../providers/permissions";
import { requireActiveCountryUser } from "../users/helpers";
import type { AffiliationSide, AffiliationStatus } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;
export const MAX_AFFILIATIONS_PER_ENTITY = 100;
export const MAX_BRANCH_LINKS_PER_AFFILIATION = 32;
const TERMINAL = new Set<AffiliationStatus>(["declined", "cancelled", "ended"]);

export function affiliationError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export async function requireProfessionalSideAccess(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const professional = await requireProfessional(ctx, professionalId);
  const countryUser = await requireActiveCountryUser(ctx);
  if (await hasPermission(ctx, countryUser._id, "affiliations.manage")) {
    return { professional, countryUser, via: "admin" as const };
  }
  const membership = await findActingMembership(ctx, professionalId, countryUser._id);
  if (
    membership?.status !== "active" ||
    !hasProfessionalPermission(membership, "affiliations.manage")
  ) {
    affiliationError("FORBIDDEN", "Professional affiliation access is required.");
  }
  return { professional, countryUser, via: "member" as const };
}

export async function requireCompanySideAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const company = await requireCompany(ctx, companyId);
  const countryUser = await requireActiveCountryUser(ctx);
  if (await hasPermission(ctx, countryUser._id, "affiliations.manage")) {
    return { company, countryUser, via: "admin" as const };
  }
  const membership = await findActingCompanyMembership(ctx, companyId, countryUser._id);
  if (
    membership?.status !== "active" ||
    !hasCompanyPermission(membership, "affiliations.manage")
  ) {
    affiliationError("FORBIDDEN", "Company affiliation access is required.");
  }
  return { company, countryUser, via: "member" as const };
}

export async function requireMutableAffiliationParticipants(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  companyId: Id<"companies">,
  actingSide: "professional" | "company",
) {
  if (actingSide === "professional") {
    const access = await requireProfessionalSideAccess(ctx, professionalId);
    assertProfessionalMutable(access.professional);
    const company = await requireCompany(ctx, companyId);
    assertCompanyMutable(company);
    return { ...access, company };
  }
  const access = await requireCompanySideAccess(ctx, companyId);
  assertCompanyMutable(access.company);
  const professional = await requireProfessional(ctx, professionalId);
  assertProfessionalMutable(professional);
  return { ...access, professional };
}

export async function callerCanManageProfessional(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  countryUserId: Id<"countryUsers">,
) {
  if (await hasPermission(ctx, countryUserId, "affiliations.manage")) return true;
  const membership = await findActingMembership(ctx, professionalId, countryUserId);
  return membership?.status === "active" &&
    hasProfessionalPermission(membership, "affiliations.manage");
}

export async function callerCanManageCompany(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  countryUserId: Id<"countryUsers">,
) {
  if (await hasPermission(ctx, countryUserId, "affiliations.manage")) return true;
  const membership = await findActingCompanyMembership(ctx, companyId, countryUserId);
  return membership?.status === "active" &&
    hasCompanyPermission(membership, "affiliations.manage");
}

export async function hasProfessionalResponder(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const rows = await ctx.db
    .query("professionalMembers")
    .withIndex("by_professional_and_status", (q) =>
      q.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(33);
  return rows.some((row) => hasProfessionalPermission(row, "affiliations.manage"));
}

export async function hasCompanyResponder(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const rows = await ctx.db
    .query("companyMembers")
    .withIndex("by_company_and_status", (q) =>
      q.eq("companyId", companyId).eq("status", "active"),
    )
    .take(65);
  return rows.some((row) => hasCompanyPermission(row, "affiliations.manage"));
}

export async function requireAffiliation(
  ctx: DatabaseCtx,
  affiliationId: Id<"professionalCompanyAffiliations">,
): Promise<Doc<"professionalCompanyAffiliations">> {
  const affiliation = await ctx.db.get("professionalCompanyAffiliations", affiliationId);
  if (affiliation === null) affiliationError("AFFILIATION_NOT_FOUND", "Affiliation was not found.");
  return affiliation;
}

export async function findAffiliation(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
  companyId: Id<"companies">,
) {
  return await ctx.db
    .query("professionalCompanyAffiliations")
    .withIndex("by_professional_and_company", (q) =>
      q.eq("professionalId", professionalId).eq("companyId", companyId),
    )
    .unique();
}

export async function requireBranchLink(
  ctx: DatabaseCtx,
  branchLinkId: Id<"professionalAffiliationBranches">,
) {
  const link = await ctx.db.get("professionalAffiliationBranches", branchLinkId);
  if (link === null) affiliationError("BRANCH_AFFILIATION_NOT_FOUND", "Branch affiliation was not found.");
  return link;
}

export async function findBranchLink(
  ctx: DatabaseCtx,
  affiliationId: Id<"professionalCompanyAffiliations">,
  branchId: Id<"companyBranches">,
) {
  return await ctx.db
    .query("professionalAffiliationBranches")
    .withIndex("by_affiliation_and_branch", (q) =>
      q.eq("affiliationId", affiliationId).eq("branchId", branchId),
    )
    .unique();
}

export function requirePendingStatus(
  current: AffiliationStatus,
  expected: "pending_professional" | "pending_company",
) {
  if (current !== expected) affiliationError("INVALID_AFFILIATION_TRANSITION", "This request is no longer awaiting that side.");
}

export function requireTerminalStatus(status: AffiliationStatus) {
  if (!TERMINAL.has(status)) affiliationError("AFFILIATION_ALREADY_EXISTS", "An active or pending affiliation already exists.");
}

export function requestPatch(
  status: "pending_professional" | "pending_company" | "active",
  initiatedBySide: AffiliationSide,
  countryUserId: Id<"countryUsers">,
  now: number,
) {
  return {
    status,
    initiatedBySide,
    requestedByCountryUserId: countryUserId,
    requestedAt: now,
    ...(status === "active"
      ? { respondedByCountryUserId: countryUserId, respondedAt: now }
      : {}),
    updatedAt: now,
  };
}
