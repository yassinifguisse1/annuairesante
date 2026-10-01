import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";

import { query } from "../_generated/server";
import { appLocaleValidator } from "../localization";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertLeadPageSize,
  requireCompanyLeadAccess,
  requireCompanyLeadWorkspaceAccess,
  requireProfessionalLead,
  requireProfessionalLeadAccess,
} from "./helpers";
import {
  findCompanyLeadAssignment,
  loadCompanyLeadAssignmentMap,
  presentCompanyLeadAssignment,
  presentCompanyLeadAssignmentRows,
} from "./assignmentHelpers";
import { createLeadPresenter, presentLead } from "./present";
import {
  companyLeadContextValidator,
  companyLeadDtoValidator,
  leadDtoValidator,
  leadStatusValidator,
  professionalLeadContextValidator,
} from "./validators";

/**
 * Resolve a route slug to the minimum context required by the Professional Lead
 * UI. Missing and unauthorized Providers both return null, while authentication
 * remains mandatory. Every actual Lead read authorizes again independently.
 */
export const getProfessionalLeadContextBySlug = query({
  args: { slug: v.string() },
  returns: v.union(professionalLeadContextValidator, v.null()),
  handler: async (ctx, args) => {
    await requireActiveCountryUser(ctx);
    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", args.slug.trim()))
      .unique();
    if (professional === null) return null;
    try {
      await requireProfessionalLeadAccess(ctx, professional._id);
    } catch {
      return null;
    }
    return {
      professionalId: professional._id,
      slug: professional.slug,
      displayName: professional.displayName,
    };
  },
});

/** Company counterpart of getProfessionalLeadContextBySlug. */
export const getCompanyLeadContextBySlug = query({
  args: { slug: v.string() },
  returns: v.union(companyLeadContextValidator, v.null()),
  handler: async (ctx, args) => {
    await requireActiveCountryUser(ctx);
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", args.slug.trim()))
      .unique();
    if (company === null) return null;
    try {
      const access = await requireCompanyLeadWorkspaceAccess(ctx, company._id);
      return {
        companyId: company._id,
        slug: company.slug,
        displayName: company.displayName,
        membershipRole: access.membership.role,
        accessScope: access.scope,
      };
    } catch (error) {
      const code =
        error instanceof ConvexError &&
        typeof error.data === "object" &&
        error.data !== null &&
        "code" in error.data
          ? error.data.code
          : null;
      if (code === "FORBIDDEN" || code === "LEAD_NOT_FOUND") return null;
      throw error;
    }
  },
});

export const listProfessionalLeads = query({
  args: {
    professionalId: v.id("professionals"),
    locale: appLocaleValidator,
    status: v.optional(leadStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(leadDtoValidator),
  handler: async (ctx, args) => {
    assertLeadPageSize(args.paginationOpts);
    const { professional } = await requireProfessionalLeadAccess(
      ctx,
      args.professionalId,
    );
    const provider = {
      slug: professional.slug,
      displayName: professional.displayName,
    };
    const status = args.status;
    const present = createLeadPresenter(ctx, args.locale);
    const result =
      status === undefined
        ? await ctx.db
            .query("leads")
            .withIndex("by_professional_and_created", (index) =>
              index.eq("professionalId", args.professionalId),
            )
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("leads")
            .withIndex("by_professional_status_and_created", (index) =>
              index
                .eq("professionalId", args.professionalId)
                .eq("status", status),
            )
            .order("desc")
            .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map((lead) => present(lead, provider)),
      ),
    };
  },
});

export const getProfessionalLead = query({
  args: {
    professionalId: v.id("professionals"),
    leadId: v.id("leads"),
    locale: appLocaleValidator,
  },
  returns: leadDtoValidator,
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalLeadAccess(
      ctx,
      args.professionalId,
    );
    const lead = await requireProfessionalLead(
      ctx,
      args.professionalId,
      args.leadId,
    );
    return await presentLead(
      ctx,
      lead,
      { slug: professional.slug, displayName: professional.displayName },
      args.locale,
    );
  },
});

