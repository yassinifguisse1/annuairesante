// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useLocale: () => "en",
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
vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  useQuery: (ref: unknown) => {
    const name = (
      typeof ref === "string"
        ? ref
        : typeof (ref as { _name?: unknown } | null)?._name === "string"
          ? (ref as { _name: string })._name
          : JSON.stringify(ref ?? "")
    ) ?? "";
    if (name.includes("getAdminProviderCounts")) {
      return { professionals: 6, companies: 4 };
    }
    if (name.includes("listActiveCompanyCategories")) {
      return [
        {
          slug: "medical-equipment",
          nameFr: "Matériel médical",
          nameAr: "معدات طبية",
          nameEn: "Medical Equipment",
          key: "medical-equipment",
          status: "active",
        },
      ];
    }
    return [
      {
        slug: "nurse",
        nameFr: "Infirmier",
        nameAr: "ممرض",
        nameEn: "Nurse",
        key: "nurse",
        status: "active",
      },
    ];
  },
  usePaginatedQuery: () => ({
    results: [
      {
        id: "pro1",
        slug: "qa-nurse-step-9",
        displayName: "QA Nurse Step 9",
        profileStatus: "published",
        verificationStatus: "unverified",
        profession: { slug: "nurse", nameFr: "Infirmier", nameAr: "ممرض", nameEn: "Nurse" },
        primaryCity: { slug: "agadir", nameFr: "Agadir", nameAr: "أكادير", nameEn: "Agadir" },
        createdAt: 1_700_000_000_000,
      },
    ],
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
}));

import { AdminCompanyInventory, AdminProfessionalInventory } from "@/components/workspace/admin-provider-inventory";

const access = {
  displayName: "Owner",
  canReadInventory: true,
  canPublishProfessionals: true,
  canPublishCompanies: false,
  canReviewVerification: true,
};

describe("Admin Professional inventory UI", () => {
  it("renders a semantic table, filters, and Open action without CRM copy", () => {
    const html = renderToStaticMarkup(
      createElement(AdminProfessionalInventory, { access, filters: {} }),
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("<table");
    expect(html).toContain("QA Nurse Step 9");
    expect(html).toContain("Nurse");
    expect(html).toContain("status.published");
    expect(html).toContain("verificationStatus.unverified");
    expect(html).toContain("/espace/admin/professionnels/qa-nurse-step-9");
    expect(html).toContain('name="search"');
    expect(html).toContain("pagination.next");
    expect(html).not.toContain("contactName");
    expect(html).not.toContain("Follow-up");
  });

  it("renders mobile cards alongside the table", () => {
    const html = renderToStaticMarkup(
      createElement(AdminProfessionalInventory, { access, filters: { profileStatus: "published" } }),
    );
    expect(html).toContain("<ul");
    expect(html).toContain("open");
  });
});

describe("Admin Company inventory UI", () => {
  it("renders Companies inventory table and empty-safe copy", () => {
    const html = renderToStaticMarkup(
      createElement(AdminCompanyInventory, { access, filters: {} }),
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("companiesTitle");
    expect(html).toContain("<table");
    expect(html).toContain('name="categorySlug"');
    expect(html).not.toContain("members");
    expect(html).not.toContain("Follow-up");
  });
});
