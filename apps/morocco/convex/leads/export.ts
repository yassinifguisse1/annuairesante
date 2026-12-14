import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { appLocaleValidator, getLocalizedName, type AppLocale } from "../localization";
import { leadAssigneeFilter, matchesLeadSubject, requireLeadProviderAccess, type LeadAssigneeFilter } from "./helpers";
import {
  leadAssignmentScopeValidator,
  leadProviderValidator,
  leadSourceValidator,
  leadStatusValidator,
  leadSubjectValidator,
  type LeadProviderRef,
  type LeadStatus,
} from "./validators";

/** Hard bound on exported Leads per CSV export call. */
export const MAXIMUM_EXPORT_LEADS = 200;

export const leadExportRowValidator = v.object({
  contactName: v.string(),
  contactEmail: v.union(v.string(), v.null()),
  contactPhone: v.union(v.string(), v.null()),
  status: leadStatusValidator,
  source: leadSourceValidator,
  message: v.string(),
  serviceName: v.union(v.string(), v.null()),
  equipmentName: v.union(v.string(), v.null()),
  cityName: v.union(v.string(), v.null()),
  createdAt: v.number(),
  updatedAt: v.number(),
});

type LeadVisibility = true | undefined;

function compareLeadsNewestFirst(a: Doc<"leads">, b: Doc<"leads">): number {
  return b.createdAt - a.createdAt || b._creationTime - a._creationTime;
}

async function takeProviderLeadsByVisibility(
  ctx: QueryCtx,
  provider: LeadProviderRef,
  status: LeadStatus | undefined,
  assignee: LeadAssigneeFilter,
  hidden: LeadVisibility,
  limit: number,
): Promise<Doc<"leads">[]> {
  const leads = ctx.db.query("leads");

  if (provider.kind === "professional" && assignee !== undefined) {
    const queryAssignee = (memberId: LeadAssigneeFilter) =>
      status === undefined
        ? leads
            .withIndex("by_professional_visibility_assignee_and_created", (q) =>
              q
                .eq("professionalId", provider.id)
                .eq("spamHidden", hidden)
                .eq("assignment.memberId", memberId),
            )
            .order("desc")
            .take(limit)
        : leads
            .withIndex("by_professional_visibility_status_assignee_and_created", (q) =>
              q
                .eq("professionalId", provider.id)
                .eq("spamHidden", hidden)
                .eq("status", status)
                .eq("assignment.memberId", memberId),
            )
            .order("desc")
            .take(limit);
    if (assignee !== null) return await queryAssignee(assignee);
    const [neverAssigned, cleared] = await Promise.all([queryAssignee(undefined), queryAssignee(null)]);
    return [...neverAssigned, ...cleared].sort(compareLeadsNewestFirst).slice(0, limit);
  }

  if (provider.kind === "professional") {
    return status === undefined
      ? await leads
          .withIndex("by_professional_visibility_and_created", (q) =>
            q.eq("professionalId", provider.id).eq("spamHidden", hidden),
          )
          .order("desc")
          .take(limit)
      : await leads
          .withIndex("by_professional_visibility_status_and_created", (q) =>
            q
              .eq("professionalId", provider.id)
              .eq("spamHidden", hidden)
              .eq("status", status),
          )
          .order("desc")
          .take(limit);
  }

  if (assignee === undefined) {
    return status === undefined
      ? await leads
          .withIndex("by_company_visibility_and_created", (q) =>
            q.eq("companyId", provider.id).eq("spamHidden", hidden),
          )
          .order("desc")
          .take(limit)
      : await leads
          .withIndex("by_company_visibility_status_and_created", (q) =>
            q
              .eq("companyId", provider.id)
              .eq("spamHidden", hidden)
              .eq("status", status),
          )
          .order("desc")
          .take(limit);
  }

  if (assignee === null) {
    const queryUnassigned = (memberId: null | undefined) =>
      status === undefined
        ? leads
            .withIndex("by_company_visibility_assignee_and_created", (q) =>
              q
                .eq("companyId", provider.id)
                .eq("spamHidden", hidden)
                .eq("assignment.memberId", memberId),
            )
            .order("desc")
            .take(limit)
        : leads
            .withIndex("by_company_visibility_status_assignee_and_created", (q) =>
              q
                .eq("companyId", provider.id)
                .eq("spamHidden", hidden)
                .eq("status", status)
                .eq("assignment.memberId", memberId),
            )
            .order("desc")
            .take(limit);

    const [neverAssigned, cleared] = await Promise.all([
      queryUnassigned(undefined),
      queryUnassigned(null),
    ]);
    return [...neverAssigned, ...cleared]
      .sort(compareLeadsNewestFirst)
      .slice(0, limit);
  }

  return status === undefined
    ? await leads
        .withIndex("by_company_visibility_assignee_and_created", (q) =>
          q
            .eq("companyId", provider.id)
            .eq("spamHidden", hidden)
            .eq("assignment.memberId", assignee),
        )
        .order("desc")
        .take(limit)
    : await leads
        .withIndex("by_company_visibility_status_assignee_and_created", (q) =>
          q
            .eq("companyId", provider.id)
            .eq("spamHidden", hidden)
            .eq("status", status)
            .eq("assignment.memberId", assignee),
        )
        .order("desc")
        .take(limit);
}