export const listCompanyLeads = query({
  args: {
    companyId: v.id("companies"),
    locale: appLocaleValidator,
    status: v.optional(leadStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(companyLeadDtoValidator),
  handler: async (ctx, args) => {
    assertLeadPageSize(args.paginationOpts);
    const access = await requireCompanyLeadWorkspaceAccess(
      ctx,
      args.companyId,
    );
    const { company } = access;
    const provider = { slug: company.slug, displayName: company.displayName };
    const status = args.status;
    const present = createLeadPresenter(ctx, args.locale);
    if (access.scope === "assigned_only") {
      const result =
        status === undefined
          ? await ctx.db
              .query("companyLeadAssignments")
              .withIndex("by_company_member_and_created", (index) =>
                index
                  .eq("companyId", args.companyId)
                  .eq("assigneeCompanyMemberId", access.membership._id),
              )
              .order("desc")
              .paginate(args.paginationOpts)
          : await ctx.db
              .query("companyLeadAssignments")
              .withIndex("by_company_member_status_and_created", (index) =>
                index
                  .eq("companyId", args.companyId)
                  .eq("assigneeCompanyMemberId", access.membership._id)
                  .eq("leadStatus", status),
              )
              .order("desc")
              .paginate(args.paginationOpts);
      const presentedAssignments = await presentCompanyLeadAssignmentRows(
        ctx,
        result.page,
      );
      const leads = await Promise.all(
        result.page.map(async (assignment) => {
          const lead = await ctx.db.get("leads", assignment.leadId);
          if (
            lead === null ||
            lead.targetType !== "company" ||
            lead.companyId !== args.companyId ||
            lead.status !== assignment.leadStatus
          ) {
            throw new Error("Invalid Company Lead assignment read model");
          }
          return {
            ...(await present(lead, provider)),
            assignment: presentedAssignments.get(assignment._id)!,
          };
        }),
      );
      return { ...result, page: leads };
    }

    const result =
      status === undefined
        ? await ctx.db
            .query("leads")
            .withIndex("by_company_and_created", (index) =>
              index.eq("companyId", args.companyId),
            )
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("leads")
            .withIndex("by_company_status_and_created", (index) =>
              index.eq("companyId", args.companyId).eq("status", status),
            )
            .order("desc")
            .paginate(args.paginationOpts);
    const assignments = await loadCompanyLeadAssignmentMap(
      ctx,
      args.companyId,
      result.page.map((lead) => lead._id),
    );
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (lead) => ({
          ...(await present(lead, provider)),
          assignment: assignments.get(lead._id) ?? null,
        })),
      ),
    };
  },
});

export const getCompanyLead = query({
  args: {
    companyId: v.id("companies"),
    leadId: v.id("leads"),
    locale: appLocaleValidator,
  },
  returns: companyLeadDtoValidator,
  handler: async (ctx, args) => {
    const { company, lead } = await requireCompanyLeadAccess(
      ctx,
      args.companyId,
      args.leadId,
    );
    const assignment = await findCompanyLeadAssignment(
      ctx,
      args.companyId,
      args.leadId,
    );
    return {
      ...(await presentLead(
        ctx,
        lead,
        { slug: company.slug, displayName: company.displayName },
        args.locale,
      )),
      assignment: await presentCompanyLeadAssignment(ctx, assignment),
    };
  },
});

/**
 * Route-safe counterpart used by the reactive Company detail screen. It keeps
 * the strict `getCompanyLead` API for direct/backend authorization checks while
 * mapping an active user's missing/revoked membership or assignment to the
 * same null state as an unknown Lead. This prevents a normal reassignment from
 * surfacing an authorization exception through React during navigation/refresh.
 */
export const getCompanyLeadForWorkspace = query({
  args: {
    companyId: v.id("companies"),
    leadId: v.id("leads"),
    locale: appLocaleValidator,
  },
  returns: v.union(companyLeadDtoValidator, v.null()),
  handler: async (ctx, args) => {
    // Unauthenticated callers still receive the canonical backend denial.
    await requireActiveCountryUser(ctx);
    try {
      const { company, lead } = await requireCompanyLeadAccess(
        ctx,
        args.companyId,
        args.leadId,
      );
      const assignment = await findCompanyLeadAssignment(
        ctx,
        args.companyId,
        args.leadId,
      );
      return {
        ...(await presentLead(
          ctx,
          lead,
          { slug: company.slug, displayName: company.displayName },
          args.locale,
        )),
        assignment: await presentCompanyLeadAssignment(ctx, assignment),
      };
    } catch {
      return null;
    }
  },
});
