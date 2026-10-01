// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

let currentSearchParams = new URLSearchParams();

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
    title,
    "aria-label": ariaLabel,
    "aria-current": ariaCurrent,
  }: {
    href: string;
    children: unknown;
    className?: string;
    title?: string;
    "aria-label"?: string;
    "aria-current"?: string;
  }) =>
    createElement(
      "a",
      {
        href,
        className,
        title,
        "aria-label": ariaLabel,
        "aria-current": ariaCurrent,
      },
      children as never,
    ),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => currentSearchParams,
}));

vi.mock("@/components/auth/use-sign-out-without-return-to", () => ({
  useSignOutWithoutReturnTo: () => ({
    signOut: async () => undefined,
    isSigningOut: false,
  }),
}));

import { AccountSidebar } from "@/components/workspace/account-sidebar";
import type { AccountDashboardActivity } from "@/components/workspace/account-dashboard";
import { buildAccountNavigation } from "@/domain/account-navigation";

function render(
  options: {
    activities?: Parameters<typeof buildAccountNavigation>[0]["activities"];
    hasAdminAccess?: boolean;
    currentPath?: string;
    activeActivity?: AccountDashboardActivity;
    section?: string;
    view?: string;
    collapsed?: boolean;
    isAdmin?: boolean;
    adminPermissionKeys?: readonly string[];
  } = {},
) {
  currentSearchParams = new URLSearchParams({
    ...(options.section ? { section: options.section } : {}),
    ...(options.view ? { view: options.view } : {}),
  });
  const model = buildAccountNavigation({
    activities: options.activities ?? [],
    hasAdminAccess: options.hasAdminAccess ?? false,
  });
  return renderToStaticMarkup(
    createElement(AccountSidebar, {
      model,
      currentPath: options.currentPath ?? "/espace",
      activeActivity: options.activeActivity,
      ...(options.collapsed === undefined
        ? {}
        : { collapsed: options.collapsed }),
      currentUser: {
        displayName: "Sara Client",
        email: "sara@example.test",
      },
      isAdmin: options.isAdmin ?? false,
      adminPermissionKeys: options.adminPermissionKeys ?? [],
      workspaceName: options.isAdmin ? "Administration" : "My workspace",
      workspaceKind: options.isAdmin ? "Platform operations" : "Sara Client",
    }),
  );
}

function activeLinkPattern(href: string) {
  const escapedHref = href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`href="${escapedHref}"[^>]*aria-current="page"`);
}

