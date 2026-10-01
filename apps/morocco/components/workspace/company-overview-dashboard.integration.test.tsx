// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: unknown; className?: string }) =>
    createElement("a", { href, className }, children as never),
}));

import { CompanyOverviewDashboard } from "@/components/workspace/company-overview-dashboard";

const checklist = [
  { id: "profile", done: true },
  { id: "category", done: true },
  { id: "offer", done: false },
  { id: "contact", done: false },
  { id: "place", done: true },
];
const counts = { categories: 2, services: 4, equipment: 3, branches: 1, serviceAreas: 5, contacts: 2 };

function render(
  role: "owner" | "manager" | "sales" | "staff",
  profileStatus: "draft" | "pending_review" | "published" = "draft",
  items = checklist,
) {
  return renderToStaticMarkup(
    <CompanyOverviewDashboard
      buildSectionHref={(section) => `/company?section=${section}`}
      busy={false}
      checklist={items}
      counts={counts}
      leadsHref="/leads"
      membershipRole={role}
      onSubmitForReview={() => undefined}
      onWithdrawFromReview={() => undefined}
      pipelineHref="/pipeline"
      profileStatus={profileStatus}
      verificationStatus="unverified"
    />,
  );
}

describe("CompanyOverviewDashboard", () => {
  it("renders real state, completion, missing work, counts, and manager actions", () => {
    const html = render("owner");

    expect(html).toContain("status.draft");
    expect(html).toContain("listingStatus.unverified");
    expect(html).toContain("companyOverview.presence.services");
    expect(html).not.toContain("membershipRole");
    expect(html).toContain("60%");
    expect(html).toContain("companyChecklist.offer");
    expect(html).toContain("companyChecklist.contact");
    for (const count of Object.values(counts)) expect(html).toContain(`>${count}<`);
    expect(html).toContain("continueSetup");
    expect(html).toContain("submitForReview");
    expect(html).toContain('href="/leads"');
    expect(html).toContain('href="/pipeline"');
    for (const section of [
      "categories",
      "services",
      "equipment",
      "branches",
      "coverage",
      "contacts",
    ]) {
      expect(html).toContain(`href="/company?section=${section}"`);
    }
    expect(html).toContain('href="/company?section=services"');
    expect(html).toContain('href="/company?section=contacts"');
    expect(html).not.toMatch(/revenue|conversion rate|sales velocity|growth trend/i);
  });

  it("shows assigned CRM context to Sales without management actions", () => {
    const html = render("sales");
    expect(html).toContain("companyOverview.crmSalesDescription");
    expect(html).toContain('href="/leads"');
    expect(html).not.toContain("submitForReview");
    expect(html).not.toContain("continueSetup");
  });

  it("does not expose CRM or management actions to Staff", () => {
    const html = render("staff");
    expect(html).not.toContain('href="/leads"');
    expect(html).not.toContain('href="/pipeline"');
    expect(html).not.toContain("submitForReview");
    expect(html).not.toContain("continueSetup");
  });

  it("renders the pending-review withdrawal action instead of submission", () => {
    const html = render("manager", "pending_review");
    expect(html).toContain("withdrawReview");
    expect(html).not.toContain("submitForReview");
  });

  it("renders an honest completed state without a continue action", () => {
    const html = render(
      "owner",
      "published",
      checklist.map((item) => ({ ...item, done: true })),
    );
    expect(html).toContain("100%");
    expect(html).toContain("companyOverview.readyTitle");
    expect(html).toContain("companyOverview.reviewProfile");
    expect(html).not.toContain("continueSetup");
    expect(html).not.toContain("submitForReview");
    expect(html.indexOf("companyOverview.crmTitle")).toBeLessThan(
      html.indexOf("companyOverview.readyTitle"),
    );
  });

  it("includes mobile-first, desktop, RTL, focus, and reduced-motion safeguards", () => {
    const html = render("owner");
    expect(html).toContain("grid-cols-2");
    expect(html).toContain("min-[960px]:grid-cols-");
    expect(html).toContain("rtl:-scale-x-100");
    expect(html).toContain("focus-visible:outline-3");
    expect(html).toContain("motion-reduce:transition-none");
  });
});
