// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CompanyLeadDto } from "@/convex/leads/validators";
import messagesAr from "@/messages/ar.json";
import messagesEn from "@/messages/en.json";
import messagesFr from "@/messages/fr.json";

let currentLocale = "en";
const catalogs = { en: messagesEn, fr: messagesFr, ar: messagesAr } as const;

function messageValue(namespace: string, key: string) {
  let value: unknown = catalogs[currentLocale as keyof typeof catalogs];
  for (const part of `${namespace}.${key}`.split(".")) {
    value = (value as Record<string, unknown>)[part];
  }
  return String(value);
}

vi.mock("next-intl", () => ({
  useLocale: () => currentLocale,
  useTranslations: (namespace: string) => (key: string) =>
    messageValue(namespace, key),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: unknown }) =>
    createElement("a", { href, ...props }, children as never),
}));

import { LeadInboxView } from "@/components/workspace/leads/lead-inbox-view";
import { LeadViewNav } from "@/components/workspace/leads/lead-view-nav";

const createdAt = Date.UTC(2026, 8, 16, 10, 30);
const lead = {
  id: "lead-1",
  targetType: "company",
  provider: { slug: "clinique-atlas", displayName: "Clinique Atlas" },
  contactName: "Fatima Zahra",
  contactEmail: "fatima@example.test",
  contactPhone: null,
  message: "Hospital bed rental for home recovery",
  source: "company_profile",
  sourcePath: "/entreprise/clinique-atlas",
  context: { service: null, equipmentType: null, city: null },
  requesterIsAuthenticated: false,
  status: "new",
  createdAt,
  updatedAt: createdAt,
  assignment: {
    assignee: {
      membershipId: "member-1",
      displayName: "Youssef Amrani",
      role: "sales",
    },
    updatedAt: createdAt,
  },
} as unknown as CompanyLeadDto;

function renderInbox({
  locale = "en",
  leads = [lead],
  showAssignment = true,
  heading,
  emptyTitle,
  emptyDescription,
  paginationStatus = "CanLoadMore" as const,
}: {
  locale?: "en" | "fr" | "ar";
  leads?: CompanyLeadDto[];
  showAssignment?: boolean;
  heading?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  paginationStatus?: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
} = {}) {
  currentLocale = locale;
  return renderToStaticMarkup(
    <LeadInboxView
      backHref="/workspace"
      buildDetailHref={(leadId) => `/leads/${leadId}`}
      buildFilterHref={(filter) => (filter === "all" ? "/leads" : `/leads?status=${filter}`)}
      leads={leads}
      onLoadMore={() => undefined}
      paginationStatus={paginationStatus}
      providerName="Clinique Atlas"
      showAssignment={showAssignment}
      statusFilter="new"
      viewNav={<LeadViewNav active="inbox" inboxHref="/leads" pipelineHref="/leads?view=pipeline" />}
      {...(emptyDescription === undefined ? {} : { emptyDescription })}
      {...(emptyTitle === undefined ? {} : { emptyTitle })}
      {...(heading === undefined ? {} : { heading })}
    />,
  );
}

describe("LeadInboxView", () => {
  it("renders a semantic desktop table and a separate compact mobile card list", () => {
    const html = renderInbox();

    expect(html).toContain("<table");
    expect(html).toContain('data-lead-layout="desktop-table"');
    expect(html).toContain('data-lead-layout="mobile-cards"');
    expect(html).toContain("<article");
    expect(html).toContain("Fatima Zahra");
    expect(html).toContain("Hospital bed rental for home recovery");
    expect(html).toContain('href="/leads/lead-1"');
    expect(html).toContain("focus-visible:outline-3");
    expect(html).toContain("rtl:-scale-x-100");
  });

  it("preserves Inbox/Pipeline navigation, URL filters, status, pagination, assignment, source, and date", () => {
    const html = renderInbox();

    expect(html).toContain('href="/leads?view=pipeline"');
    expect(html).toContain('href="/leads?status=contacted"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain(messagesEn.leadsInbox.status.new);
    expect(html).toContain("Youssef Amrani");
    expect(html).toContain(messagesEn.provider.role.sales);
    expect(html).toContain(messagesEn.leadsInbox.source.company_profile);
    expect(html).toContain("2026");
    expect(html).toContain(messagesEn.leadsInbox.loadMore);
  });

  it("renders the assigned-only Sales presentation without Company-wide assignment details", () => {
    const html = renderInbox({
      heading: messagesEn.leadsInbox.myLeadsHeading,
      showAssignment: false,
    });

    expect(html).toContain(messagesEn.leadsInbox.myLeadsHeading);
    expect(html).not.toContain(messagesEn.leadsInbox.assignedToLabel);
    expect(html).not.toContain("Youssef Amrani");
  });

  it("renders honest Company and Sales empty states", () => {
    const companyHtml = renderInbox({ leads: [], paginationStatus: "Exhausted" });
    expect(companyHtml).toContain(messagesEn.leadsInbox.emptyTitle);
    expect(companyHtml).toContain(messagesEn.leadsInbox.emptyDescription);

    const salesHtml = renderInbox({
      leads: [],
      emptyTitle: messagesEn.leadsInbox.myLeadsEmptyTitle,
      emptyDescription: messagesEn.leadsInbox.myLeadsEmptyDescription,
      paginationStatus: "Exhausted",
    });
    expect(salesHtml).toContain(messagesEn.leadsInbox.myLeadsEmptyTitle);
    expect(salesHtml).toContain(messagesEn.leadsInbox.myLeadsEmptyDescription);
  });

  it.each([
    ["en", messagesEn.leadsInbox.heading, messagesEn.leadsInbox.source.company_profile],
    ["fr", messagesFr.leadsInbox.heading, messagesFr.leadsInbox.source.company_profile],
    ["ar", messagesAr.leadsInbox.heading, messagesAr.leadsInbox.source.company_profile],
  ] as const)("renders localized %s labels", (locale, localizedHeading, localizedSource) => {
    const html = renderInbox({ locale });
    expect(html).toContain(localizedHeading);
    expect(html).toContain(localizedSource);
  });

  it("uses a compact localized skeleton for the first page", () => {
    const html = renderInbox({ leads: [], paginationStatus: "LoadingFirstPage" });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain(messagesEn.leadsInbox.loading);
    expect(html).toContain("motion-reduce:animate-none");
  });

  it("keeps Professional inbox rows free of assignment UI", () => {
    const html = renderInbox({ showAssignment: false });
    expect(html).not.toContain(messagesEn.leadsInbox.assignedToLabel);
    expect(html).not.toContain("Youssef Amrani");
  });

  it("uses real links and touch-sized actions in the mobile presentation", () => {
    const html = renderInbox();
    expect(html).toContain('data-lead-layout="mobile-cards"');
    expect(html).toContain("min-h-11");
    expect(html).toContain('href="/leads/lead-1"');
  });

  it("announces the bounded loading-more state", () => {
    const html = renderInbox({ paginationStatus: "LoadingMore" });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain(messagesEn.leadsInbox.loadingMore);
  });

  it("renders user content as text with truncation and bidirectional isolation", () => {
    const html = renderInbox();
    expect(html).toContain("line-clamp-2");
    expect(html).toContain('dir="auto"');
    expect(html).not.toContain("<script>");
  });
});
