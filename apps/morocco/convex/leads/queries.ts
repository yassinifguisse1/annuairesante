import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import { v } from "convex/values";

import { leadMonthBoundary } from "../../lib/lead-calendar";
import type { Doc } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { appLocaleValidator, type AppLocale } from "../localization";
import { requireActiveCountryUser } from "../users/helpers";
import {
  assertLeadPageSize,
  companyLeadAssigneeFilter,
  leadAssigneeFilter,
  leadError,
  matchesLeadSubject,
  listProfessionalLeadMembers,
  professionalLeadAssigneeFilter,
  requireCompanyLead,
  requireCompanyLeadAccess,
  requireLeadProviderAccess,
  requireProfessionalLead,
  requireProfessionalLeadAccess,
  requireProviderLead,
  type LeadAssigneeFilter,
} from "./helpers";
import { createLeadPresenter, presentLead } from "./present";
import { MAXIMUM_LEAD_CONTACT_NAME_LENGTH } from "./submission";
import {
  companyLeadContextValidator,
  companyLeadAssignmentScopeValidator,
  LEAD_STATUSES,
  leadAssignmentScopeValidator,
  leadDtoValidator,
  leadProviderValidator,
  leadStatusEventDtoValidator,
  leadStatusValidator,
  leadSubjectValidator,
  type LeadProviderRef,
  type LeadStatus,
  type LeadSubject,
  professionalLeadContextValidator,
} from "./validators";

const overviewMonthCount = 6;
const overviewCountLimit = 200;
const leadCountValidator = v.object({ count: v.number(), capped: v.boolean() });

function overviewCount(rows: readonly unknown[]) {
  return { count: Math.min(rows.length, overviewCountLimit), capped: rows.length > overviewCountLimit };
}

export const getLeadOverview = query({
  args: {
    provider: leadProviderValidator,
    monthStart: v.number(),
  },
  returns: v.object({
    newLeads: leadCountValidator,
    months: v.array(leadCountValidator.extend({ monthStart: v.number() })),
  }),
  handler: async (ctx, { provider, monthStart }) => {
    const access = await requireLeadProviderAccess(ctx, provider);
    const assignee = "company" in access ? companyLeadAssigneeFilter(access) : undefined;

    const month = new Date(monthStart);
    const year = month.getUTCFullYear();
    const monthIndex = month.getUTCMonth();
    if (year < 1970 || year > 9999 || monthStart !== Date.UTC(year, monthIndex, 1)) {
      leadError("INVALID_MONTH", "Provide a calendar month key.");
    }

    const readLimit = overviewCountLimit + 1;
    const newLeads = providerLeadRows(ctx, provider, "new", undefined, assignee).take(readLimit);

    const monthKeys = Array.from({ length: overviewMonthCount + 1 }, (_, index) => {
      const offset = index - overviewMonthCount + 1;
      return Date.UTC(year, monthIndex + offset, 1);
    });
    const starts = monthKeys.map(leadMonthBoundary);
    const months = monthKeys.slice(0, overviewMonthCount).map((key, index) => {
      const start = starts[index]!;
      const end = starts[index + 1]!;
      const rows = provider.kind === "professional"
        ? ctx.db.query("leads").withIndex("by_professional_visibility_and_created", (q) =>
            q.eq("professionalId", provider.id).eq("spamHidden", undefined).gte("createdAt", start).lt("createdAt", end),
          ).take(readLimit)
        : assignee === undefined
          ? ctx.db.query("leads").withIndex("by_company_visibility_and_created", (q) =>
              q.eq("companyId", provider.id).eq("spamHidden", undefined).gte("createdAt", start).lt("createdAt", end),
            ).take(readLimit)
          : ctx.db.query("leads").withIndex("by_company_visibility_assignee_and_created", (q) =>
              q.eq("companyId", provider.id).eq("spamHidden", undefined).eq("assignment.memberId", assignee)
                .gte("createdAt", start).lt("createdAt", end),
            ).take(readLimit);
      return rows.then((page) => ({ ...overviewCount(page), monthStart: key }));
    });

    const [newRows, monthCounts] = await Promise.all([newLeads, Promise.all(months)]);
    return { newLeads: overviewCount(newRows), months: monthCounts };
  },
});

