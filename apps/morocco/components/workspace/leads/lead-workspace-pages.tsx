"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";

import { LeadDetailView } from "@/components/workspace/leads/lead-detail-view";
import { CompanyLeadAssignmentPanel } from "@/components/workspace/leads/company-lead-assignment-panel";
import {
  CompanyLeadCrmSections,
  ProfessionalLeadCrmSections,
} from "@/components/workspace/leads/lead-crm-sections";
import { LeadInboxView } from "@/components/workspace/leads/lead-inbox-view";
import { LeadPipelineView } from "@/components/workspace/leads/lead-pipeline-view";
import {
  LeadAccessDenied,
  LeadRouteLoading,
} from "@/components/workspace/leads/lead-route-states";
import { LeadViewNav } from "@/components/workspace/leads/lead-view-nav";
import { RequireAuth } from "@/components/workspace/require-auth";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  LeadStatusFilter,
  LeadWorkspaceView,
} from "@/domain/lead-display";
import { isSupportedLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

const LEAD_PAGE_SIZE = 24;

function filterQuery(filter: LeadStatusFilter): string {
  return filter === "all" ? "" : `?status=${encodeURIComponent(filter)}`;
}

export function ProfessionalLeadInboxPage({
  slug,
  statusFilter,
  view,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
  view: LeadWorkspaceView;
}) {
  return (
    <RequireAuth>
      <ProfessionalLeadInboxContent slug={slug} statusFilter={statusFilter} view={view} />
    </RequireAuth>
  );
}

function ProfessionalLeadInboxContent({
  slug,
  statusFilter,
  view,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
  view: LeadWorkspaceView;
}) {
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useQuery(
    api.leads.queries.getProfessionalLeadContextBySlug,
    { slug },
  );
  const page = usePaginatedQuery(
    api.leads.queries.listProfessionalLeads,
    context && view === "inbox"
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
  const pipelineHref = pathnames.workspaceProfessionalLeadsPipeline(context.slug);

  if (view === "pipeline") {
    return (
      <LeadPipelineView
        buildDetailHref={(leadId) =>
          pathnames.workspaceProfessionalLead(context.slug, leadId)
        }
        inboxHref={inboxHref}
        pipelineHref={pipelineHref}
        providerName={context.displayName}
        target={{ type: "professional", professionalId: context.professionalId }}
      />
    );
  }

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
      viewNav={
        <LeadViewNav
          active="inbox"
          inboxHref={inboxHref}
          pipelineHref={pipelineHref}
        />
      }
    />
  );
}

export function CompanyLeadInboxPage({
  slug,
  statusFilter,
  view,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
  view: LeadWorkspaceView;
}) {
  return (
    <RequireAuth>
      <CompanyLeadInboxContent slug={slug} statusFilter={statusFilter} view={view} />
    </RequireAuth>
  );
}

function CompanyLeadInboxContent({
  slug,
  statusFilter,
  view,
}: {
  slug: string;
  statusFilter: LeadStatusFilter;
  view: LeadWorkspaceView;
}) {
  const t = useTranslations("leadsInbox");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useQuery(api.leads.queries.getCompanyLeadContextBySlug, {
    slug,
  });
  const page = usePaginatedQuery(
    api.leads.queries.listCompanyLeads,
    context && view === "inbox"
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
  const pipelineHref = pathnames.workspaceCompanyLeadsPipeline(context.slug);

  if (view === "pipeline") {
    return (
      <LeadPipelineView
        buildDetailHref={(leadId) =>
          pathnames.workspaceCompanyLead(context.slug, leadId)
        }
        inboxHref={inboxHref}
        pipelineHref={pipelineHref}
        providerName={context.displayName}
        showAssignment={context.accessScope === "company_wide"}
        target={{ type: "company", companyId: context.companyId }}
        {...(context.accessScope === "assigned_only"
          ? { heading: t("myLeadsPipelineHeading") }
          : {})}
      />
    );
  }

  return (
    <LeadInboxView
      backHref={
        context.accessScope === "assigned_only"
          ? pathnames.workspaceHome
          : pathnames.workspaceCompany(context.slug)
      }
      buildDetailHref={(leadId) => pathnames.workspaceCompanyLead(context.slug, leadId)}
      buildFilterHref={(filter) => `${inboxHref}${filterQuery(filter)}`}
      leads={page.results}
      onLoadMore={() => page.loadMore(LEAD_PAGE_SIZE)}
      paginationStatus={page.status}
      providerName={context.displayName}
      showAssignment={context.accessScope === "company_wide"}
      statusFilter={statusFilter}
      {...(context.accessScope === "assigned_only"
        ? {
            heading: t("myLeadsHeading"),
            subtitle: t("myLeadsSubtitle"),
            emptyTitle: t("myLeadsEmptyTitle"),
            emptyDescription: t("myLeadsEmptyDescription"),
          }
        : {})}
      viewNav={
        <LeadViewNav
          active="inbox"
          inboxHref={inboxHref}
          pipelineHref={pipelineHref}
        />
      }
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
      crmSections={
        <ProfessionalLeadCrmSections
          leadCreatedAt={lead.createdAt}
          leadId={lead.id}
          professionalId={context.professionalId}
        />
      }
      lead={lead}
      target={{ type: "professional", professionalId: context.professionalId }}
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
    api.leads.queries.getCompanyLeadForWorkspace,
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
  if (lead === null) return <LeadAccessDenied />;
  return (
    <LeadDetailView
      assignmentPanel={
        <CompanyLeadAssignmentPanel
          assignment={lead.assignment}
          canManage={context.accessScope === "company_wide"}
          companyId={context.companyId}
          leadId={lead.id}
        />
      }
      backHref={pathnames.workspaceCompanyLeads(context.slug)}
      crmSections={
        <CompanyLeadCrmSections
          companyId={context.companyId}
          leadCreatedAt={lead.createdAt}
          leadId={lead.id}
        />
      }
      lead={lead}
      target={{ type: "company", companyId: context.companyId }}
    />
  );
}
