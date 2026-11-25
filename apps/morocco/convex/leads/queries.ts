import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { leadMonthBoundary } from "../../lib/lead-calendar";
import { query } from "../_generated/server";
import { appLocaleValidator } from "../localization";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertLeadPageSize,
  leadError,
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

const overviewMonthCount = 6;
const overviewCountLimit = 200;
const overviewCountValidator = v.object({ count: v.number(), capped: v.boolean() });

function overviewCount(rows: readonly unknown[]) {
  return { count: Math.min(rows.length, overviewCountLimit), capped: rows.length > overviewCountLimit };
}

export const getLeadOverview = query({
  args: {
    provider: v.union(
      v.object({ kind: v.literal("professional"), id: v.id("professionals") }),
      v.object({ kind: v.literal("company"), id: v.id("companies") }),
    ),
    monthStart: v.number(),
  },
  returns: v.object({
    newLeads: overviewCountValidator,
    months: v.array(overviewCountValidator.extend({ monthStart: v.number() })),
  }),
  handler: async (ctx, { provider, monthStart }) => {
    if (provider.kind === "professional") {
      await requireProfessionalLeadAccess(ctx, provider.id);
    } else {
      await requireCompanyLeadAccess(ctx, provider.id);
    }

    const month = new Date(monthStart);
    const year = month.getUTCFullYear();
    const monthIndex = month.getUTCMonth();
    if (year < 1970 || year > 9999 || monthStart !== Date.UTC(year, monthIndex, 1)) {
      leadError("INVALID_MONTH", "Provide a calendar month key.");
    }

    const readLimit = overviewCountLimit + 1;
    const newLeads = provider.kind === "professional"
      ? ctx.db.query("leads").withIndex("by_professional_status_and_created", (q) =>
          q.eq("professionalId", provider.id).eq("status", "new"),
        ).take(readLimit)
      : ctx.db.query("leads").withIndex("by_company_status_and_created", (q) =>
          q.eq("companyId", provider.id).eq("status", "new"),
        ).take(readLimit);

    const monthKeys = Array.from({ length: overviewMonthCount + 1 }, (_, index) => {
      const offset = index - overviewMonthCount + 1;
      return Date.UTC(year, monthIndex + offset, 1);
    });
    const starts = monthKeys.map(leadMonthBoundary);
    const months = monthKeys.slice(0, overviewMonthCount).map((key, index) => {
      const start = starts[index]!;
      const end = starts[index + 1]!;
      const rows = provider.kind === "professional"
        ? ctx.db.query("leads").withIndex("by_professional_and_created", (q) =>
            q.eq("professionalId", provider.id).gte("createdAt", start).lt("createdAt", end),
          ).take(readLimit)
        : ctx.db.query("leads").withIndex("by_company_and_created", (q) =>
            q.eq("companyId", provider.id).gte("createdAt", start).lt("createdAt", end),
          ).take(readLimit);
      return rows.then((page) => ({ ...overviewCount(page), monthStart: key }));
    });

    const [newRows, monthCounts] = await Promise.all([newLeads, Promise.all(months)]);
    return { newLeads: overviewCount(newRows), months: monthCounts };
  },
});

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