// Six hydrated status counts must fit in one Convex transaction even with
// long messages and contact fields. Larger queues display a lower bound.
const statusCountLimit = 150;
const statusCountsValidator = v.object({
  new: leadCountValidator,
  contacted: leadCountValidator,
  qualified: leadCountValidator,
  in_progress: leadCountValidator,
  won: leadCountValidator,
  lost: leadCountValidator,
});

function normalizeLeadSearch(search?: string) {
  const input = search?.trim().slice(0, MAXIMUM_LEAD_CONTACT_NAME_LENGTH);
  if (!input) return undefined;

  // Match Convex's alphanumeric tokenizer, including marks with the Unicode
  // Alphabetic property that occur inside Arabic words.
  return input.match(/[\p{Alphabetic}\p{Number}]+/gu)?.slice(0, 16).join(" ") ?? "";
}

/** `undefined` reads the Provider's default Leads; `true` reads Leads hidden as spam. */
type LeadVisibility = true | undefined;

function providerLeadRows(
  ctx: QueryCtx,
  provider: LeadProviderRef,
  status?: LeadStatus,
  search?: string,
  assignee?: LeadAssigneeFilter,
  hidden: LeadVisibility = undefined,
) {
  const leads = ctx.db.query("leads");
  if (search !== undefined) {
    return searchLeadRows(ctx, provider, search, status, assignee ?? undefined, hidden);
  }
  if (provider.kind === "professional" && assignee !== undefined) {
    return status === undefined
      ? leads.withIndex("by_professional_visibility_assignee_and_created", (q) => {
          const scoped = q.eq("professionalId", provider.id).eq("spamHidden", hidden);
          return assignee === null ? scoped.lte("assignment.memberId", null) : scoped.eq("assignment.memberId", assignee);
        }).order("desc")
      : leads.withIndex("by_professional_visibility_status_assignee_and_created", (q) => {
          const scoped = q.eq("professionalId", provider.id).eq("spamHidden", hidden).eq("status", status);
          return assignee === null ? scoped.lte("assignment.memberId", null) : scoped.eq("assignment.memberId", assignee);
        }).order("desc");
  }
  if (provider.kind === "professional") {
    return status === undefined
      ? leads.withIndex("by_professional_visibility_and_created", (q) =>
          q.eq("professionalId", provider.id).eq("spamHidden", hidden),
        ).order("desc")
      : leads.withIndex("by_professional_visibility_status_and_created", (q) =>
          q.eq("professionalId", provider.id).eq("spamHidden", hidden).eq("status", status),
        ).order("desc");
  }
  if (assignee !== undefined) {
    return status === undefined
      ? leads.withIndex("by_company_visibility_assignee_and_created", (q) => {
          const scoped = q.eq("companyId", provider.id).eq("spamHidden", hidden);
          return assignee === null ? scoped.lte("assignment.memberId", null) : scoped.eq("assignment.memberId", assignee);
        }).order("desc")
      : leads.withIndex("by_company_visibility_status_assignee_and_created", (q) => {
          const scoped = q.eq("companyId", provider.id).eq("spamHidden", hidden).eq("status", status);
          return assignee === null ? scoped.lte("assignment.memberId", null) : scoped.eq("assignment.memberId", assignee);
        }).order("desc");
  }
  return status === undefined
    ? leads.withIndex("by_company_visibility_and_created", (q) =>
        q.eq("companyId", provider.id).eq("spamHidden", hidden),
      ).order("desc")
    : leads.withIndex("by_company_visibility_status_and_created", (q) =>
        q.eq("companyId", provider.id).eq("spamHidden", hidden).eq("status", status),
      ).order("desc");
}

