"use client";

import { usePaginatedQuery } from "convex/react";
import { useLocale } from "next-intl";
import { useEffect } from "react";

import { api } from "@/convex/_generated/api";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import type { LeadAssignmentScope, LeadSubject } from "@/domain/lead-display";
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
  subject: LeadSubject | undefined,
  spam = false,
): LeadPage {
  const activeLocale = useLocale();
  const locale = isSupportedLocale(activeLocale) ? activeLocale : "fr";
  const filters = {
    locale,
    ...(status === undefined ? {} : { status }),
    ...(search === undefined ? {} : { search }),
    ...(spam ? { spam } : {}),
    ...(assignmentScope === undefined ? {} : { assignmentScope }),
  };
  const professionalPage = usePaginatedQuery(
    api.leads.queries.listProfessionalLeads,
    provider.kind === "professional" ? { professionalId: provider.id, ...filters } : "skip",
    { initialNumItems: pageSize },
  );
  const companyPage = usePaginatedQuery(
    api.leads.queries.listCompanyLeads,
    provider.kind === "company" ? { companyId: provider.id, ...filters, ...(subject === undefined ? {} : { subject }) } : "skip",
    { initialNumItems: pageSize },
  );

  const page = provider.kind === "professional" ? professionalPage : companyPage;
  // A filtered page can come back empty while older matches remain.
  const { loadMore } = page;
  const searchOlder = page.status === "CanLoadMore" && page.results.length === 0;
  useEffect(() => {
    if (searchOlder) loadMore(pageSize);
  }, [loadMore, pageSize, searchOlder]);

  return {
    leads: page.results,
    paginationStatus: page.status,
    onLoadMore: () => page.loadMore(pageSize),
  };
}
