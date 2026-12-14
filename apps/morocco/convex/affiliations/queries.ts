import { isValidSlug } from "@annuaire-sante/seo/slug";
import { v } from "convex/values";

import { query } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import {
  hasCompanyPermission,
  hasProfessionalPermission,
} from "../providers/permissions";
import { requireActiveCountryUser } from "../users/helpers";
import {
  callerCanManageCompany,
  hasCompanyResponder,
  hasProfessionalResponder,
  MAX_AFFILIATIONS_PER_ENTITY,
  MAX_BRANCH_LINKS_PER_AFFILIATION,
  requireCompanySideAccess,
  requireProfessionalSideAccess,
} from "./helpers";
import { affiliationSideValidator, affiliationStatusValidator } from "./validators";

const candidateValidator = v.object({
  id: v.union(v.id("professionals"), v.id("companies")),
  slug: v.string(),
  displayName: v.string(),
});
const branchValidator = v.object({
  id: v.id("companyBranches"),
  branchLabel: v.optional(v.string()),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: v.union(v.literal("active"), v.literal("inactive"), v.literal("archived")),
});
const branchLinkValidator = v.object({
  id: v.id("professionalAffiliationBranches"),
  branchId: v.id("companyBranches"),
  branchLabel: v.optional(v.string()),
  status: affiliationStatusValidator,
  initiatedBySide: affiliationSideValidator,
  requestedAt: v.number(),
  respondedAt: v.optional(v.number()),
  endedAt: v.optional(v.number()),
});
const workspaceRowValidator = v.object({
  id: v.id("professionalCompanyAffiliations"),
  professionalId: v.id("professionals"),
  companyId: v.id("companies"),
  professionalSlug: v.string(),
  professionalName: v.string(),
  companySlug: v.string(),
  companyName: v.string(),
  status: affiliationStatusValidator,
  initiatedBySide: affiliationSideValidator,
  requestedAt: v.number(),
  respondedAt: v.optional(v.number()),
  endedAt: v.optional(v.number()),
  branches: v.array(branchLinkValidator),
  availableBranches: v.array(branchValidator),
});

async function presentWorkspaceRow(ctx: Parameters<typeof requireActiveCountryUser>[0], row: Awaited<ReturnType<typeof loadProfessionalRows>>[number], canManageCompany: boolean) {
  const [professional, company, branchLinks] = await Promise.all([
    ctx.db.get("professionals", row.professionalId),
    ctx.db.get("companies", row.companyId),
    ctx.db.query("professionalAffiliationBranches").withIndex("by_affiliation_and_status", (q) => q.eq("affiliationId", row._id)).take(MAX_BRANCH_LINKS_PER_AFFILIATION),
  ]);
  if (professional === null || company === null) return null;
  const branchPairs = await Promise.all(branchLinks.map(async (link) => ({ link, branch: await ctx.db.get("companyBranches", link.branchId) })));
  const availableBranches = await ctx.db.query("companyBranches").withIndex("by_company", (q) => q.eq("companyId", company._id)).take(32);
  return {
    id: row._id,
    professionalId: professional._id,
    companyId: company._id,
    professionalSlug: professional.slug,
    professionalName: professional.displayName,
    companySlug: company.slug,
    companyName: company.displayName,
    status: row.status,
    initiatedBySide: row.initiatedBySide,
    requestedAt: row.requestedAt,
    ...(row.respondedAt === undefined ? {} : { respondedAt: row.respondedAt }),
    ...(row.endedAt === undefined ? {} : { endedAt: row.endedAt }),
    branches: branchPairs.flatMap(({ link, branch }) => branch === null ? [] : [{ id: link._id, branchId: branch._id, ...(branch.branchLabel === undefined ? {} : { branchLabel: branch.branchLabel }), status: link.status, initiatedBySide: link.initiatedBySide, requestedAt: link.requestedAt, ...(link.respondedAt === undefined ? {} : { respondedAt: link.respondedAt }), ...(link.endedAt === undefined ? {} : { endedAt: link.endedAt }) }]),
    availableBranches: availableBranches.filter((branch) => canManageCompany ? branch.status !== "archived" : branch.status === "active" && branch.isPublic).map((branch) => ({ id: branch._id, ...(branch.branchLabel === undefined ? {} : { branchLabel: branch.branchLabel }), isPrimary: branch.isPrimary, isPublic: branch.isPublic, status: branch.status })),
  };
}

