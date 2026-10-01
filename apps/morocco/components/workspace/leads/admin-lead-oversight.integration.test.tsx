// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let locale = "en";
vi.mock("next-intl", () => ({
  useLocale: () => locale,
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(":")}` : key,
}));
vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
      React.createElement("a", { href, ...props }, children),
  };
});

import {
  ADMIN_LEAD_ACTIVITY_PAGE_SIZE,
  AdminLeadOversightView,
} from "@/components/workspace/leads/admin-lead-oversight";

const safeRow = {
  id: "lead-safe" as never,
  targetType: "company" as const,
  provider: { slug: "safe-company", displayName: "<Safe & Company>" },
  status: "qualified" as const,
  source: "company_directory" as const,
  requesterType: "authenticated" as const,
  contactChannels: { hasEmail: true, hasPhone: false },
  assignmentState: "assigned" as const,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_001,
};

describe("Step 10.7 Admin Lead oversight UI", () => {
  beforeEach(() => { locale = "en"; });

  it("renders a read-only privacy-safe semantic overview", () => {
    const html = renderToStaticMarkup(
      createElement(AdminLeadOversightView, {
        rows: [safeRow],
        paginationStatus: "Exhausted",
        loadMore: () => undefined,
      }),
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("privacyNotice");
    expect(html).toContain("&lt;Safe &amp; Company&gt;");
    expect(html).toContain("status.qualified");
    expect(html).toContain("requesterType.authenticated");
    expect(html).toContain("assignment.assigned");
    expect(html).toContain("<dl");
    expect(html).not.toContain("contactName");
    expect(html).not.toContain("message");
    expect(html).not.toContain("assignee");
    expect(html).not.toContain("<textarea");
  });

  it("serializes URL-backed AND filters and exposes accessible controls", () => {
    const html = renderToStaticMarkup(
      createElement(AdminLeadOversightView, {
        targetType: "company",
        status: "qualified",
        rows: [safeRow],
        paginationStatus: "CanLoadMore",
        loadMore: () => undefined,
      }),
    );
    expect(html).toContain('method="get"');
    expect(html).toContain('name="targetType"');
    expect(html).toContain('name="status"');
    expect(html).toContain(
      '<input type="hidden" name="targetType" value="company"/>',
    );
    expect(html).toContain(
      '<input type="hidden" name="status" value="qualified"/>',
    );
    expect(html).toContain("targetType.company");
    expect(html).toContain("status.qualified");
    expect(html).toContain('aria-label="pagination.nextAria"');
    expect(html).toContain("pagination.showing");
    expect(html).toContain("focus-visible:outline");
  });

  it("paginates Lead activity to a bounded table page", () => {
    const rows = Array.from({ length: ADMIN_LEAD_ACTIVITY_PAGE_SIZE + 2 }, (_, index) => ({
      ...safeRow,
      id: `lead-${index}` as never,
      provider: { slug: `provider-${index}`, displayName: `Provider ${index}` },
    }));
    const html = renderToStaticMarkup(
      createElement(AdminLeadOversightView, {
        rows,
        paginationStatus: "Exhausted",
        loadMore: () => undefined,
      }),
    );
    expect(html).toContain("Provider 0");
    expect(html).toContain(`Provider ${ADMIN_LEAD_ACTIVITY_PAGE_SIZE - 1}`);
    expect(html).not.toContain(`Provider ${ADMIN_LEAD_ACTIVITY_PAGE_SIZE}`);
    expect(html).toContain('aria-label="pagination.previousAria"');
    expect(html).toContain("pagination.next");
  });

  it("renders loading and empty states without exposing a mutation affordance", () => {
    const loading = renderToStaticMarkup(
      createElement(AdminLeadOversightView, {
        rows: [],
        paginationStatus: "LoadingFirstPage",
        loadMore: () => undefined,
      }),
    );
    expect(loading).toContain('aria-live="polite"');
    expect(loading).toContain("loading");
    const empty = renderToStaticMarkup(
      createElement(AdminLeadOversightView, {
        rows: [],
        paginationStatus: "Exhausted",
        loadMore: () => undefined,
      }),
    );
    expect(empty).toContain("empty");
    expect(empty).not.toContain("Save");
    expect(empty).not.toContain("Delete");
  });

  it("uses the locale hook for English, French and Arabic rendering", () => {
    for (const value of ["en", "fr", "ar"]) {
      locale = value;
      const html = renderToStaticMarkup(
        createElement(AdminLeadOversightView, {
          rows: [safeRow],
          paginationStatus: "Exhausted",
          loadMore: () => undefined,
        }),
      );
      expect(html).toContain("targetType.company");
      expect(html).toContain("contactChannels.summary");
    }
  });
});
