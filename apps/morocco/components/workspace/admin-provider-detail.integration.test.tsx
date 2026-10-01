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
  useQuery: () => ({
    id: "pro1",
    slug: "qa-nurse-step-9",
    displayName: "QA Nurse Step 9",
    profileStatus: "published",
    verificationStatus: "unverified",
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    isPubliclyListed: true,
    professions: [{ slug: "nurse", nameFr: "Infirmier", nameAr: "ممرض", nameEn: "Nurse", isPrimary: true }],
    specialties: [],
    services: [{ slug: "home-nursing", nameFr: "Soins à domicile", nameAr: "تمريض منزلي", nameEn: "Home Nursing" }],
    languages: [{ slug: "fr", nameFr: "Français", nameAr: "الفرنسية", nameEn: "French" }],
    locations: [
      {
        isPrimary: true,
        addressLine1: "1 Rue Test",
        city: { slug: "agadir", nameFr: "Agadir", nameAr: "أكادير", nameEn: "Agadir" },
        region: { slug: "souss", nameFr: "Souss", nameAr: "سوس", nameEn: "Souss" },
        provincePrefecture: { slug: "agadir-pref", nameFr: "Agadir", nameAr: "أكادير", nameEn: "Agadir" },
      },
    ],
    serviceAreas: [
      {
        scopeLevel: "city",
        region: { slug: "casablanca-settat", nameFr: "Casablanca-Settat", nameAr: "الدار البيضاء", nameEn: "Casablanca-Settat" },
        city: { slug: "casablanca", nameFr: "Casablanca", nameAr: "الدار البيضاء", nameEn: "Casablanca" },
      },
    ],
    contacts: [{ type: "email", value: "public@example.test", isPrimary: true }],
    affiliations: [],
  }),
}));

import { AdminProfessionalDetailPage } from "@/components/workspace/admin-provider-detail";

describe("Admin Professional detail UI", () => {
  it("shows directory facts, public profile link, and no CRM copy", () => {
    const html = renderToStaticMarkup(
      createElement(AdminProfessionalDetailPage, {
        slug: "qa-nurse-step-9",
        canPublish: false,
        canReviewVerification: true,
      }),
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("QA Nurse Step 9");
    expect(html).toContain("Home Nursing");
    expect(html).toContain("Agadir");
    expect(html).toContain("Casablanca");
    expect(html).toContain("/professionnel/qa-nurse-step-9");
    expect(html).toContain("viewPublicProfile");
    expect(html).not.toContain("Follow-up");
    expect(html).not.toContain("contactName");
    expect(html).not.toContain("authSubject");
    expect(html).not.toContain("publishDialogTitle");
  });
});