async function loadProfessionalRows(ctx: Parameters<typeof requireActiveCountryUser>[0], professionalId: Parameters<typeof requireProfessionalSideAccess>[1]) {
  return await ctx.db.query("professionalCompanyAffiliations").withIndex("by_professional_and_status", (q) => q.eq("professionalId", professionalId)).order("desc").take(MAX_AFFILIATIONS_PER_ENTITY);
}
async function loadCompanyRows(ctx: Parameters<typeof requireActiveCountryUser>[0], companyId: Parameters<typeof requireCompanySideAccess>[1]) {
  return await ctx.db.query("professionalCompanyAffiliations").withIndex("by_company_and_status", (q) => q.eq("companyId", companyId)).order("desc").take(MAX_AFFILIATIONS_PER_ENTITY);
}

export const getProfessionalAffiliationWorkspace = query({
  args: { professionalId: v.id("professionals") },
  returns: v.object({ rows: v.array(workspaceRowValidator), managedCandidates: v.array(candidateValidator) }),
  handler: async (ctx, args) => {
    const access = await requireProfessionalSideAccess(ctx, args.professionalId);
    const [rows, memberships] = await Promise.all([
      loadProfessionalRows(ctx, args.professionalId),
      ctx.db.query("companyMembers").withIndex("by_user_and_status", (q) => q.eq("countryUserId", access.countryUser._id).eq("status", "active")).take(65),
    ]);
    const companies = await Promise.all(
      memberships
        .filter((m) => hasCompanyPermission(m, "affiliations.manage"))
        .map((m) => ctx.db.get("companies", m.companyId)),
    );
    const presented = await Promise.all(rows.map(async (row) => presentWorkspaceRow(ctx, row, await callerCanManageCompany(ctx, row.companyId, access.countryUser._id))));
    return { rows: presented.filter((row) => row !== null), managedCandidates: companies.flatMap((company) => company === null ? [] : [{ id: company._id, slug: company.slug, displayName: company.displayName }]) };
  },
});

export const getCompanyAffiliationWorkspace = query({
  args: { companyId: v.id("companies") },
  returns: v.object({ rows: v.array(workspaceRowValidator), managedCandidates: v.array(candidateValidator) }),
  handler: async (ctx, args) => {
    const access = await requireCompanySideAccess(ctx, args.companyId);
    const [rows, memberships] = await Promise.all([
      loadCompanyRows(ctx, args.companyId),
      ctx.db.query("professionalMembers").withIndex("by_user_and_status", (q) => q.eq("countryUserId", access.countryUser._id).eq("status", "active")).take(33),
    ]);
    const professionals = await Promise.all(
      memberships
        .filter((m) => hasProfessionalPermission(m, "affiliations.manage"))
        .map((m) => ctx.db.get("professionals", m.professionalId)),
    );
    const presented = await Promise.all(rows.map((row) => presentWorkspaceRow(ctx, row, true)));
    return { rows: presented.filter((row) => row !== null), managedCandidates: professionals.flatMap((professional) => professional === null ? [] : [{ id: professional._id, slug: professional.slug, displayName: professional.displayName }]) };
  },
});

