import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { mutation, type MutationCtx } from "../_generated/server";
import { requireCompany, requireCompanyBranchForCompany } from "../companies/helpers";
import { requireProfessional } from "../professionals/helpers";
import {
  affiliationError,
  callerCanManageCompany,
  callerCanManageProfessional,
  findAffiliation,
  findBranchLink,
  hasCompanyResponder,
  hasProfessionalResponder,
  requestPatch,
  requireAffiliation,
  requireBranchLink,
  requireCompanySideAccess,
  requirePendingStatus,
  requireProfessionalSideAccess,
  requireTerminalStatus,
} from "./helpers";

async function requestFromProfessionalSide(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  companyId: Id<"companies">,
  rerequest: boolean,
) {
  const access = await requireProfessionalSideAccess(ctx, professionalId);
  const company = await requireCompany(ctx, companyId);
  const both = await callerCanManageCompany(ctx, companyId, access.countryUser._id);
  if (!both && company.profileStatus !== "published") affiliationError("AFFILIATION_TARGET_UNAVAILABLE", "Only a published Company can receive this request.");
  if (!both && !(await hasCompanyResponder(ctx, companyId))) affiliationError("AFFILIATION_TARGET_UNCLAIMED", "This listing currently has no account able to respond.");
  const existing = await findAffiliation(ctx, professionalId, companyId);
  const now = Date.now();
  const patch = requestPatch(both ? "active" : "pending_company", access.via === "admin" ? "admin" : "professional", access.countryUser._id, now);
  if (existing === null) {
    if (rerequest) affiliationError("AFFILIATION_NOT_FOUND", "No prior affiliation can be re-requested.");
    return await ctx.db.insert("professionalCompanyAffiliations", { professionalId, companyId, ...patch });
  }
  if (!rerequest) affiliationError("AFFILIATION_ALREADY_EXISTS", "Use the re-request action for an existing relationship.");
  requireTerminalStatus(existing.status);
  await ctx.db.replace("professionalCompanyAffiliations", existing._id, { professionalId, companyId, ...patch });
  return existing._id;
}

async function requestFromCompanySide(ctx: MutationCtx, professionalId: Id<"professionals">, companyId: Id<"companies">, rerequest: boolean) {
  const access = await requireCompanySideAccess(ctx, companyId);
  const professional = await requireProfessional(ctx, professionalId);
  const both = await callerCanManageProfessional(ctx, professionalId, access.countryUser._id);
  if (!both && professional.profileStatus !== "published") affiliationError("AFFILIATION_TARGET_UNAVAILABLE", "Only a published Professional can receive this request.");
  if (!both && !(await hasProfessionalResponder(ctx, professionalId))) affiliationError("AFFILIATION_TARGET_UNCLAIMED", "This listing currently has no account able to respond.");
  const existing = await findAffiliation(ctx, professionalId, companyId);
  const now = Date.now();
  const patch = requestPatch(both ? "active" : "pending_professional", access.via === "admin" ? "admin" : "company", access.countryUser._id, now);
  if (existing === null) {
    if (rerequest) affiliationError("AFFILIATION_NOT_FOUND", "No prior affiliation can be re-requested.");
    return await ctx.db.insert("professionalCompanyAffiliations", { professionalId, companyId, ...patch });
  }
  if (!rerequest) affiliationError("AFFILIATION_ALREADY_EXISTS", "Use the re-request action for an existing relationship.");
  requireTerminalStatus(existing.status);
  await ctx.db.replace("professionalCompanyAffiliations", existing._id, { professionalId, companyId, ...patch });
  return existing._id;
}

export const requestAffiliationFromProfessional = mutation({ args: { professionalId: v.id("professionals"), companyId: v.id("companies") }, returns: v.id("professionalCompanyAffiliations"), handler: (ctx, a) => requestFromProfessionalSide(ctx, a.professionalId, a.companyId, false) });
export const rerequestAffiliationFromProfessional = mutation({ args: { professionalId: v.id("professionals"), companyId: v.id("companies") }, returns: v.id("professionalCompanyAffiliations"), handler: (ctx, a) => requestFromProfessionalSide(ctx, a.professionalId, a.companyId, true) });
export const requestAffiliationFromCompany = mutation({ args: { professionalId: v.id("professionals"), companyId: v.id("companies") }, returns: v.id("professionalCompanyAffiliations"), handler: (ctx, a) => requestFromCompanySide(ctx, a.professionalId, a.companyId, false) });
export const rerequestAffiliationFromCompany = mutation({ args: { professionalId: v.id("professionals"), companyId: v.id("companies") }, returns: v.id("professionalCompanyAffiliations"), handler: (ctx, a) => requestFromCompanySide(ctx, a.professionalId, a.companyId, true) });

