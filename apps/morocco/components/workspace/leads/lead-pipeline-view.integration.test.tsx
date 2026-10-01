// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CompanyLeadDto, LeadDto } from "@/convex/leads/validators";
import messagesAr from "@/messages/ar.json";
import messagesEn from "@/messages/en.json";
import messagesFr from "@/messages/fr.json";

let currentLocale = "en";
let queryMode: "ready" | "loading" | "more" = "ready";
const catalogs = { en: messagesEn, fr: messagesFr, ar: messagesAr } as const;

function messageValue(namespace: string, key: string, values?: Record<string, unknown>) {
  let value: unknown = catalogs[currentLocale as keyof typeof catalogs];
  for (const part of `${namespace}.${key}`.split(".")) value = (value as Record<string, unknown>)[part];
  return Object.entries(values ?? {}).reduce(
    (message, [name, replacement]) => message.replaceAll(`{${name}}`, String(replacement)),
    String(value),
  );
}

vi.mock("next-intl", () => ({
  useLocale: () => currentLocale,
  useTranslations: (namespace: string) => (key: string, values?: Record<string, unknown>) =>
    messageValue(namespace, key, values),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: unknown }) =>
    createElement("a", { href, ...props }, children as never),
}));

const createdAt = Date.UTC(2026, 8, 16, 10, 30);
const companyLead = {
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
    assignee: { membershipId: "member-1", displayName: "Youssef Amrani", role: "sales" },
    updatedAt: createdAt,
  },
} as unknown as CompanyLeadDto;

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  usePaginatedQuery: (_query: unknown, args: unknown) => {
    if (args === "skip") return { results: [], status: "Exhausted", loadMore: vi.fn() };
    const status = (args as { status: string }).status;
    return {
      results: queryMode === "loading" || status !== "new" ? [] : [companyLead],
      status: queryMode === "loading" ? "LoadingFirstPage" : queryMode === "more" && status === "new" ? "CanLoadMore" : "Exhausted",
      loadMore: vi.fn(),
    };
  },
}));

import {
  LeadPipelineView,
  rollbackOptimisticPipelineMove,
  settleOptimisticPipelineMove,
  shouldMovePipelineLead,
  startOptimisticPipelineMove,
} from "@/components/workspace/leads/lead-pipeline-view";

function renderPipeline({
  locale = "en",
  mode = "ready",
  professional = false,
  showAssignment = true,
  heading,
}: {
  locale?: "en" | "fr" | "ar";
  mode?: "ready" | "loading" | "more";
  professional?: boolean;
  showAssignment?: boolean;
  heading?: string;
} = {}) {
  currentLocale = locale;
  queryMode = mode;
  return renderToStaticMarkup(
    <LeadPipelineView
      buildDetailHref={(leadId) => `/leads/${leadId}`}
      inboxHref="/leads"
      pipelineHref="/leads/pipeline"
      providerName="Clinique Atlas"
      showAssignment={showAssignment}
      target={professional
        ? { type: "professional", professionalId: "professional-1" as never }
        : { type: "company", companyId: "company-1" as never }}
      {...(heading === undefined ? {} : { heading })}
    />,
  );
}

describe("LeadPipelineView", () => {
  it("renders all six bounded status columns as labelled regions", () => {
    const html = renderPipeline();
    for (const status of ["new", "contacted", "qualified", "in_progress", "won", "lost"]) {
      expect(html).toContain(`data-lead-column="${status}"`);
    }
    expect(html.match(/data-lead-column=/g)).toHaveLength(6);
  });

  it("renders compact cards with a shadcn status selector instead of a select-and-button form", () => {
    const html = renderPipeline();
    expect(html).toContain('data-lead-card="lead-1"');
    expect(html).toContain(messagesEn.leadsInbox.moveLeadTo.replace("{name}", "Fatima Zahra"));
    expect(html).not.toContain(`>${messagesEn.leadsInbox.moveButton}</button>`);
  });

  it("provides a labelled drag handle and a non-gesture fallback", () => {
    const html = renderPipeline();
    expect(html).toContain('draggable="true"');
    expect(html).toContain(messagesEn.leadsInbox.dragHandle.replace("{name}", "Fatima Zahra"));
    expect(html).toContain('role="combobox"');
  });

  it("keeps contact, request, source, Morocco date, and detail navigation visible", () => {
    const html = renderPipeline();
    expect(html).toContain("Fatima Zahra");
    expect(html).toContain("fatima@example.test");
    expect(html).toContain("Hospital bed rental for home recovery");
    expect(html).toContain(messagesEn.leadsInbox.source.company_profile);
    expect(html).toContain('href="/leads/lead-1"');
  });

  it("shows only the safe Company assignment presentation", () => {
    const html = renderPipeline();
    expect(html).toContain("Youssef Amrani");
    expect(html).toContain(messagesEn.provider.role.sales);
    expect(html).not.toContain("member-1");
  });

  it("keeps Professional cards free of assignment UI", () => {
    const html = renderPipeline({ professional: true, showAssignment: false });
    expect(html).not.toContain("Youssef Amrani");
  });

  it("preserves the assigned-only Sales heading without Company-wide assignment details", () => {
    const html = renderPipeline({ heading: messagesEn.leadsInbox.myLeadsPipelineHeading, showAssignment: false });
    expect(html).toContain(messagesEn.leadsInbox.myLeadsPipelineHeading);
    expect(html).not.toContain("Youssef Amrani");
  });

  it.each([
    ["en", messagesEn.leadsInbox.pipelineHeading, messagesEn.leadsInbox.pipelineSubtitle],
    ["fr", messagesFr.leadsInbox.pipelineHeading, messagesFr.leadsInbox.pipelineSubtitle],
    ["ar", messagesAr.leadsInbox.pipelineHeading, messagesAr.leadsInbox.pipelineSubtitle],
  ] as const)("renders localized %s board copy", (locale, title, subtitle) => {
    const html = renderPipeline({ locale });
    expect(html).toContain(title);
    expect(html).toContain(subtitle);
  });

  it("renders reduced-motion-safe column skeletons", () => {
    const html = renderPipeline({ mode: "loading" });
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("motion-reduce:animate-none");
  });

  it("preserves bounded per-column load more", () => {
    const html = renderPipeline({ mode: "more" });
    expect(html).toContain(messagesEn.leadsInbox.loadMore);
  });

  it("treats same-status and already-pending moves as no-ops", () => {
    expect(shouldMovePipelineLead("new", "new", false)).toBe(false);
    expect(shouldMovePipelineLead("new", "won", true)).toBe(false);
    expect(shouldMovePipelineLead("new", "won", false)).toBe(true);
  });

  it("models optimistic success, reactive settling, and failure rollback without mutating the lead", () => {
    const lead = companyLead as unknown as LeadDto;
    const started = startOptimisticPipelineMove({}, lead, "won");
    expect(started[lead.id]).toMatchObject({ fromStatus: "new", toStatus: "won", phase: "submitting" });
    expect(lead.status).toBe("new");
    const settled = settleOptimisticPipelineMove(started, lead.id);
    expect(settled[lead.id]?.phase).toBe("settling");
    expect(rollbackOptimisticPipelineMove(settled, lead.id)).toEqual({});
  });

  it("exposes a polite live region, focus rings, RTL icon mirroring, and the drag overlay contract", () => {
    const html = renderPipeline({ locale: "ar" });
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("focus-visible:outline-3");
    expect(html).toContain("rtl:-scale-x-100");
    expect(html).toContain(messagesAr.leadsInbox.pipelineBoardLabel);
  });
});
