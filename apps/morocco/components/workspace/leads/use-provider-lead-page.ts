"use client";

import { usePaginatedQuery } from "convex/react";
import { useLocale } from "next-intl";

import { api } from "@/convex/_generated/api";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import type { LeadAssignmentScope } from "@/domain/lead-display";
import { isSupportedLocale } from "@/i18n/locales";

export type LeadPage = {
  leads: LeadDto[];
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  onLoadMore: () => void;
};

export function useProviderLeadPage(
  provider: LeadProviderRef,
  status: LeadStatus | undefined,
  search: string | undefined,
  pageSize: number,
  assignmentScope: LeadAssignmentScope | undefined,
  spam = false,
): LeadPage {
  const activeLocale = useLocale();
  const locale = isSupportedLocale(activeLocale) ? activeLocale : "fr";
  const filters = {
    locale,
    ...(status === undefined ? {} : { status }),
    ...(search === undefined ? {} : { search }),
    ...(spam ? { spam } : {}),
  };
  const professionalPage = usePaginatedQuery(
    api.leads.queries.listProfessionalLeads,
    provider.kind === "professional" ? { professionalId: provider.id, ...filters } : "skip",
    { initialNumItems: pageSize },
  );
  const companyPage = usePaginatedQuery(
    api.leads.queries.listCompanyLeads,
    provider.kind === "company" ? {
      companyId: provider.id,
      ...filters,
      ...(assignmentScope === undefined ? {} : { assignmentScope }),
    } : "skip",
    { initialNumItems: pageSize },
  );

  const page = provider.kind === "professional" ? professionalPage : companyPage;
  return {
    leads: page.results,
    paginationStatus: page.status,
    onLoadMore: () => page.loadMore(pageSize),
  };
}