async function respond(ctx: MutationCtx, affiliationId: Id<"professionalCompanyAffiliations">, side: "professional" | "company", accept: boolean) {
  const row = await requireAffiliation(ctx, affiliationId);
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, row.professionalId) : await requireCompanySideAccess(ctx, row.companyId);
  requirePendingStatus(row.status, side === "professional" ? "pending_professional" : "pending_company");
  const now = Date.now();
  await ctx.db.patch("professionalCompanyAffiliations", row._id, { status: accept ? "active" : "declined", respondedByCountryUserId: access.countryUser._id, respondedAt: now, updatedAt: now });
}
async function cancel(ctx: MutationCtx, affiliationId: Id<"professionalCompanyAffiliations">, side: "professional" | "company") {
  const row = await requireAffiliation(ctx, affiliationId);
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, row.professionalId) : await requireCompanySideAccess(ctx, row.companyId);
  requirePendingStatus(row.status, side === "professional" ? "pending_company" : "pending_professional");
  if (access.via !== "admin" && row.initiatedBySide !== side) affiliationError("FORBIDDEN", "Only the initiating side can cancel this request.");
  const now = Date.now(); await ctx.db.patch("professionalCompanyAffiliations", row._id, { status: "cancelled", respondedByCountryUserId: access.countryUser._id, respondedAt: now, updatedAt: now });
}
async function end(ctx: MutationCtx, affiliationId: Id<"professionalCompanyAffiliations">, side: "professional" | "company") {
  const row = await requireAffiliation(ctx, affiliationId);
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, row.professionalId) : await requireCompanySideAccess(ctx, row.companyId);
  if (row.status !== "active") affiliationError("INVALID_AFFILIATION_TRANSITION", "Only an active affiliation can be ended.");
  const now = Date.now(); await ctx.db.patch("professionalCompanyAffiliations", row._id, { status: "ended", endedByCountryUserId: access.countryUser._id, endedAt: now, updatedAt: now });
}

const affiliationArg = { affiliationId: v.id("professionalCompanyAffiliations") };
export const acceptAffiliationAsProfessional = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await respond(ctx, a.affiliationId, "professional", true); return null; } });
export const declineAffiliationAsProfessional = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await respond(ctx, a.affiliationId, "professional", false); return null; } });
export const cancelAffiliationAsProfessional = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await cancel(ctx, a.affiliationId, "professional"); return null; } });
export const endAffiliationAsProfessional = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await end(ctx, a.affiliationId, "professional"); return null; } });
export const acceptAffiliationAsCompany = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await respond(ctx, a.affiliationId, "company", true); return null; } });
export const declineAffiliationAsCompany = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await respond(ctx, a.affiliationId, "company", false); return null; } });
export const cancelAffiliationAsCompany = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await cancel(ctx, a.affiliationId, "company"); return null; } });
export const endAffiliationAsCompany = mutation({ args: affiliationArg, returns: v.null(), handler: async (ctx, a) => { await end(ctx, a.affiliationId, "company"); return null; } });

async function requestBranch(ctx: MutationCtx, affiliationId: Id<"professionalCompanyAffiliations">, branchId: Id<"companyBranches">, side: "professional" | "company", rerequest: boolean) {
  const affiliation = await requireAffiliation(ctx, affiliationId);
  if (affiliation.status !== "active") affiliationError("AFFILIATION_NOT_ACTIVE", "The Company affiliation must be active first.");
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, affiliation.professionalId) : await requireCompanySideAccess(ctx, affiliation.companyId);
  const branch = await requireCompanyBranchForCompany(ctx, affiliation.companyId, branchId);
  if (branch.status === "archived") affiliationError("BRANCH_UNAVAILABLE", "An archived Branch cannot be affiliated.");
  const both = side === "professional" ? await callerCanManageCompany(ctx, affiliation.companyId, access.countryUser._id) : await callerCanManageProfessional(ctx, affiliation.professionalId, access.countryUser._id);
  if (side === "professional" && !both && (branch.status !== "active" || !branch.isPublic)) affiliationError("BRANCH_UNAVAILABLE", "Only an active public Branch can receive this request.");
  if (side === "professional" && !both && !(await hasCompanyResponder(ctx, affiliation.companyId))) affiliationError("AFFILIATION_TARGET_UNCLAIMED", "This listing currently has no account able to respond.");
  if (side === "company" && !both && !(await hasProfessionalResponder(ctx, affiliation.professionalId))) affiliationError("AFFILIATION_TARGET_UNCLAIMED", "This listing currently has no account able to respond.");
  const current = await findBranchLink(ctx, affiliationId, branchId);
  const now = Date.now();
  const patch = requestPatch(both ? "active" : side === "professional" ? "pending_company" : "pending_professional", access.via === "admin" ? "admin" : side, access.countryUser._id, now);
  if (current === null) {
    if (rerequest) affiliationError("BRANCH_AFFILIATION_NOT_FOUND", "No prior Branch affiliation can be re-requested.");
    return await ctx.db.insert("professionalAffiliationBranches", { affiliationId, branchId, ...patch });
  }
  if (!rerequest) affiliationError("BRANCH_AFFILIATION_ALREADY_EXISTS", "Use the re-request action for this Branch.");
  requireTerminalStatus(current.status); await ctx.db.replace("professionalAffiliationBranches", current._id, { affiliationId, branchId, ...patch }); return current._id;
}
export const requestBranchFromProfessional = mutation({ args: { affiliationId: v.id("professionalCompanyAffiliations"), branchId: v.id("companyBranches") }, returns: v.id("professionalAffiliationBranches"), handler: (ctx, a) => requestBranch(ctx, a.affiliationId, a.branchId, "professional", false) });
export const rerequestBranchFromProfessional = mutation({ args: { affiliationId: v.id("professionalCompanyAffiliations"), branchId: v.id("companyBranches") }, returns: v.id("professionalAffiliationBranches"), handler: (ctx, a) => requestBranch(ctx, a.affiliationId, a.branchId, "professional", true) });
export const requestBranchFromCompany = mutation({ args: { affiliationId: v.id("professionalCompanyAffiliations"), branchId: v.id("companyBranches") }, returns: v.id("professionalAffiliationBranches"), handler: (ctx, a) => requestBranch(ctx, a.affiliationId, a.branchId, "company", false) });
export const rerequestBranchFromCompany = mutation({ args: { affiliationId: v.id("professionalCompanyAffiliations"), branchId: v.id("companyBranches") }, returns: v.id("professionalAffiliationBranches"), handler: (ctx, a) => requestBranch(ctx, a.affiliationId, a.branchId, "company", true) });

