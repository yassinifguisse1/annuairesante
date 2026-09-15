"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { useLocale } from "next-intl";

import { LeadDetailView } from "@/components/workspace/leads/lead-detail-view";
import { LeadInboxView } from "@/components/workspace/leads/lead-inbox-view";
import {
  LeadAccessDenied,
  LeadRouteLoading,
} from "@/components/workspace/leads/lead-route-states";
import { RequireAuth } from "@/components/workspace/require-auth";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadStatusFilter } from "@/domain/lead-display";
import { isSupportedLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

const LEAD_PAGE_SIZE = 24;

function filterQuery(filter: LeadStatusFilter): string {
  return filter === "all" ? "" : `?status=${encodeURIComponent(filter)}`;
}

export function ProfessionalLeadInboxPage({
  slug,
  statusFilter,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
}) {
  return (
    <RequireAuth>
      <ProfessionalLeadInboxContent slug={slug} statusFilter={statusFilter} />
    </RequireAuth>
  );
}

function ProfessionalLeadInboxContent({
  slug,
  statusFilter,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
}) {
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useQuery(
    api.leads.queries.getProfessionalLeadContextBySlug,
    { slug },
  );
  const page = usePaginatedQuery(
    api.leads.queries.listProfessionalLeads,
    context
      ? {
          professionalId: context.professionalId,
          locale,
          ...(statusFilter === "all" ? {} : { status: statusFilter }),
        }
      : "skip",
    { initialNumItems: LEAD_PAGE_SIZE },
  );

  if (context === undefined) return <LeadRouteLoading />;
  if (context === null) return <LeadAccessDenied />;

  const inboxHref = pathnames.workspaceProfessionalLeads(context.slug);
  return (
    <LeadInboxView
      backHref={pathnames.workspaceProfessional(context.slug)}
      buildDetailHref={(leadId) =>
        pathnames.workspaceProfessionalLead(context.slug, leadId)
      }
      buildFilterHref={(filter) => `${inboxHref}${filterQuery(filter)}`}
      leads={page.results}
      onLoadMore={() => page.loadMore(LEAD_PAGE_SIZE)}
      paginationStatus={page.status}
      providerName={context.displayName}
      statusFilter={statusFilter}
    />
  );
}

export function CompanyLeadInboxPage({
  slug,
  statusFilter,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
}) {
  return (
    <RequireAuth>
      <CompanyLeadInboxContent slug={slug} statusFilter={statusFilter} />
    </RequireAuth>
  );
}

function CompanyLeadInboxContent({
  slug,
  statusFilter,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
}) {
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useQuery(api.leads.queries.getCompanyLeadContextBySlug, {
    slug,
  });
  const page = usePaginatedQuery(
    api.leads.queries.listCompanyLeads,
    context
      ? {
          companyId: context.companyId,
          locale,
          ...(statusFilter === "all" ? {} : { status: statusFilter }),
        }
      : "skip",
    { initialNumItems: LEAD_PAGE_SIZE },
  );

  if (context === undefined) return <LeadRouteLoading />;
  if (context === null) return <LeadAccessDenied />;

  const inboxHref = pathnames.workspaceCompanyLeads(context.slug);
  return (
    <LeadInboxView
      backHref={pathnames.workspaceCompany(context.slug)}
      buildDetailHref={(leadId) => pathnames.workspaceCompanyLead(context.slug, leadId)}
      buildFilterHref={(filter) => `${inboxHref}${filterQuery(filter)}`}
      leads={page.results}
      onLoadMore={() => page.loadMore(LEAD_PAGE_SIZE)}
      paginationStatus={page.status}
      providerName={context.displayName}
      statusFilter={statusFilter}
    />
  );
}

export function ProfessionalLeadDetailPage({
  slug,
  leadId,
}: {
  slug: string;
  leadId: string;
}) {
  return (
    <RequireAuth>
      <ProfessionalLeadDetailContent leadId={leadId} slug={slug} />
    </RequireAuth>
  );
}

function ProfessionalLeadDetailContent({
  slug,
  leadId,
}: {
  slug: string;
  leadId: string;
}) {
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useQuery(
    api.leads.queries.getProfessionalLeadContextBySlug,
    { slug },
  );
  const lead = useQuery(
    api.leads.queries.getProfessionalLead,
    context
      ? {
          professionalId: context.professionalId,
          leadId: leadId as Id<"leads">,
          locale,
        }
      : "skip",
  );

  if (context === undefined) return <LeadRouteLoading />;
  if (context === null) return <LeadAccessDenied />;
  if (lead === undefined) return <LeadRouteLoading />;
  return (
    <LeadDetailView
      backHref={pathnames.workspaceProfessionalLeads(context.slug)}
      lead={lead}
    />
  );
}

export function CompanyLeadDetailPage({
  slug,
  leadId,
}: {
  slug: string;
  leadId: string;
}) {
  return (
    <RequireAuth>
      <CompanyLeadDetailContent leadId={leadId} slug={slug} />
    </RequireAuth>
  );
}

function CompanyLeadDetailContent({
  slug,
  leadId,
}: {
  slug: string;
  leadId: string;
}) {
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useQuery(api.leads.queries.getCompanyLeadContextBySlug, {
    slug,
  });
  const lead = useQuery(
    api.leads.queries.getCompanyLead,
    context
      ? {
          companyId: context.companyId,
          leadId: leadId as Id<"leads">,
          locale,
        }
      : "skip",
  );

  if (context === undefined) return <LeadRouteLoading />;
  if (context === null) return <LeadAccessDenied />;
  if (lead === undefined) return <LeadRouteLoading />;
  return (
    <LeadDetailView
      backHref={pathnames.workspaceCompanyLeads(context.slug)}
      lead={lead}
    />
  );
}