function searchLeadRows(
  ctx: QueryCtx,
  provider: LeadProviderRef,
  search: string,
  status: LeadStatus | undefined,
  assignee: LeadAssigneeFilter | "missing",
  hidden: LeadVisibility = undefined,
) {
  return ctx.db.query("leads").withSearchIndex("search_contact_name", (q) => {
    const matches = q.search("contactName", search);
    const scoped = (provider.kind === "professional"
      ? matches.eq("professionalId", provider.id)
      : matches.eq("companyId", provider.id)).eq("spamHidden", hidden);
    const stage = status === undefined ? scoped : scoped.eq("status", status);
    return assignee === undefined ? stage : stage.eq("assignment.memberId", assignee === "missing" ? undefined : assignee);
  });
}

async function listProviderLeadPage(
  ctx: QueryCtx,
  provider: LeadProviderRef,
  listing: { slug: string; displayName: string },
  args: {
    locale: AppLocale;
    status?: LeadStatus;
    search?: string;
    spam?: boolean;
    subject?: LeadSubject;
    paginationOpts: PaginationOptions;
  },
  assignee?: LeadAssigneeFilter,
) {
  const hidden: LeadVisibility = args.spam === true ? true : undefined;
  const search = normalizeLeadSearch(args.search);
  if (search === "") return { page: [], isDone: true, continueCursor: "" };

  const rows = providerLeadRows(ctx, provider, args.status, search, assignee ?? undefined, hidden);
  // Keep the same chronological (or search relevance) order across Leads
  // created without an assignee and Leads with an explicit unassignment.
  const { subject } = args;
  const result = assignee === null || subject !== undefined
    ? await rows.filter((q) => q.and(
        assignee !== null || q.or(
          q.eq(q.field("assignment.memberId"), undefined),
          q.eq(q.field("assignment.memberId"), null),
        ),
        // Same rule as `matchesLeadSubject`.
        subject === undefined || (subject === "equipment"
          ? q.or(
              q.neq(q.field("equipmentTypeId"), undefined),
              q.neq(q.field("companyEquipmentId"), undefined),
              q.eq(q.field("source"), "medical_equipment"),
            )
          : q.and(
              q.eq(q.field("equipmentTypeId"), undefined),
              q.eq(q.field("companyEquipmentId"), undefined),
              q.neq(q.field("source"), "medical_equipment"),
            )),
      )).paginate({
        ...args.paginationOpts,
        maximumRowsRead: Math.min(args.paginationOpts.maximumRowsRead ?? 240, 240),
      })
    : await rows.paginate(args.paginationOpts);
  const present = createLeadPresenter(ctx, args.locale);
  return {
    ...result,
    page: await Promise.all(result.page.map((lead) => present(lead, listing))),
  };
}

export const getLeadCounts = query({
  args: {
    provider: leadProviderValidator,
    search: v.optional(v.string()),
    assignmentScope: v.optional(leadAssignmentScopeValidator),
    subject: v.optional(leadSubjectValidator),
  },
  returns: v.object({ counts: statusCountsValidator, total: leadCountValidator, spam: leadCountValidator }),
  handler: async (ctx, { provider, search, assignmentScope, subject }) => {
    const access = await requireLeadProviderAccess(ctx, provider);
    const assignee = leadAssigneeFilter(access, assignmentScope);
    const term = normalizeLeadSearch(search);
    const limit = statusCountLimit + 1;
    // With a subject, only the latest rows are checked: a longer list shows a lower bound.
    const tally = (pages: Doc<"leads">[][]) => {
      const count = pages.flat().filter((lead) => matchesLeadSubject(lead, subject)).length;
      const more = subject !== undefined && pages.some((page) => page.length === limit);
      return { count: Math.min(count, statusCountLimit), capped: more || count > statusCountLimit };
    };
    const entries = await Promise.all(
      LEAD_STATUSES.map(async (status) => {
        let pages: Doc<"leads">[][] = [];
        if (term !== "") {
          if (term !== undefined && assignee === null) {
            pages = await Promise.all([
              searchLeadRows(ctx, provider, term, status, "missing").take(limit),
              searchLeadRows(ctx, provider, term, status, null).take(limit),
            ]);
          } else {
            pages = [await providerLeadRows(ctx, provider, status, term, assignee).take(limit)];
          }
        }
        return [status, tally(pages)] as const;
      }),
    );
    const counts = Object.fromEntries(entries) as Record<
      LeadStatus,
      { count: number; capped: boolean }
    >;
    const total = entries.reduce(
      (sum, [, stage]) => ({
        count: sum.count + stage.count,
        capped: sum.capped || stage.capped,
      }),
      { count: 0, capped: false },
    );
    // Leads hidden as spam stay out of `counts` and `total`; they have their own tally.
    let spamPages: Doc<"leads">[][] = [];
    if (term !== "") {
      if (term !== undefined && assignee === null) {
        spamPages = await Promise.all([
          searchLeadRows(ctx, provider, term, undefined, "missing", true).take(limit),
          searchLeadRows(ctx, provider, term, undefined, null, true).take(limit),
        ]);
      } else {
        spamPages = [await providerLeadRows(ctx, provider, undefined, term, assignee, true).take(limit)];
      }
    }
    return { counts, total, spam: tally(spamPages) };
  },
});