async function resolveLocalizedCatalogName(
  ctx: QueryCtx,
  table: "services" | "equipmentTypes" | "cities",
  id: Id<"services" | "equipmentTypes" | "cities"> | undefined,
  locale: AppLocale,
  cache: Map<string, Promise<string | null>>,
): Promise<string | null> {
  if (id === undefined) return null;
  const key = `${table}:${id}`;
  const existing = cache.get(key);
  if (existing !== undefined) return await existing;
  const pending = ctx.db
    .get(table, id)
    .then((record) => (record === null ? null : getLocalizedName(record, locale)));
  cache.set(key, pending);
  return await pending;
}

/**
 * Bounded, privacy-scoped export of a Provider's own Leads (up to 200 most
 * recent matching Leads via indexed `.take()`). Honors the `mine` and
 * `unassigned` scopes (Company Sales are always `mine`) and never exposes internal actor IDs, requester IDs, or normalized
 * email keys.
 */
export const exportProviderLeads = query({
  args: {
    provider: leadProviderValidator,
    locale: appLocaleValidator,
    status: v.optional(leadStatusValidator),
    assignmentScope: v.optional(leadAssignmentScopeValidator),
    includeSpam: v.optional(v.boolean()),
    /** Export only Leads hidden as spam (matches the Spam filter view). */
    spamOnly: v.optional(v.boolean()),
    subject: v.optional(leadSubjectValidator),
  },
  returns: v.object({
    rows: v.array(leadExportRowValidator),
    truncated: v.boolean(),
  }),
  handler: async (
    ctx,
    { provider, locale, status, assignmentScope, includeSpam, spamOnly, subject },
  ) => {
    const access = await requireLeadProviderAccess(ctx, provider);
    const assignee = leadAssigneeFilter(access, assignmentScope);

    const readLimit = MAXIMUM_EXPORT_LEADS + 1;
    let candidates: Doc<"leads">[];
    if (spamOnly === true) {
      candidates = await takeProviderLeadsByVisibility(
        ctx,
        provider,
        status,
        assignee,
        true,
        readLimit,
      );
    } else if (includeSpam === true) {
      const [visible, hidden] = await Promise.all([
        takeProviderLeadsByVisibility(ctx, provider, status, assignee, undefined, readLimit),
        takeProviderLeadsByVisibility(ctx, provider, status, assignee, true, readLimit),
      ]);
      candidates = [...visible, ...hidden].sort(compareLeadsNewestFirst);
    } else {
      candidates = await takeProviderLeadsByVisibility(
        ctx,
        provider,
        status,
        assignee,
        undefined,
        readLimit,
      );
    }

    const truncated = candidates.length > MAXIMUM_EXPORT_LEADS;
    const selected = candidates
      .slice(0, MAXIMUM_EXPORT_LEADS)
      .filter((lead) => matchesLeadSubject(lead, subject));
    const catalogCache = new Map<string, Promise<string | null>>();

    const rows = await Promise.all(
      selected.map(async (lead) => {
        const [serviceName, equipmentTypeName, cityName] = await Promise.all([
          resolveLocalizedCatalogName(ctx, "services", lead.serviceId, locale, catalogCache),
          resolveLocalizedCatalogName(ctx, "equipmentTypes", lead.equipmentTypeId, locale, catalogCache),
          resolveLocalizedCatalogName(ctx, "cities", lead.cityId, locale, catalogCache),
        ]);
        return {
          contactName: lead.contactName,
          contactEmail: lead.contactEmail ?? null,
          contactPhone: lead.contactPhone ?? null,
          status: lead.status,
          source: lead.source,
          message: lead.message,
          serviceName,
          equipmentName: lead.equipmentName ?? equipmentTypeName,
          cityName,
          createdAt: lead.createdAt,
          updatedAt: lead.updatedAt,
        };
      }),
    );

    return { rows, truncated };
  },
});