async function respondBranch(ctx: MutationCtx, branchLinkId: Id<"professionalAffiliationBranches">, side: "professional" | "company", accept: boolean) {
  const link = await requireBranchLink(ctx, branchLinkId); const affiliation = await requireAffiliation(ctx, link.affiliationId);
  if (affiliation.status !== "active") affiliationError("AFFILIATION_NOT_ACTIVE", "The parent affiliation is no longer active.");
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, affiliation.professionalId) : await requireCompanySideAccess(ctx, affiliation.companyId);
  requirePendingStatus(link.status, side === "professional" ? "pending_professional" : "pending_company");
  const now = Date.now(); await ctx.db.patch("professionalAffiliationBranches", link._id, { status: accept ? "active" : "declined", respondedByCountryUserId: access.countryUser._id, respondedAt: now, updatedAt: now });
}
async function cancelBranch(ctx: MutationCtx, branchLinkId: Id<"professionalAffiliationBranches">, side: "professional" | "company") {
  const link = await requireBranchLink(ctx, branchLinkId); const affiliation = await requireAffiliation(ctx, link.affiliationId);
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, affiliation.professionalId) : await requireCompanySideAccess(ctx, affiliation.companyId);
  requirePendingStatus(link.status, side === "professional" ? "pending_company" : "pending_professional");
  if (access.via !== "admin" && link.initiatedBySide !== side) affiliationError("FORBIDDEN", "Only the initiating side can cancel this request.");
  const now = Date.now(); await ctx.db.patch("professionalAffiliationBranches", link._id, { status: "cancelled", respondedByCountryUserId: access.countryUser._id, respondedAt: now, updatedAt: now });
}
async function endBranch(ctx: MutationCtx, branchLinkId: Id<"professionalAffiliationBranches">, side: "professional" | "company") {
  const link = await requireBranchLink(ctx, branchLinkId); const affiliation = await requireAffiliation(ctx, link.affiliationId);
  const access = side === "professional" ? await requireProfessionalSideAccess(ctx, affiliation.professionalId) : await requireCompanySideAccess(ctx, affiliation.companyId);
  if (link.status !== "active") affiliationError("INVALID_AFFILIATION_TRANSITION", "Only an active Branch affiliation can be ended.");
  const now = Date.now(); await ctx.db.patch("professionalAffiliationBranches", link._id, { status: "ended", endedByCountryUserId: access.countryUser._id, endedAt: now, updatedAt: now });
}
const branchArg = { branchLinkId: v.id("professionalAffiliationBranches") };
export const acceptBranchAsProfessional = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await respondBranch(ctx, a.branchLinkId, "professional", true); return null; } });
export const declineBranchAsProfessional = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await respondBranch(ctx, a.branchLinkId, "professional", false); return null; } });
export const cancelBranchAsProfessional = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await cancelBranch(ctx, a.branchLinkId, "professional"); return null; } });
export const endBranchAsProfessional = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await endBranch(ctx, a.branchLinkId, "professional"); return null; } });
export const acceptBranchAsCompany = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await respondBranch(ctx, a.branchLinkId, "company", true); return null; } });
export const declineBranchAsCompany = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await respondBranch(ctx, a.branchLinkId, "company", false); return null; } });
export const cancelBranchAsCompany = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await cancelBranch(ctx, a.branchLinkId, "company"); return null; } });
export const endBranchAsCompany = mutation({ args: branchArg, returns: v.null(), handler: async (ctx, a) => { await endBranch(ctx, a.branchLinkId, "company"); return null; } });
