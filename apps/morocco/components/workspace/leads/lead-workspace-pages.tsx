"use client";

import { useQuery } from "convex/react";
import { useLocale } from "next-intl";

import { LeadDetailView } from "@/components/workspace/leads/lead-detail-view";
import {
  LeadAccessDenied,
  LeadRouteLoading,
} from "@/components/workspace/leads/lead-route-states";
import { LeadWorkspaceView } from "@/components/workspace/leads/lead-workspace-view";
import { RequireAuth } from "@/components/workspace/require-auth";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadProviderRef } from "@/convex/leads/validators";
import { leadRouteHref, type LeadRouteSelection } from "@/domain/lead-display";
import { isSupportedLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

type ProviderKind = LeadProviderRef["kind"];
type LeadWorkspaceContext = {
  backHref: string;
  detailHref: (leadId: string) => string;
  inboxHref: string;
  provider: LeadProviderRef;
  providerName: string;
};

type LeadRouteProps = {
  selection: LeadRouteSelection;
  slug: string;
};

type LeadDetailRouteProps = LeadRouteProps & { leadId: string };

function useLeadWorkspaceContext(kind: ProviderKind, slug: string): LeadWorkspaceContext | null | undefined {
  const professional = useQuery(
    api.leads.queries.getProfessionalLeadContextBySlug,
    kind === "professional" ? { slug } : "skip",
  );
  const company = useQuery(
    api.leads.queries.getCompanyLeadContextBySlug,
    kind === "company" ? { slug } : "skip",
  );

  if (kind === "professional") {
    if (!professional) return professional;
    return {
      backHref: pathnames.workspaceProfessional(professional.slug),
      detailHref: (leadId) => pathnames.workspaceProfessionalLead(professional.slug, leadId),
      inboxHref: pathnames.workspaceProfessionalLeads(professional.slug),
      provider: { kind, id: professional.professionalId },
      providerName: professional.displayName,
    };
  }

  if (!company) return company;
  return {
    backHref: pathnames.workspaceCompany(company.slug),
    detailHref: (leadId) => pathnames.workspaceCompanyLead(company.slug, leadId),
    inboxHref: pathnames.workspaceCompanyLeads(company.slug),
    provider: { kind, id: company.companyId },
    providerName: company.displayName,
  };
}

export function ProfessionalLeadInboxPage(props: LeadRouteProps) {
  return (
    <RequireAuth>
      <LeadWorkspaceContent {...props} kind="professional" />
    </RequireAuth>
  );
}

export function CompanyLeadInboxPage(props: LeadRouteProps) {
  return (
    <RequireAuth>
      <LeadWorkspaceContent {...props} kind="company" />
    </RequireAuth>
  );
}

function LeadWorkspaceContent({ kind, selection, slug }: LeadRouteProps & { kind: ProviderKind }) {
  const context = useLeadWorkspaceContext(kind, slug);
  if (context === undefined) return <LeadRouteLoading />;
  if (context === null) return <LeadAccessDenied />;

  return <LeadWorkspaceView key={context.provider.id} {...context} selection={selection} />;
}

export function ProfessionalLeadDetailPage(props: LeadDetailRouteProps) {
  return (
    <RequireAuth>
      <LeadDetailContent {...props} kind="professional" />
    </RequireAuth>
  );
}

export function CompanyLeadDetailPage(props: LeadDetailRouteProps) {
  return (
    <RequireAuth>
      <LeadDetailContent {...props} kind="company" />
    </RequireAuth>
  );
}

function LeadDetailContent({
  kind,
  leadId,
  selection,
  slug,
}: LeadDetailRouteProps & { kind: ProviderKind }) {
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const context = useLeadWorkspaceContext(kind, slug);
  const provider = context?.provider;
  const id = leadId as Id<"leads">;
  const professionalLead = useQuery(
    api.leads.queries.getProfessionalLead,
    provider?.kind === "professional" ? { professionalId: provider.id, leadId: id, locale } : "skip",
  );
  const companyLead = useQuery(
    api.leads.queries.getCompanyLead,
    provider?.kind === "company" ? { companyId: provider.id, leadId: id, locale } : "skip",
  );
  const lead = kind === "professional" ? professionalLead : companyLead;

  if (context === null) return <LeadAccessDenied />;
  if (context === undefined || lead === undefined) return <LeadRouteLoading />;

  return (
    <LeadDetailView
      backHref={leadRouteHref(context.inboxHref, selection)}
      lead={lead}
      provider={context.provider}
    />
  );
}
