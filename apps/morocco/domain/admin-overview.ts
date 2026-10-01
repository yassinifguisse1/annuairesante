import type { AdminNavItemKey } from "./admin-navigation.ts";

export type AnalyticsRange = "6_months" | "12_months";

export type ProviderLifecycleCounts = {
  total: number;
  draft: number;
  pendingReview: number;
  published: number;
  suspended: number;
  archived: number;
  verification: {
    unverified: number;
    identityVerified: number;
    fullyVerified: number;
  };
};

export type AdminAnalyticsOverview = {
  providers: {
    professionals: ProviderLifecycleCounts;
    companies: ProviderLifecycleCounts;
  };
  leads: {
    total: number;
    new: number;
    contacted: number;
    qualified: number;
    inProgress: number;
    won: number;
    lost: number;
  };
  operations: {
    pendingClaims: { total: number; professionals: number; companies: number };
    pendingVerification: { total: number; professionals: number; companies: number };
    professionalsAwaitingReview: number;
    companiesAwaitingReview: number;
  };
};

export type ProviderGrowthSeries = {
  range: AnalyticsRange;
  granularity: "month";
  metric: "records_created";
  buckets: Array<{
    period: string;
    startAt: number;
    endAt: number;
    professionals: number;
    companies: number;
  }>;
};

export type LeadVolumeSeries = {
  range: AnalyticsRange;
  granularity: "month";
  metric: "leads_received";
  buckets: Array<{
    period: string;
    startAt: number;
    endAt: number;
    leads: number;
  }>;
};

export type AdminRecentLead = {
  id: string;
  targetType: "professional" | "company";
  provider: { displayName: string; slug: string };
  status: "new" | "contacted" | "qualified" | "in_progress" | "won" | "lost";
  source: string;
  createdAt: number;
};

type LeadPage = {
  page: ReadonlyArray<AdminRecentLead & Record<string, unknown>>;
};

/**
 * Allow-lists the privacy-safe fields used by the overview. Even if the source
 * query grows later, contact details, messages, notes, and assignees cannot
 * silently enter this dashboard read model.
 */
export function projectRecentAdminLeads(source: LeadPage | null | undefined) {
  return (source?.page ?? []).map((lead): AdminRecentLead => ({
    id: lead.id,
    targetType: lead.targetType,
    provider: {
      displayName: lead.provider.displayName,
      slug: lead.provider.slug,
    },
    status: lead.status,
    source: lead.source,
    createdAt: lead.createdAt,
  }));
}

export function isAdminOverviewModuleKey(
  key: AdminNavItemKey,
): key is Exclude<AdminNavItemKey, "overview"> {
  return key !== "overview";
}
