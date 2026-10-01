// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
      React.createElement("a", { href, ...props }, children),
  };
});

import { AdminOverviewDashboard, type AdminOverviewCopy } from "@/components/workspace/admin-overview-dashboard";

const copy: AdminOverviewCopy = {
  ranges: { "6_months": "Last 6 months", "12_months": "Last 12 months" },
  kpis: { professionals: "Professionals", companies: "Companies", leads: "Leads", pendingVerification: "Pending verification" },
  kpiCaptions: { professionals: "Total Professional profiles", companies: "Total Company profiles", leads: "Total requests received", pendingVerification: "Awaiting a trust review" },
  providerGrowthTitle: "Provider growth", providerGrowthDescription: "Records created per month",
  totalProviders: "Total providers", createdInPeriod: (count) => `${count} created in this period`,
  providerCompositionTitle: "Provider composition", publishedProviders: "Published providers", verifiedProviders: "Verified providers",
  leadActivityTitle: "Lead activity", leadActivityDescription: "Leads received per month",
  providerHealthTitle: "Provider health", providerHealthDescription: "Current lifecycle",
  publishedRate: "Published providers", publishedRatio: "19 of 30 provider profiles",
  pipelineTitle: "Lead pipeline", pipelineDescription: "Current statuses",
  recentLeadsTitle: "Recent Leads", recentLeadsDescription: "Five newest safe rows",
  leadsPrivacy: "No contact values, messages, notes, follow-ups, or assignee identities.",
  leadsEmpty: "No activity", viewAllLeads: "View oversight",
  professionals: "Professionals", companies: "Companies",
  leadStatus: { new: "New", contacted: "Contacted", qualified: "Qualified", in_progress: "In progress", won: "Won", lost: "Lost" },
  leadType: { professional: "Professional", company: "Company" },
  leadSource: { company_profile: "Company profile" },
  columns: { provider: "Provider", type: "Type", status: "Status", source: "Source", received: "Received" },
};

const overview = {
  providers: {
    professionals: { total: 21, draft: 2, pendingReview: 3, published: 14, suspended: 1, archived: 1, verification: { unverified: 8, identityVerified: 5, fullyVerified: 8 } },
    companies: { total: 9, draft: 1, pendingReview: 2, published: 5, suspended: 1, archived: 0, verification: { unverified: 3, identityVerified: 2, fullyVerified: 4 } },
  },
  leads: { total: 19, new: 5, contacted: 4, qualified: 3, inProgress: 2, won: 4, lost: 1 },
  operations: { pendingClaims: { total: 3, professionals: 2, companies: 1 }, pendingVerification: { total: 4, professionals: 3, companies: 1 }, professionalsAwaitingReview: 3, companiesAwaitingReview: 2 },
};

const providerGrowth = {
  range: "6_months" as const, granularity: "month" as const, metric: "records_created" as const,
  buckets: [
    { period: "2026-08", startAt: Date.UTC(2026, 7, 1), endAt: Date.UTC(2026, 8, 1), professionals: 7, companies: 2 },
    { period: "2026-09", startAt: Date.UTC(2026, 8, 1), endAt: Date.UTC(2026, 9, 1), professionals: 11, companies: 4 },
  ],
};

const leadVolume = {
  range: "6_months" as const, granularity: "month" as const, metric: "leads_received" as const,
  buckets: [
    { period: "2026-08", startAt: Date.UTC(2026, 7, 1), endAt: Date.UTC(2026, 8, 1), leads: 6 },
    { period: "2026-09", startAt: Date.UTC(2026, 8, 1), endAt: Date.UTC(2026, 9, 1), leads: 13 },
  ],
};

function render(overrides: Partial<Parameters<typeof AdminOverviewDashboard>[0]> = {}) {
  return renderToStaticMarkup(createElement(AdminOverviewDashboard, {
    copy, locale: "en", leadOversightHref: "/espace/admin/leads",
    overview, providerGrowth, leadVolume,
    recentLeads: [{ id: "lead-1", targetType: "company", provider: { displayName: "Care Company", slug: "care-company" }, status: "new", source: "company_profile", createdAt: 1_700_000_000_000 }],
    ...overrides,
  }));
}

describe("advanced Admin analytics dashboard", () => {
  it("maps exact KPI and time-series values without placeholders", () => {
    const html = render();
    expect(html).toContain("Provider growth");
    expect(html).toContain("data-chart=");
    expect(html).toContain("--color-professionals: #087f78");
    expect(html).not.toContain("<polyline");
    expect(html).toContain("Professionals: 11");
    expect(html).toContain("Companies: 4");
    expect(html).toContain("Sep: 13");
    expect(html).toContain(">21<");
    expect(html).toContain("Total providers");
    expect(html).toContain("24 created in this period");
    expect(html).not.toContain("+18%");
    expect(html).not.toContain("1,284");
  });

  it("renders responsive Lead views and excludes raw Lead PII", () => {
    const html = render();
    expect(html).toContain("Care Company");
    expect(html).toContain("<table");
    expect(html).toContain("xl:hidden");
    expect(html).toContain('href="/espace/admin/leads"');
    expect(html).not.toContain("lead@example.com");
    expect(html).not.toContain("+212");
    expect(html).not.toContain("private message");
  });

  it("omits duplicate module cards and preserves RTL-safe semantics", () => {
    const html = render({ locale: "ar", leadOversightHref: undefined, recentLeads: [] });
    expect(html).toContain("<section");
    expect(html).toContain("me-1.5");
    expect(html).toContain("end-4");
    expect(html).not.toContain("Platform tools");
    expect(html).not.toContain('href="/espace/admin/leads"');
  });
});
