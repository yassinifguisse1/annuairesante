import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import { appLocaleValidator } from "../localization";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertLeadPageSize,
  requireCompanyLead,
  requireCompanyLeadAccess,
  requireProfessionalLead,
  requireProfessionalLeadAccess,
} from "./helpers";
import { createLeadPresenter, presentLead } from "./present";
import {
  companyLeadContextValidator,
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
      await requireCompanyLeadAccess(ctx, company._id);
    } catch {
      return null;
    }
    return {
      companyId: company._id,
      slug: company.slug,
      displayName: company.displayName,
    };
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
  returns: paginationResultValidator(leadDtoValidator),
  handler: async (ctx, args) => {
    assertLeadPageSize(args.paginationOpts);
    const { company } = await requireCompanyLeadAccess(ctx, args.companyId);
    const provider = { slug: company.slug, displayName: company.displayName };
    const status = args.status;
    const present = createLeadPresenter(ctx, args.locale);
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
    return {
      ...result,
      page: await Promise.all(
        result.page.map((lead) => present(lead, provider)),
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
  returns: leadDtoValidator,
  handler: async (ctx, args) => {
    const { company } = await requireCompanyLeadAccess(ctx, args.companyId);
    const lead = await requireCompanyLead(ctx, args.companyId, args.leadId);
    return await presentLead(
      ctx,
      lead,
      { slug: company.slug, displayName: company.displayName },
      args.locale,
    );
  },
});