export const getLeadStatusHistory = query({
  args: {
    provider: leadProviderValidator,
    leadId: v.id("leads"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(leadStatusEventDtoValidator),
  handler: async (ctx, { provider, leadId, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    await requireProviderLead(ctx, provider, leadId);
    const result = await ctx.db.query("leadStatusEvents")
      .withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map(async (event) => ({
        id: event._id,
        previousStatus: "previousStatus" in event ? event.previousStatus : event.fromStatus,
        status: "status" in event ? event.status : event.toStatus,
        actorDisplayName: "actorDisplayName" in event
          ? event.actorDisplayName
          : (await ctx.db.get("countryUsers", event.actorCountryUserId))?.displayName ?? null,
        createdAt: event.createdAt,
      }))),
    };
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
    const members = await listProfessionalLeadMembers(ctx, professional._id);
    return {
      professionalId: professional._id,
      slug: professional.slug,
      displayName: professional.displayName,
      canAssign: members.length > 1,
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
      const { canAssign } = await requireCompanyLeadAccess(ctx, company._id);
      return {
        companyId: company._id,
        slug: company.slug,
        displayName: company.displayName,
        canAssign,
      };
    } catch {
      return null;
    }
  },
});

export const listProfessionalLeads = query({
  args: {
    professionalId: v.id("professionals"),
    locale: appLocaleValidator,
    status: v.optional(leadStatusValidator),
    search: v.optional(v.string()),
    /** List Leads hidden as spam instead of the default Leads. */
    spam: v.optional(v.boolean()),
    assignmentScope: v.optional(leadAssignmentScopeValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(leadDtoValidator),
  handler: async (ctx, args) => {
    assertLeadPageSize(args.paginationOpts);
    const access = await requireProfessionalLeadAccess(ctx, args.professionalId);
    const { professional } = access;
    return await listProviderLeadPage(
      ctx,
      { kind: "professional", id: professional._id },
      professional,
      args,
      professionalLeadAssigneeFilter(access, args.assignmentScope),
    );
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
    search: v.optional(v.string()),
    spam: v.optional(v.boolean()),
    assignmentScope: v.optional(companyLeadAssignmentScopeValidator),
    /** Only requests about equipment, or only the others. */
    subject: v.optional(leadSubjectValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(leadDtoValidator),
  handler: async (ctx, args) => {
    assertLeadPageSize(args.paginationOpts);
    const access = await requireCompanyLeadAccess(ctx, args.companyId);
    return await listProviderLeadPage(
      ctx,
      { kind: "company", id: access.company._id },
      access.company,
      args,
      companyLeadAssigneeFilter(access, args.assignmentScope),
    );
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
    const access = await requireCompanyLeadAccess(ctx, args.companyId);
    const lead = await requireCompanyLead(ctx, access, args.leadId);
    return await presentLead(
      ctx,
      lead,
      { slug: access.company.slug, displayName: access.company.displayName },
      args.locale,
    );
  },
});
