import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { ConvexError, v } from "convex/values";

import { leadMonthKey } from "../../lib/lead-calendar";
import type { Doc, Id } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { appLocaleValidator, getLocalizedName, type AppLocale } from "../localization";
import {
  adminLeadCityOptionValidator,
  adminLeadDetailValidator,
  adminLeadFilterValidator,
  adminLeadOversightRowValidator,
  adminLeadProviderOptionValidator,
  adminLeadStatsValidator,
  type AdminLeadFilters,
  type AdminLeadOversightRow,
} from "./adminValidators";
import { assertLeadPageSize } from "./helpers";
import { LEAD_STATUSES, leadTargetTypeValidator, type LeadProviderRef, type LeadStatus } from "./validators";

const MAXIMUM_STAT_CANDIDATES = 2_000;
const MAXIMUM_STAT_BYTES = 5_000_000;
const MAXIMUM_HISTORY_SIZE = 20;
const FILTER_OPTION_LIMIT = 8;
const UNATTENDED_AGE_MS = 24 * 60 * 60 * 1_000;
const MAXIMUM_DATE = 8_640_000_000_000_000;

function validateFilters({ targetType, provider, fromAt, toAt }: AdminLeadFilters) {
  if (!Number.isSafeInteger(fromAt) || !Number.isSafeInteger(toAt) ||
    fromAt < 0 || toAt > MAXIMUM_DATE || fromAt >= toAt ||
    (provider && targetType && provider.kind !== targetType)) {
    throw new ConvexError({ code: "INVALID_LEAD_FILTERS", message: "Choose valid filters and a valid date range." });
  }
}

function catalogSearchTerm(term: string) {
  return term.trim().slice(0, 100).match(/[\p{L}\p{N}\p{M}]+/gu)?.slice(0, 16).join(" ") ?? "";
}

function candidateLeads(ctx: QueryCtx, { provider, targetType, cityId, status, fromAt, toAt }: AdminLeadFilters) {
  const leads = ctx.db.query("leads");
  // Lists and statistics skip Leads that Providers hid as spam through the `spamHidden` index prefix.
  if (provider?.kind === "professional") {
    return (status === undefined
      ? leads.withIndex("by_professional_visibility_and_created", (q) =>
        q.eq("professionalId", provider.id).eq("spamHidden", undefined).gte("createdAt", fromAt).lt("createdAt", toAt))
      : leads.withIndex("by_professional_visibility_status_and_created", (q) =>
        q.eq("professionalId", provider.id).eq("spamHidden", undefined).eq("status", status)
          .gte("createdAt", fromAt).lt("createdAt", toAt)))
      .order("desc");
  }
  if (provider?.kind === "company") {
    return (status === undefined
      ? leads.withIndex("by_company_visibility_and_created", (q) =>
        q.eq("companyId", provider.id).eq("spamHidden", undefined).gte("createdAt", fromAt).lt("createdAt", toAt))
      : leads.withIndex("by_company_visibility_status_and_created", (q) =>
        q.eq("companyId", provider.id).eq("spamHidden", undefined).eq("status", status)
          .gte("createdAt", fromAt).lt("createdAt", toAt)))
      .order("desc");
  }
  if (cityId !== undefined) {
    return leads.withIndex("by_visibility_city_and_created", (q) =>
      q.eq("spamHidden", undefined).eq("cityId", cityId).gte("createdAt", fromAt).lt("createdAt", toAt)).order("desc");
  }
  if (targetType !== undefined && status !== undefined) {
    return leads.withIndex("by_visibility_target_type_status_and_created", (q) =>
      q.eq("spamHidden", undefined).eq("targetType", targetType).eq("status", status)
        .gte("createdAt", fromAt).lt("createdAt", toAt)).order("desc");
  }
  if (targetType !== undefined) {
    return leads.withIndex("by_visibility_target_type_and_created", (q) =>
      q.eq("spamHidden", undefined).eq("targetType", targetType).gte("createdAt", fromAt).lt("createdAt", toAt))
      .order("desc");
  }
  if (status !== undefined) {
    return leads.withIndex("by_visibility_status_and_created", (q) =>
      q.eq("spamHidden", undefined).eq("status", status).gte("createdAt", fromAt).lt("createdAt", toAt)).order("desc");
  }
  return leads.withIndex("by_visibility_and_created", (q) =>
    q.eq("spamHidden", undefined).gte("createdAt", fromAt).lt("createdAt", toAt)).order("desc");
}

const MAXIMUM_SPAM_CANDIDATES = 1_000;

/**
 * Counts only, never Lead contents: how many Leads in the period Providers
 * marked as spam, and how many automatic signals flagged as suspected, by month.
 */
