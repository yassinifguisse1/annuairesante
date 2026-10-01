// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("convex/react", () => ({
  useQuery: vi.fn(),
}));

vi.mock("@/components/workspace/account-workspace-shell", () => ({
  useAccountWorkspace: vi.fn(),
}));

vi.mock("@/components/workspace/require-auth", () => ({
  RequireAuth: ({ children }: { children: unknown }) => children,
}));

import {
  CompanyMembersRoster,
  type CompanyWorkspaceMember,
} from "@/components/workspace/company-members-page";

function render(members: readonly CompanyWorkspaceMember[]) {
  return renderToStaticMarkup(
    createElement(CompanyMembersRoster, { members }),
  );
}

describe("CompanyMembersRoster", () => {
  it("renders only the privacy-safe roster fields and role-derived CRM access", () => {
    const html = render([
      { displayName: "Yassin Owner", role: "owner", status: "active" },
      { displayName: "Sara Manager", role: "manager", status: "active" },
      { displayName: "Youssef Sales", role: "sales", status: "active" },
      { displayName: "Nadia Staff", role: "staff", status: "active" },
    ]);

    expect(html).toContain("Yassin Owner");
    expect(html).toContain("Sara Manager");
    expect(html).toContain("Youssef Sales");
    expect(html).toContain("Nadia Staff");
    expect(html).toContain("role.owner");
    expect(html).toContain("role.manager");
    expect(html).toContain("role.sales");
    expect(html).toContain("role.staff");
    expect(html).toContain("companyTeam.crmAccess.all");
    expect(html).toContain("companyTeam.crmAccess.assigned");
    expect(html).toContain("companyTeam.crmAccess.none");
    expect(html).not.toContain("email");
    expect(html).not.toContain("membershipId");
    expect(html).not.toContain("countryUserId");
    expect(html).not.toContain("authSubject");
  });

  it("marks archived members as former and removes any implied current CRM access", () => {
    const html = render([
      { displayName: "Former Owner", role: "owner", status: "archived" },
    ]);

    expect(html).toContain("companyTeam.formerMember");
    expect(html).toContain("companyTeam.status.archived");
    expect(html).toContain("companyTeam.crmAccess.inactive");
    expect(html).not.toContain("companyTeam.crmAccess.all");
  });

  it("uses a semantic desktop table and a non-scrolling mobile card list", () => {
    const html = render([
      { displayName: "Yassin Owner", role: "owner", status: "active" },
    ]);

    expect(html).toContain("<table");
    expect(html).toContain("<caption");
    expect(html).toContain('scope="col"');
    expect(html).toContain('scope="row"');
    expect(html).toContain("min-[720px]:hidden");
    expect(html).toContain("hidden min-[720px]:block");
    expect(html).not.toContain("overflow-x-auto");
  });

  it("renders a safe empty state without fake members or management actions", () => {
    const html = render([]);

    expect(html).toContain("companyTeam.emptyTitle");
    expect(html).toContain("companyTeam.emptyDescription");
    expect(html).not.toContain("Invite");
    expect(html).not.toContain("Remove");
    expect(html).not.toContain("Permissions");
    expect(html).not.toContain("<table");
  });
});