export const findPublishedCompanyCandidateBySlug = query({
  args: { professionalId: v.id("professionals"), slug: v.string() }, returns: v.union(candidateValidator, v.null()),
  handler: async (ctx, args) => {
    await requireProfessionalSideAccess(ctx, args.professionalId); const slug = args.slug.trim(); if (!isValidSlug(slug)) return null;
    const company = await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (company === null || company.profileStatus !== "published" || !(await hasCompanyResponder(ctx, company._id))) return null;
    return { id: company._id, slug: company.slug, displayName: company.displayName };
  },
});
export const findPublishedProfessionalCandidateBySlug = query({
  args: { companyId: v.id("companies"), slug: v.string() }, returns: v.union(candidateValidator, v.null()),
  handler: async (ctx, args) => {
    await requireCompanySideAccess(ctx, args.companyId); const slug = args.slug.trim(); if (!isValidSlug(slug)) return null;
    const professional = await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (professional === null || professional.profileStatus !== "published" || !(await hasProfessionalResponder(ctx, professional._id))) return null;
    return { id: professional._id, slug: professional.slug, displayName: professional.displayName };
  },
});

const publicBranchValidator = v.object({ branchLabel: v.optional(v.string()), isPrimary: v.boolean() });
const publicCompanyAffiliationValidator = v.object({ slug: v.string(), displayName: v.string(), branches: v.array(publicBranchValidator) });
const publicProfessionalAffiliationValidator = v.object({ slug: v.string(), displayName: v.string(), branches: v.array(publicBranchValidator) });

async function publicBranches(ctx: Parameters<typeof requireActiveCountryUser>[0], affiliationId: Id<"professionalCompanyAffiliations">) {
  const links = await ctx.db.query("professionalAffiliationBranches").withIndex("by_affiliation_and_status", (q) => q.eq("affiliationId", affiliationId).eq("status", "active")).take(MAX_BRANCH_LINKS_PER_AFFILIATION);
  const branches = await Promise.all(links.map((link) => ctx.db.get("companyBranches", link.branchId)));
  return branches.flatMap((branch) => branch !== null && branch.status === "active" && branch.isPublic ? [{ ...(branch.branchLabel === undefined ? {} : { branchLabel: branch.branchLabel }), isPrimary: branch.isPrimary }] : []);
}

export const listPublicAffiliationsForProfessional = query({
  args: { slug: v.string() }, returns: v.array(publicCompanyAffiliationValidator),
  handler: async (ctx, args) => {
    const slug = args.slug.trim(); if (!isValidSlug(slug)) return [];
    const professional = await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", slug)).unique(); if (professional === null || professional.profileStatus !== "published") return [];
    const rows = await ctx.db.query("professionalCompanyAffiliations").withIndex("by_professional_and_status", (q) => q.eq("professionalId", professional._id).eq("status", "active")).take(MAX_AFFILIATIONS_PER_ENTITY);
    const projected = await Promise.all(rows.map(async (row) => { const company = await ctx.db.get("companies", row.companyId); return company?.profileStatus === "published" ? { slug: company.slug, displayName: company.displayName, branches: await publicBranches(ctx, row._id) } : null; }));
    return projected.filter((row) => row !== null);
  },
});
export const listPublicAffiliatedProfessionalsForCompany = query({
  args: { slug: v.string() }, returns: v.array(publicProfessionalAffiliationValidator),
  handler: async (ctx, args) => {
    const slug = args.slug.trim(); if (!isValidSlug(slug)) return [];
    const company = await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", slug)).unique(); if (company === null || company.profileStatus !== "published") return [];
    const rows = await ctx.db.query("professionalCompanyAffiliations").withIndex("by_company_and_status", (q) => q.eq("companyId", company._id).eq("status", "active")).take(MAX_AFFILIATIONS_PER_ENTITY);
    const projected = await Promise.all(rows.map(async (row) => { const professional = await ctx.db.get("professionals", row.professionalId); return professional?.profileStatus === "published" ? { slug: professional.slug, displayName: professional.displayName, branches: await publicBranches(ctx, row._id) } : null; }));
    return projected.filter((row) => row !== null);
  },
});