async function countSpamLeads(ctx: QueryCtx, filters: AdminLeadFilters) {
  const { provider, targetType, cityId, status, fromAt, toAt } = filters;
  const matches = (lead: Doc<"leads">) =>
    (provider === undefined || (provider.kind === "professional"
      ? lead.targetType === "professional" && lead.professionalId === provider.id
      : lead.targetType === "company" && lead.companyId === provider.id)) &&
    (targetType === undefined || lead.targetType === targetType) &&
    (cityId === undefined || lead.cityId === cityId) &&
    (status === undefined || lead.status === status);
  const [spam, suspected] = await Promise.all((["spam", "suspected"] as const).map((state) =>
    ctx.db.query("leads").withIndex("by_spam_state_and_created", (q) =>
      q.eq("spamState", state).gte("createdAt", fromAt).lt("createdAt", toAt))
      .order("desc")
      .take(MAXIMUM_SPAM_CANDIDATES + 1)));
  const byMonth = new Map<number, number>();
  const spamLeads = spam!.slice(0, MAXIMUM_SPAM_CANDIDATES).filter(matches);
  for (const lead of spamLeads) {
    const month = leadMonthKey(lead.createdAt);
    if (byMonth.has(month) || byMonth.size < 6) byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
  }
  return {
    total: spamLeads.length,
    suspected: suspected!.slice(0, MAXIMUM_SPAM_CANDIDATES).filter(matches).length,
    volumes: [...byMonth.entries()].reverse().map(([month, count]) => ({ month, count })),
    capped: spam!.length > MAXIMUM_SPAM_CANDIDATES || suspected!.length > MAXIMUM_SPAM_CANDIDATES,
  };
}

function providerRef(lead: Doc<"leads">): LeadProviderRef {
  return lead.targetType === "professional"
    ? { kind: "professional", id: lead.professionalId }
    : { kind: "company", id: lead.companyId };
}

function providerOption(provider: LeadProviderRef, { slug, displayName }: { slug: string; displayName: string }) {
  return { provider, slug, displayName };
}

function cityOption(city: Doc<"cities">, locale: AppLocale) {
  return { id: city._id, slug: city.slug, name: getLocalizedName(city, locale) ?? city.slug };
}

function createAdminLeadPresenter(ctx: QueryCtx, locale: AppLocale) {
  const providers = new Map<LeadProviderRef["id"], Promise<Doc<"professionals"> | Doc<"companies"> | null>>();
  const cities = new Map<Id<"cities">, Promise<Doc<"cities"> | null>>();

  return async function presentAdminLead(lead: Doc<"leads">): Promise<AdminLeadOversightRow> {
    const ref = providerRef(lead);
    let pendingProvider = providers.get(ref.id);
    if (pendingProvider === undefined) {
      pendingProvider = ref.kind === "professional"
        ? ctx.db.get("professionals", ref.id)
        : ctx.db.get("companies", ref.id);
      providers.set(ref.id, pendingProvider);
    }
    let pendingCity = lead.cityId === undefined ? undefined : cities.get(lead.cityId);
    if (lead.cityId !== undefined && pendingCity === undefined) {
      pendingCity = ctx.db.get("cities", lead.cityId);
      cities.set(lead.cityId, pendingCity);
    }
    const [provider, city] = await Promise.all([pendingProvider, pendingCity]);
    return {
      id: lead._id,
      targetType: lead.targetType,
      provider: provider === null ? null : providerOption(ref, provider),
      city: city ? cityOption(city, locale) : null,
      status: lead.status,
      source: lead.source,
      assignment: lead.targetType === "company"
        ? (lead.assignment?.memberId ? "assigned" : "unassigned")
        : null,
      createdAt: lead.createdAt,
      updatedAt: lead.updatedAt,
    };
  };
}

export const getAdminLeadOversightAccess = query({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await requirePermission(ctx, "admin.leads.review");
    return null;
  },
});

export const listAdminLeadOversight = query({
  args: {
    filters: adminLeadFilterValidator,
    locale: appLocaleValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminLeadOversightRowValidator),
  handler: async (ctx, { filters, locale, paginationOpts }) => {
    await requirePermission(ctx, "admin.leads.review");
    validateFilters(filters);
    assertLeadPageSize(paginationOpts);
    const { cityId, provider, targetType, status } = filters;
    const candidates = candidateLeads(ctx, filters);
    // There is no compound index for a Provider and a city. Only apply the
    // remaining conditions to an indexed city or Provider range.
    const matching = cityId === undefined ? candidates : candidates.filter((q) => {
      if (provider !== undefined) return q.eq(q.field("cityId"), cityId);
      return q.and(
        targetType === undefined ? true : q.eq(q.field("targetType"), targetType),
        status === undefined ? true : q.eq(q.field("status"), status),
      );
    });
    const result = await matching.paginate({
      ...paginationOpts,
      maximumRowsRead: 500,
      maximumBytesRead: 2_000_000,
    });

    return { ...result, page: await Promise.all(result.page.map(createAdminLeadPresenter(ctx, locale))) };
  },
});