describe("AccountSidebar", () => {
  it("shows a visitor the personal workspace navigation and no admin", () => {
    const html = render({ currentPath: "/espace" });

    expect(html).toContain('href="/espace"');
    expect(html).toContain('href="/espace/revendications"');
    expect(html).toContain('href="/espace/compte"');
    expect(html.match(/href="\/espace\/compte"/g)).toHaveLength(1);
    expect(html).toContain('href="/"');
    expect(html).not.toContain('href="/espace/admin"');
    expect(html).toContain("Sara Client");
  });

  it("marks the active route with aria-current=page", () => {
    // Test 13: Overview active on /espace, exact-match only.
    const overview = render({ currentPath: "/espace" });
    expect(overview).toMatch(activeLinkPattern("/espace"));

    // Test 14: Account settings active on /espace/compte, Overview not.
    const account = render({ currentPath: "/espace/compte" });
    expect(account).toMatch(activeLinkPattern("/espace/compte"));
    expect(account).not.toMatch(activeLinkPattern("/espace"));
  });

  it("keeps icon-only navigation labelled when collapsed", () => {
    const html = render({ collapsed: true, currentPath: "/espace" });

    expect(html).toContain('aria-label="provider.overview"');
    expect(html).toContain('title="provider.overview"');
    expect(html).toContain("justify-center px-0");
    expect(html).toContain("sr-only");
    expect(html).toContain('aria-label="accountSettings"');
    expect(html).toContain('aria-label="viewPublicSite"');
  });

  it("renders provider memberships and the administration entry when authorized", () => {
    const html = render({
      activities: [
        {
          type: "professional",
          membershipId: "m1",
          slug: "dr-example",
          displayName: "Dr Example",
        },
        {
          type: "company",
          membershipId: "m2",
          slug: "company-example",
          displayName: "Company Example",
        },
      ],
      hasAdminAccess: true,
    });

    // Tests 9,10,11.
    expect(html).toContain('href="/espace/professionnel/dr-example"');
    expect(html).toContain('href="/espace/entreprise/company-example"');
    expect(html).toContain("Dr Example");
    expect(html).toContain("Company Example");
    expect(html).toContain("myWorkspaces");
    expect(html).toContain('href="/espace/admin"');
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-label="switchWorkspace"');
    expect(html).toContain('aria-expanded="false"');
  });

  it("renders permission-aware grouped Admin navigation with active states", () => {
    const html = render({
      isAdmin: true,
      currentPath: "/espace/admin/verification",
      adminPermissionKeys: [
        "admin.analytics.read",
        "professionals.publish",
        "admin.verification.review",
        "taxonomy.manage",
      ],
    });

    expect(html).toContain("workspace.admin.groups.platform");
    expect(html).toContain("workspace.admin.groups.operations");
    expect(html).toContain('href="/espace/admin"');
    expect(html).toContain('href="/espace/admin/professionnels"');
    expect(html).toContain('href="/espace/admin/verification"');
    expect(html).toMatch(
      activeLinkPattern("/espace/admin/verification"),
    );
    expect(html).not.toContain('href="/espace/admin/revendications"');
    expect(html).not.toContain('href="/espace/admin/leads"');
    expect(html).not.toContain("workspace.admin.modules.companies");
    expect(html).toContain("workspace.admin.groups.configuration");
    expect(html).toContain('href="/espace/admin/taxonomies"');
    expect(html).not.toContain('href="/espace/admin/geographie"');
    expect(html).not.toContain("workspace.admin.groups.security");
  });

  it("shows Companies in Admin navigation when Provider inventory read is granted", () => {
    const html = render({
      isAdmin: true,
      currentPath: "/espace/admin/entreprises",
      adminPermissionKeys: ["admin.providers.review"],
    });
    expect(html).toContain('href="/espace/admin/entreprises"');
    expect(html).toContain('href="/espace/admin/professionnels"');
    expect(html).toContain("workspace.admin.modules.companies");
  });

  it("shows permission-aware Security routes and their active state", () => {
    const html = render({
      isAdmin: true,
      currentPath: "/espace/admin/audit",
      adminPermissionKeys: [
        "platform.roles.manage",
        "platform.permissions.manage",
        "platform.audit.read",
      ],
    });

    expect(html).toContain("workspace.admin.groups.security");
    expect(html).toContain('href="/espace/admin/roles"');
    expect(html).toContain('href="/espace/admin/audit"');
    expect(html).toMatch(activeLinkPattern("/espace/admin/audit"));
  });

  it("keeps every permitted Admin route reachable in the collapsed rail", () => {
    const html = render({
      isAdmin: true,
      collapsed: true,
      currentPath: "/espace/admin",
      adminPermissionKeys: [
        "admin.analytics.read",
        "professionals.publish",
        "claims.manage",
        "admin.verification.review",
        "admin.leads.review",
      ],
    });

    expect(html).toMatch(activeLinkPattern("/espace/admin"));
    expect(html).toContain('href="/espace/admin/professionnels"');
    expect(html).toContain('href="/espace/admin/revendications"');
    expect(html).toContain('href="/espace/admin/verification"');
    expect(html).toContain('href="/espace/admin/leads"');
    expect(html).toContain(
      'aria-label="workspace.admin.modules.overview.title"',
    );
  });

  it("keeps company operations primary and groups configuration under one item", () => {
    const company: AccountDashboardActivity = {
      type: "company",
      membershipId: "m-company",
      slug: "company-example",
      displayName: "Company Example",
      profileStatus: "draft",
      role: "owner",
    };
    const html = render({
      activeActivity: company,
      currentPath: "/espace/entreprise/company-example",
    });

    expect(html).toMatch(
      activeLinkPattern("/espace/entreprise/company-example"),
    );
    expect(html).toContain('href="/espace/entreprise/company-example/leads"');
    expect(html).toContain('href="/espace/entreprise/company-example/leads?view=pipeline"');
    expect(html).toContain('href="/espace/entreprise/company-example/members"');
    expect(
      html.match(/href="\/espace\/entreprise\/company-example\/leads"/g),
    ).toHaveLength(1);
    expect(html).toContain('href="/espace/entreprise/company-example?section=verification"');
    expect(html).toContain('href="/espace/entreprise/company-example?section=profile"');
    expect(html).toContain('href="/espace/compte"');
    expect(html).not.toContain("?section=categories");
    expect(html).not.toContain("?section=branches");
    expect(html).not.toContain("?section=services");
    expect(html).not.toContain("?section=equipment");
    expect(html).not.toContain("?section=coverage");
    expect(html).not.toContain("?section=contacts");
    expect(html).not.toContain("?section=affiliations");
  });

  it("marks Company CRM views and Members as separate destinations", () => {
    const company: AccountDashboardActivity = {
      type: "company",
      membershipId: "m-company",
      slug: "company-example",
      displayName: "Company Example",
      profileStatus: "published",
      role: "owner",
    };
    const leadsHref = "/espace/entreprise/company-example/leads";
    const pipelineHref = `${leadsHref}?view=pipeline`;
    const membersHref = "/espace/entreprise/company-example/members";

    const inbox = render({ activeActivity: company, currentPath: leadsHref });
    expect(inbox).toMatch(activeLinkPattern(leadsHref));
    expect(inbox).not.toMatch(activeLinkPattern(pipelineHref));

    const pipeline = render({
      activeActivity: company,
      currentPath: leadsHref,
      view: "pipeline",
    });
    expect(pipeline).toMatch(activeLinkPattern(pipelineHref));
    expect(pipeline).not.toMatch(activeLinkPattern(leadsHref));

    const members = render({
      activeActivity: company,
      currentPath: membersHref,
    });
    expect(members).toMatch(activeLinkPattern(membersHref));
    expect(members).not.toMatch(activeLinkPattern(leadsHref));
    expect(members).not.toMatch(activeLinkPattern(pipelineHref));
  });

  it("shows Members only to Company owners and managers", () => {
    for (const role of ["owner", "manager"]) {
      const html = render({
        activeActivity: {
          type: "company",
          membershipId: `m-${role}`,
          slug: "company-example",
          displayName: "Company Example",
          profileStatus: "published",
          role,
        },
        currentPath: "/espace/entreprise/company-example",
      });
      expect(html).toContain(
        'href="/espace/entreprise/company-example/members"',
      );
    }

    for (const role of ["sales", "staff"]) {
      const html = render({
        activeActivity: {
          type: "company",
          membershipId: `m-${role}`,
          slug: "company-example",
          displayName: "Company Example",
          profileStatus: "published",
          role,
        },
        currentPath: "/espace/entreprise/company-example",
      });
      expect(html).not.toContain(
        'href="/espace/entreprise/company-example/members"',
      );
    }

    const professional = render({
      activeActivity: {
        type: "professional",
        membershipId: "m-professional",
        slug: "dr-example",
        displayName: "Dr Example",
        profileStatus: "published",
        role: "owner",
      },
      currentPath: "/espace/professionnel/dr-example",
    });
    expect(professional).not.toContain("/members");
    expect(professional).not.toContain("navTeam");
  });

  it("keeps Company settings active across its sections only", () => {
    const company: AccountDashboardActivity = {
      type: "company",
      membershipId: "m-company",
      slug: "company-example",
      displayName: "Company Example",
      profileStatus: "published",
      role: "manager",
    };

    for (const section of [
      "profile",
      "categories",
      "branches",
      "services",
      "equipment",
      "coverage",
      "contacts",
      "affiliations",
    ]) {
      const html = render({
        activeActivity: company,
        currentPath: "/espace/entreprise/company-example",
        section,
      });
      expect(html).toMatch(
        activeLinkPattern(
          "/espace/entreprise/company-example?section=profile",
        ),
      );
    }

    const account = render({
      activeActivity: company,
      currentPath: "/espace/compte",
      section: "services",
    });
    expect(account).not.toMatch(
      activeLinkPattern(
        "/espace/entreprise/company-example?section=profile",
      ),
    );

    const crm = render({
      activeActivity: company,
      currentPath: "/espace/entreprise/company-example/leads",
      section: "services",
    });
    expect(crm).not.toMatch(
      activeLinkPattern(
        "/espace/entreprise/company-example?section=profile",
      ),
    );
    expect(crm).toMatch(
      activeLinkPattern("/espace/entreprise/company-example/leads"),
    );

    const verification = render({
      activeActivity: company,
      currentPath: "/espace/entreprise/company-example",
      section: "verification",
    });
    expect(verification).not.toMatch(
      activeLinkPattern(
        "/espace/entreprise/company-example?section=profile",
      ),
    );
    expect(verification).toMatch(
      activeLinkPattern(
        "/espace/entreprise/company-example?section=verification",
      ),
    );
  });

  it("groups professional profile management under one settings item", () => {
    const professional: AccountDashboardActivity = {
      type: "professional",
      membershipId: "m-professional",
      slug: "dr-example",
      displayName: "Dr Example",
      profileStatus: "published",
      role: "owner",
    };
    const base = "/espace/professionnel/dr-example";
    const html = render({
      activeActivity: professional,
      currentPath: base,
    });

    expect(html).toMatch(activeLinkPattern(base));
    expect(html).toContain(`href="${base}/leads"`);
    expect(html).toContain(`href="${base}?section=verification"`);
    expect(html).toContain(`href="${base}?section=profile"`);
    expect(html).not.toContain("?section=profession");
    expect(html).not.toContain("?section=services");
    expect(html).not.toContain("?section=languages");
    expect(html).not.toContain("?section=locations");
    expect(html).not.toContain("?section=coverage");
    expect(html).not.toContain("?section=contacts");
    expect(html).not.toContain("?section=affiliations");
  });

  it("keeps Professional settings active across its sections only", () => {
    const professional: AccountDashboardActivity = {
      type: "professional",
      membershipId: "m-professional",
      slug: "dr-example",
      displayName: "Dr Example",
      profileStatus: "published",
      role: "owner",
    };
    const base = "/espace/professionnel/dr-example";
    const settingsHref = `${base}?section=profile`;

    for (const section of [
      "profile",
      "profession",
      "services",
      "languages",
      "locations",
      "coverage",
      "contacts",
      "affiliations",
    ]) {
      const html = render({
        activeActivity: professional,
        currentPath: base,
        section,
      });
      expect(html).toMatch(activeLinkPattern(settingsHref));
    }

    const verification = render({
      activeActivity: professional,
      currentPath: base,
      section: "verification",
    });
    expect(verification).not.toMatch(activeLinkPattern(settingsHref));
    expect(verification).toMatch(
      activeLinkPattern(`${base}?section=verification`),
    );

    const crm = render({
      activeActivity: professional,
      currentPath: `${base}/leads`,
      section: "services",
    });
    expect(crm).not.toMatch(activeLinkPattern(settingsHref));
    expect(crm).toMatch(activeLinkPattern(`${base}/leads`));
  });
});
