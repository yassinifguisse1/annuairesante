// @vitest-environment node
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CompanyOverview } from "@/components/workspace/company-overview";
import type { Id } from "@/convex/_generated/dataModel";
import { buildAccountNavigation, type AccountNavActivityItem } from "@/domain/account-navigation";
import messages from "@/messages/en.json";

const state = vi.hoisted(() => ({
  activities: [] as AccountNavActivityItem[],
  useQuery: vi.fn(),
}));

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  useQuery: state.useQuery,
}));

vi.mock("@/components/workspace/account-workspace-shell", () => ({
  useAccountWorkspace: () => ({ activities: state.activities }),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: {
    children: ReactNode;
    href: string | { pathname: string; query: Record<string, string> };
  }) => <a href={typeof href === "string" ? href : `${href.pathname}?${new URLSearchParams(href.query)}`}>{children}</a>,
}));

const workspace: ComponentProps<typeof CompanyOverview>["workspace"] = {
  // Administrative manage access can report a null role even for a member.
  membershipRole: null,
  managed: {
    _id: "test-company" as Id<"companies">,
    slug: "test-company",
    displayName: "Test Company",
    profileStatus: "published",
    verificationStatus: "unverified",
    updatedAt: Date.UTC(2026, 8, 1),
  },
  categories: [],
  services: [],
  equipment: [],
  branches: [],
  serviceAreas: [],
  contactMethods: [],
};

function renderOverview() {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Casablanca">
      <CompanyOverview locale="en" workspace={workspace} />
    </NextIntlClientProvider>,
  );
}

describe("Company Overview Leads", () => {
  beforeEach(() => {
    state.activities = [];
    state.useQuery.mockReset();
  });

  it("opens the selected company's new leads for a manager", () => {
    state.activities = buildAccountNavigation({
      activities: [{
        type: "company", membershipId: "m1", slug: "test-company", displayName: "Test Company", role: "manager",
      }],
    }).activities;
    state.useQuery.mockReturnValue({
      newLeads: { count: 1, capped: false },
      months: [{ count: 1, capped: false, monthStart: Date.UTC(2026, 8, 1) }],
    });

    const html = renderOverview();
    expect(html).toContain('href="/espace/entreprise/test-company/leads?status=new"');
    expect(html).toContain('data-slot="chart"');
    expect(html).toContain("September 2026");
    expect(html).toContain("Follow-up reminders");
    expect(html).toContain("View profile checklist");
    expect(html).not.toContain("<details open");
    // The status notice query is skipped: an administrative null role has no membership.
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual(["skip", {
      provider: { kind: "company", id: "test-company" },
      monthStart: expect.any(Number),
    }, "skip", { target: { kind: "company", companyId: "test-company" } }]);
  });

  it("keeps leads private from a member who manages a different company", () => {
    state.activities = buildAccountNavigation({
      activities: [{
        type: "company", membershipId: "m2", slug: "another-company", displayName: "Another Company", role: "owner",
      }],
    }).activities;

    const html = renderOverview();
    expect(html).toContain("Owners and managers can view leads for this profile.");
    expect(html).not.toContain('data-slot="chart"');
    expect(html).not.toContain("/espace/entreprise/test-company/leads");
    expect(html).not.toContain("Follow-up reminders");
    // The last call is the recommended photo/hours checklist status.
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual(["skip", "skip", { target: { kind: "company", companyId: "test-company" } }]);
  });
});