export const getAdminLeadOversightStats = query({
  args: { filters: adminLeadFilterValidator, observedAt: v.number() },
  returns: adminLeadStatsValidator,
  handler: async (ctx, { filters, observedAt }) => {
    await requirePermission(ctx, "admin.leads.review");
    validateFilters(filters);
    if (!Number.isSafeInteger(observedAt) || observedAt < 0) {
      throw new ConvexError({ code: "INVALID_LEAD_FILTERS", message: "The observation time is invalid." });
    }

    const measurementTime = Math.min(observedAt, Date.now());
    const unattendedBefore = measurementTime - UNATTENDED_AGE_MS;
    const counts = new Map<LeadStatus, number>(LEAD_STATUSES.map((status) => [status, 0]));
    const byMonth = new Map<number, number>();
    const { page: candidates, isDone } = await candidateLeads(ctx, filters).paginate({
      cursor: null,
      numItems: MAXIMUM_STAT_CANDIDATES,
      maximumRowsRead: MAXIMUM_STAT_CANDIDATES + 1,
      maximumBytesRead: MAXIMUM_STAT_BYTES,
    });
    let total = 0;
    let unattended = 0;
    for (const lead of candidates) {
      if (filters.cityId !== undefined && lead.cityId !== filters.cityId ||
        filters.targetType !== undefined && lead.targetType !== filters.targetType ||
        filters.status !== undefined && lead.status !== filters.status) continue;

      total++;
      counts.set(lead.status, (counts.get(lead.status) ?? 0) + 1);
      if (lead.status === "new" && lead.createdAt <= unattendedBefore) unattended++;

      const month = leadMonthKey(lead.createdAt);
      if (byMonth.has(month) || byMonth.size < 6) byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
    }
    const spam = await countSpamLeads(ctx, filters);
    return {
      total,
      unattended,
      spam,
      statuses: LEAD_STATUSES.map((status) => ({ status, count: counts.get(status) ?? 0 })),
      volumes: [...byMonth.entries()].reverse().map(([month, count]) => ({ month, count })),
      capped: !isDone,
      examined: candidates.length,
      observedAt: measurementTime,
    };
  },
});

export const getAdminLeadOversightDetail = query({
  args: { leadId: v.id("leads"), locale: appLocaleValidator },
  returns: v.union(adminLeadDetailValidator, v.null()),
  handler: async (ctx, { leadId, locale }) => {
    await requirePermission(ctx, "admin.leads.review");
    const lead = await ctx.db.get("leads", leadId);
    if (lead === null) return null;

    const [summary, statusHistory] = await Promise.all([
      createAdminLeadPresenter(ctx, locale)(lead),
      ctx.db.query("leadStatusEvents").withIndex("by_lead_and_created_at", (q) =>
        q.eq("leadId", leadId)).order("desc").take(MAXIMUM_HISTORY_SIZE),
    ]);

    return {
      lead: summary,
      statusHistory: statusHistory.map((event) => ({
        previousStatus: "previousStatus" in event ? event.previousStatus : event.fromStatus,
        status: "status" in event ? event.status : event.toStatus,
        createdAt: event.createdAt,
      })),
    };
  },
});

export const searchAdminLeadProviders = query({
  args: { term: v.string(), targetType: v.optional(leadTargetTypeValidator) },
  returns: v.array(adminLeadProviderOptionValidator),
  handler: async (ctx, { term, targetType }) => {
    await requirePermission(ctx, "admin.leads.review");
    const search = catalogSearchTerm(term);
    if (search.length < 2) return [];
    const [professionals, companies] = await Promise.all([
      targetType === "company" ? [] : ctx.db.query("professionals").withSearchIndex("search_display_name", (q) =>
        q.search("displayName", search)).take(FILTER_OPTION_LIMIT),
      targetType === "professional" ? [] : ctx.db.query("companies").withSearchIndex("search_display_name", (q) =>
        q.search("displayName", search)).take(FILTER_OPTION_LIMIT),
    ]);
    return [
      ...professionals.map((row) => providerOption({ kind: "professional", id: row._id }, row)),
      ...companies.map((row) => providerOption({ kind: "company", id: row._id }, row)),
    ];
  },
});

export const searchAdminLeadCities = query({
  args: { term: v.string(), locale: appLocaleValidator },
  returns: v.array(adminLeadCityOptionValidator),
  handler: async (ctx, { term, locale }) => {
    await requirePermission(ctx, "admin.leads.review");
    const search = catalogSearchTerm(term);
    if (search.length < 2) return [];

    const [localized, french] = await Promise.all([
      locale === "ar" ? ctx.db.query("cities").withSearchIndex("search_name_ar", (q) =>
        q.search("nameAr", search)).take(FILTER_OPTION_LIMIT)
        : locale === "en" ? ctx.db.query("cities").withSearchIndex("search_name_en", (q) =>
          q.search("nameEn", search)).take(FILTER_OPTION_LIMIT)
        : [],
      ctx.db.query("cities").withSearchIndex("search_name_fr", (q) =>
        q.search("nameFr", search)).take(FILTER_OPTION_LIMIT),
    ]);
    const matches = new Map(localized.map((row) => [row._id, row]));
    for (const row of french) if (!matches.has(row._id)) matches.set(row._id, row);
    return [...matches.values()].slice(0, FILTER_OPTION_LIMIT).map((row) => cityOption(row, locale));
  },
});
