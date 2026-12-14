// @vitest-environment node
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountSidebar } from "@/components/workspace/account-sidebar";
import { CompanyDashboard } from "@/components/workspace/company-dashboard";
import { CompanyOverview } from "@/components/workspace/company-overview";
import { CompanyProfileEditor } from "@/components/workspace/company-profile-editor";
import { CompanyProfilePreviewContent } from "@/components/workspace/company-profile-preview";
import { ListingLeadActivity, NewLeadMetric } from "@/components/workspace/listing-lead-overview";
import { ProfessionalDashboard } from "@/components/workspace/professional-dashboard";
import { ProfessionalOverview, type ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import { ProfessionalProfileEditor } from "@/components/workspace/professional-profile-editor";
import { ProviderProfileNavigation } from "@/components/workspace/provider-profile-navigation";
import type { Id } from "@/convex/_generated/dataModel";
import { buildAccountNavigation, type AccountNavActivityItem } from "@/domain/account-navigation";
import {
  DEFAULT_COMPANY_ROLE_PERMISSIONS,
  DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS,
} from "@/domain/provider-team-permissions";
import messages from "@/messages/en.json";

const state = vi.hoisted(() => ({
  activities: [] as AccountNavActivityItem[],
  searchParams: new URLSearchParams(),
  useQuery: vi.fn(),
}));

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  useQuery: state.useQuery,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => state.searchParams,
}));

vi.mock("@/components/auth/auth-transition", () => ({
  useAuthTransition: () => ({ isSigningOut: false, phase: "idle", signOut: async () => undefined }),
}));

vi.mock("@/components/auth/use-resolved-convex-auth", () => ({
  useResolvedConvexAuth: () => ({ isAuthenticated: true, isLoading: false }),
}));

vi.mock("@/components/auth/use-sign-out-without-return-to", () => ({
  useSignOutWithoutReturnTo: () => ({ isSigningOut: false, signOut: async () => undefined }),
}));

vi.mock("@/components/workspace/account-workspace-shell", () => ({
  useAccountWorkspace: () => ({ activities: state.activities }),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, className, href, scroll, ...props }: {
    children: ReactNode;
    className?: string;
    href: string | { pathname: string; query: Record<string, string> };
    scroll?: boolean;
    [key: string]: unknown;
  }) => {
    void scroll;
    return (
      <a
        {...props}
        className={className}
        href={typeof href === "string" ? href : `${href.pathname}?${new URLSearchParams(href.query)}`}
      >
        {children}
      </a>
    );
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const workspace: ComponentProps<typeof CompanyOverview>["workspace"] = {
  // Administrative manage access can report a null role even for a member.
  membershipRole: null,
  membershipPermissions: [...DEFAULT_COMPANY_ROLE_PERMISSIONS.owner],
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

function renderWithIntl(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Casablanca">
      {node}
    </NextIntlClientProvider>,
  );
}

function renderOverview() {
  return renderWithIntl(<CompanyOverview locale="en" workspace={workspace} />);
}

function makeProfessionalWorkspace(
  overrides: Partial<Omit<ProfessionalWorkspace, "managed">> & {
    managed?: Partial<ProfessionalWorkspace["managed"]>;
  } = {},
): ProfessionalWorkspace {
  const { managed: managedOverrides, ...restOverrides } = overrides;
  return {
    membershipRole: "owner",
    membershipPermissions: [...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS.owner],
    managed: {
      _id: "test-professional" as Id<"professionals">,
      slug: "dr-test",
      displayName: "Dr Test",
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: Date.UTC(2026, 8, 1),
      ...managedOverrides,
    },
    professions: [],
    specialties: [],
    services: [],
    languages: [],
    locations: [],
    serviceAreas: [],
    contactMethods: [],
    ...restOverrides,
  } as ProfessionalWorkspace;
}

describe("Company Overview Leads", () => {
  beforeEach(() => {
    state.activities = [];
    state.searchParams = new URLSearchParams();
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
    expect(html).toContain("Lead received");
    expect(html).not.toContain(">Leads received</p>");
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

describe("Lead Overview Copy & Pluralization", () => {
  it("pluralizes leadsReceived accurately and shows a zero-state note on NewLeadMetric", () => {
    const zeroHtml = renderWithIntl(
      <>
        <NewLeadMetric
          data={{ newLeads: { count: 0, capped: false }, months: [] }}
          href="/espace/professionnel/dr-test/leads"
        />
        <ListingLeadActivity
          canView
          data={{
            newLeads: { count: 0, capped: false },
            months: [{ count: 1, capped: false, monthStart: Date.UTC(2026, 8, 1) }],
          }}
          href="/espace/professionnel/dr-test/leads"
          locale="en"
        />
      </>,
    );
    expect(zeroHtml).toContain("No new leads right now");
    expect(zeroHtml).not.toContain("Review new leads");
    expect(zeroHtml).toContain(">Lead received</p>");

    const multiHtml = renderWithIntl(
      <>
        <NewLeadMetric
          data={{ newLeads: { count: 3, capped: false }, months: [] }}
          href="/espace/professionnel/dr-test/leads"
        />
        <ListingLeadActivity
          canView
          data={{
            newLeads: { count: 3, capped: false },
            months: [{ count: 3, capped: false, monthStart: Date.UTC(2026, 8, 1) }],
          }}
          href="/espace/professionnel/dr-test/leads"
          locale="en"
        />
      </>,
    );
    expect(multiHtml).toContain("Review new leads");
    expect(multiHtml).toContain(">Leads received</p>");
  });
});

describe("Professional Overview Hierarchy & Draft-First Layout", () => {
  beforeEach(() => {
    state.activities = [];
    state.searchParams = new URLSearchParams();
    state.useQuery.mockReset();
  });

  it("prioritizes profile readiness, Edit profile, and Practical info on never-published drafts", () => {
    const draftWorkspace = makeProfessionalWorkspace({
      managed: { profileStatus: "draft" },
    });

    const html = renderWithIntl(<ProfessionalOverview locale="en" workspace={draftWorkspace} />);
    expect(html).toContain('href="/espace/professionnel/dr-test?section=profile"');
    expect(html).toContain("Edit profile");
    expect(html).toContain('href="/espace/professionnel/dr-test?section=practical"');
    expect(html).toContain("Practical info");
    expect(html).toContain("Profile photo, opening hours, consultation fee, INPE / Order number");
    expect(html).toContain('<details class="group border-t border-[#e6edeb]" open=""');
    expect(html).toContain("Leads will start arriving here once your profile is published in the directory.");
    expect(html).not.toContain('data-slot="chart"');
  });

  it("shows lead activity, secondary Unpublish, and auto-expanded incomplete checklist when published", () => {
    state.useQuery.mockImplementation((_query, args) =>
      args && typeof args === "object" && "provider" in args && "monthStart" in args
        ? {
            newLeads: { count: 2, capped: false },
            months: [{ count: 2, capped: false, monthStart: Date.UTC(2026, 8, 1) }],
          }
        : null,
    );
    const publishedWorkspace = makeProfessionalWorkspace({
      membershipRole: "owner",
      managed: {
        profileStatus: "published",
        publishedAt: Date.UTC(2026, 7, 1),
      },
    });

    const html = renderWithIntl(<ProfessionalOverview locale="en" workspace={publishedWorkspace} />);
    expect(html).toContain('href="/espace/professionnel/dr-test?section=profile"');
    expect(html).toContain("View public profile");
    expect(html).toContain('data-slot="chart"');
    expect(html).toContain('<details class="group border-t border-[#e6edeb]" open=""');
    // Unpublish uses secondary button styling rather than primary solid teal.
    expect(html).toMatch(/<button[^>]*bg-white[^>]*>Unpublish<\/button>/);
  });

  it("collapses a 100% checklist and shows the owner-only verification note for managers", () => {
    state.useQuery.mockImplementation((_query, args) =>
      args && typeof args === "object" && "provider" in args && "monthStart" in args
        ? {
            newLeads: { count: 0, capped: false },
            months: [{ count: 0, capped: false, monthStart: Date.UTC(2026, 8, 1) }],
          }
        : null,
    );
    const completeManagerWorkspace = makeProfessionalWorkspace({
      membershipRole: "manager",
      managed: {
        profileStatus: "published",
        publishedAt: Date.UTC(2026, 7, 1),
        headlineFr: "Cardiologue à Casablanca",
      },
      professions: [{ isPrimary: true, nameFr: "Médecin", nameAr: "طبيب", nameEn: "Doctor" }] as unknown as ProfessionalWorkspace["professions"],
      specialties: [{ isPrimary: true, nameFr: "Cardiologie", nameAr: "أمراض القلب", nameEn: "Cardiology" }] as unknown as ProfessionalWorkspace["specialties"],
      services: [{ nameFr: "Consultation", nameAr: "استشارة", nameEn: "Consultation" }] as unknown as ProfessionalWorkspace["services"],
      locations: [{ city: { nameFr: "Casablanca", nameAr: "الدار البيضاء", nameEn: "Casablanca" } }] as unknown as ProfessionalWorkspace["locations"],
      contactMethods: [{ status: "active", isPublic: true }] as unknown as ProfessionalWorkspace["contactMethods"],
    });

    const html = renderWithIntl(<ProfessionalOverview locale="en" workspace={completeManagerWorkspace} />);
    expect(html).toContain("Read-only for managers. Only the listing owner can submit verification documents.");
    expect(html).not.toContain("<details class=\"group border-t border-[#e6edeb]\" open");
    expect(html).not.toContain(">Unpublish<");
  });

  it("counts Arabic or English intro text toward profile readiness", () => {
    state.useQuery.mockImplementation((_query, args) =>
      args && typeof args === "object" && "provider" in args && "monthStart" in args
        ? {
            newLeads: { count: 0, capped: false },
            months: [{ count: 0, capped: false, monthStart: Date.UTC(2026, 8, 1) }],
          }
        : null,
    );
    const arabicIntroWorkspace = makeProfessionalWorkspace({
      managed: {
        profileStatus: "published",
        publishedAt: Date.UTC(2026, 7, 1),
        headlineAr: "طبيب قلب في الدار البيضاء",
      },
      professions: [{ isPrimary: true, nameFr: "Médecin", nameAr: "طبيب", nameEn: "Doctor" }] as unknown as ProfessionalWorkspace["professions"],
      specialties: [{ isPrimary: true, nameFr: "Cardiologie", nameAr: "أمراض القلب", nameEn: "Cardiology" }] as unknown as ProfessionalWorkspace["specialties"],
      services: [{ nameFr: "Consultation", nameAr: "استشارة", nameEn: "Consultation" }] as unknown as ProfessionalWorkspace["services"],
      locations: [{ city: { nameFr: "Casablanca", nameAr: "الدار البيضاء", nameEn: "Casablanca" } }] as unknown as ProfessionalWorkspace["locations"],
      contactMethods: [{ status: "active", isPublic: true }] as unknown as ProfessionalWorkspace["contactMethods"],
    });

    const html = renderWithIntl(<ProfessionalOverview locale="en" workspace={arabicIntroWorkspace} />);
    expect(html).toContain("100%");
    expect(html).not.toContain('<details class="group border-t border-[#e6edeb]" open');
  });
});

describe("AccountSidebar Professional Navigation", () => {
  beforeEach(() => {
    state.searchParams = new URLSearchParams();
    state.useQuery.mockReset();
  });

  it("groups profile, practical info, and listing sections inside Listing details and auto-expands when active", () => {
    state.searchParams = new URLSearchParams({ section: "profile" });
    state.useQuery.mockReturnValue({
      newLeads: { count: 4, capped: false },
      months: [],
    });
    const model = buildAccountNavigation({
      activities: [
        {
          type: "professional",
          membershipId: "m1",
          professionalId: "prof-1",
          slug: "dr-test",
          displayName: "Dr Test",
          profileStatus: "draft",
          role: "owner",
        },
        {
          type: "professional",
          membershipId: "m2",
          professionalId: "prof-2",
          slug: "dr-archived",
          displayName: "Dr Archived",
          profileStatus: "archived",
          role: "manager",
        },
      ],
    });

    const html = renderWithIntl(
      <AccountSidebar
        activityRoute={{ type: "professional", slug: "dr-test", href: "/espace/professionnel/dr-test" }}
        currentPath="/espace/professionnel/dr-test"
        displayName="Dr Test"
        model={model}
        selectedActivity={model.activities[0]}
      />,
    );

    expect(html).toContain("Listing details");
    expect(html).toContain('<details class="group/account-section" open=""');
    const listingDetailsGroup = html.match(/<details class="group\/account-section" open="">.*?<\/details>/)?.[0] ?? "";
    expect(listingDetailsGroup).toContain('href="/espace/professionnel/dr-test?section=profile"');
    expect(listingDetailsGroup).toContain('href="/espace/professionnel/dr-test?section=practical"');
    expect(listingDetailsGroup).toContain('href="/espace/professionnel/dr-test?section=locations"');
    expect(html).toContain('data-testid="sidebar-new-leads-badge"');
    expect(html).toContain(">4<");
    expect(html).toContain("Draft");
    expect(html).toContain("Archived");
    expect(html).toContain("Owner");
    expect(html).toContain("Manager");
    expect(html).toContain("opacity-65");
  });

  it("renders grouped professional and company switcher sections, avatars, empty CTA, and search threshold", () => {
    const mixed = buildAccountNavigation({
      activities: [
        {
          type: "professional",
          membershipId: "m1",
          professionalId: "prof-1",
          slug: "dr-amina",
          displayName: "Dr Amina Benali",
          profileStatus: "published",
          profileImage: { url: "https://cdn.example.ma/amina.webp", width: 200, height: 200 },
          role: "owner",
        },
        {
          type: "company",
          membershipId: "m2",
          companyId: "comp-1",
          slug: "atlas-medical",
          displayName: "Atlas Medical",
          profileStatus: "draft",
          role: "owner",
        },
      ],
    });

    const mixedHtml = renderWithIntl(
      <AccountSidebar
        activityRoute={{ type: "professional", slug: "dr-amina", href: "/espace/professionnel/dr-amina" }}
        currentPath="/espace/professionnel/dr-amina"
        displayName="Amina"
        model={mixed}
        selectedActivity={mixed.activities[0]}
      />,
    );

    expect(mixedHtml).toContain('data-testid="activity-switcher-trigger"');
    expect(mixedHtml).toContain('aria-expanded="false"');
    expect(mixedHtml).toContain('data-testid="activity-switcher-panel"');
    expect(mixedHtml).toContain("Professional profiles");
    expect(mixedHtml).toContain("Company profiles");
    expect(mixedHtml).toContain("AM");
    expect(mixedHtml).toContain("amina.webp");
    expect(mixedHtml).not.toContain("Filter activities…");

    const emptyModel = buildAccountNavigation({ activities: [] });
    const emptyHtml = renderWithIntl(
      <AccountSidebar
        activityRoute={undefined}
        currentPath="/espace/compte"
        displayName="Visitor"
        model={emptyModel}
        onCloseSidebar={() => undefined}
        selectedActivity={undefined}
        sidebarId="test-sidebar"
      />,
    );
    expect(emptyHtml).toContain("Add an activity");
    expect(emptyHtml).toContain('data-testid="workspace-sidebar-close"');
    expect(emptyHtml).toContain('aria-controls="test-sidebar"');
    expect(emptyHtml).toContain('aria-label="Close sidebar"');
    expect(emptyHtml).not.toContain('data-testid="activity-switcher-panel"');

    const manyModel = buildAccountNavigation({
      activities: Array.from({ length: 6 }, (_, index) => ({
        type: "professional" as const,
        membershipId: `m-${index}`,
        professionalId: `prof-${index}`,
        slug: `dr-${index}`,
        displayName: `Dr Activity ${index}`,
        profileStatus: "published" as const,
        role: "owner",
      })),
    });
    const manyHtml = renderWithIntl(
      <AccountSidebar
        activityRoute={{ type: "professional", slug: "dr-0", href: "/espace/professionnel/dr-0" }}
        currentPath="/espace/professionnel/dr-0"
        displayName="Owner"
        model={manyModel}
        selectedActivity={manyModel.activities[0]}
      />,
    );
    expect(manyHtml).toContain("Filter activities…");
  });
});

describe("ProfessionalDashboard Inline Editing", () => {
  beforeEach(() => {
    state.searchParams = new URLSearchParams();
    state.useQuery.mockReset();
  });

  it("shows the editor skeleton while loading an editor section", () => {
    state.searchParams = new URLSearchParams({ section: "locations" });
    state.useQuery.mockReturnValue(undefined);

    const html = renderWithIntl(<ProfessionalDashboard slug="dr-test" />);
    expect(html).toContain('data-loading="provider-settings-editor"');
  });

  it("renders ProfessionalProfileEditor inline inside /espace/professionnel/[slug] with workspace section links", () => {
    state.searchParams = new URLSearchParams({ section: "profile" });
    state.useQuery.mockReturnValue(
      makeProfessionalWorkspace({
        managed: {
          slug: "dr-test",
          displayName: "Dr Test",
        },
      }),
    );

    const html = renderWithIntl(<ProfessionalDashboard slug="dr-test" />);
    expect(html).toContain(">Dr Test<");
    expect(html).toContain(">Profile<");
    expect(html).toContain('href="/espace/professionnel/dr-test?section=practical"');
    expect(html).toContain('href="/espace/professionnel/dr-test?section=locations"');
    expect(html).not.toContain("/espace/compte?professional=");
  });
});

describe("Company workspace Listing details", () => {
  const companyHref = "/espace/entreprise/test-company";

  beforeEach(() => {
    state.activities = [];
    state.searchParams = new URLSearchParams();
    state.useQuery.mockReset();
  });

  function renderSidebar(
    permissions?: readonly string[],
    currentPath = companyHref,
    role = "owner",
  ) {
    const model = buildAccountNavigation({
      activities: [{
        type: "company", membershipId: "m1", companyId: "test-company", slug: "test-company",
        displayName: "Test Company", role, ...(permissions ? { permissions } : {}),
      }],
    });
    return renderWithIntl(
      <AccountSidebar
        activityRoute={{ type: "company", slug: "test-company", href: companyHref }}
        currentPath={currentPath}
        displayName="Owner"
        model={model}
        selectedActivity={model.activities[0]}
      />,
    );
  }

  it("groups every company section in the sidebar and expands it on an active one", () => {
    state.searchParams = new URLSearchParams({ section: "services" });
    const group = renderSidebar().match(/<details class="group\/account-section" open="">.*?<\/details>/)?.[0] ?? "";
    expect(group).toContain("Listing details");
    for (const section of ["profile", "practical", "categories", "services", "branches", "coverage", "contacts", "affiliations"]) {
      expect(group).toContain(`href="${companyHref}?section=${section}"`);
    }
    expect(group).toMatch(/<a aria-current="page"[^>]*section=services"/);
    expect(group).not.toContain("section=profession");

    state.searchParams = new URLSearchParams();
    expect(renderSidebar()).not.toContain('<details class="group/account-section" open=""');
  });

  it("keeps Equipment outside the group, right after Verification", () => {
    state.searchParams = new URLSearchParams({ section: "equipment" });
    const html = renderSidebar();
    expect(html).not.toContain('<details class="group/account-section" open=""');
    expect(html).toMatch(/section=verification".*?<\/a><a aria-current="page"[^>]*section=equipment"/);
    expect(renderSidebar(["affiliations.manage"], companyHref, "manager")).not.toContain("section=equipment");
  });

  it("shows only the sections a member may open", () => {
    const html = renderSidebar(["affiliations.manage"], companyHref, "manager");
    expect(html).toContain(`${companyHref}?section=affiliations`);
    expect(html).not.toContain(`${companyHref}?section=profile`);
    expect(renderSidebar(["leads.assigned"], companyHref, "sales")).not.toContain("Listing details");
  });

  it("keeps the section active on a legacy account editor link without highlighting the personal profile", () => {
    state.searchParams = new URLSearchParams({ company: "test-company", section: "branches" });
    const html = renderSidebar(undefined, "/espace/compte");
    expect(html).toMatch(/<a aria-current="page"[^>]*section=branches"/);
    expect(html).not.toMatch(/<a aria-current="page"[^>]*href="\/espace\/compte"/);
  });

  it("shows the editor skeleton, then the editor with workspace section links", () => {
    state.searchParams = new URLSearchParams({ section: "branches" });
    state.useQuery.mockReturnValue(undefined);
    expect(renderWithIntl(<CompanyDashboard slug="test-company" />)).toContain('data-loading="provider-settings-editor"');

    state.searchParams = new URLSearchParams({ section: "profile" });
    state.useQuery.mockReturnValue(workspace);
    const html = renderWithIntl(<CompanyDashboard slug="test-company" />);
    expect(html).toContain(">Test Company<");
    expect(html).toMatch(/<h1[^>]*><bdi>Company profile<\/bdi><\/h1>/);
    expect(html).toContain(`href="${companyHref}?section=services"`);
    expect(html).not.toContain(`href="${companyHref}?section=equipment"`);
    expect(html).toMatch(/aria-haspopup="dialog"[\s\S]*Preview profile/);
    expect(html).not.toContain("/espace/compte?company=");
  });

  it("replaces the editor of an archived company with a read-only preview", () => {
    state.useQuery.mockReturnValue(null);
    const html = renderWithIntl(
      <CompanyProfileEditor
        locale="en"
        section="profile"
        workspace={{ ...workspace, managed: { ...workspace.managed, profileStatus: "archived" } }}
      />,
    );
    expect(html).toContain('data-testid="archived-profile-banner"');
    expect(html).toContain("Test Company");
    expect(html).not.toContain('data-slot="provider-profile-navigation"');
    expect(html).not.toContain("<form");
    // Archived hours cannot be read, so the preview does not claim there are none.
    expect(html).not.toContain("Opening hours");
  });

  const geography = (name: string) => ({ slug: name.toLowerCase(), nameFr: name, nameAr: name, nameEn: name });
  const contact = (id: string, value: string, overrides = {}) => ({
    _id: id, type: "email", value, isPrimary: false, isPublic: true, status: "active", ...overrides,
  });
  const branch = (id: string, overrides = {}) => ({
    _id: id, branchLabel: `Label ${id}`, isPrimary: false, isPublic: true, status: "active",
    addressLine1: `Street ${id}`, region: geography("Region"), provincePrefecture: geography("Province"),
    city: geography("Rabat"), contactMethods: [], ...overrides,
  });
  const populated = {
    ...workspace,
    managed: { ...workspace.managed, headlineEn: "Care equipment", descriptionFr: "Texte français", customServices: ["Mattress disinfection"] },
    categories: [{ ...geography("Supplier"), key: "supplier", isPrimary: true }],
    services: [
      { ...geography("Repairs"), key: "repairs" },
      { key: "untranslated", slug: "untranslated", nameFr: "Sans anglais", nameAr: "x" },
    ],
    equipment: [{
      ...geography("Wheelchair"), key: "wheelchair", equipmentTypeId: "wheelchair", offersSale: true, offersRental: false,
      offersDelivery: true, offersInstallation: false, offersMaintenance: false,
      equipmentId: "e1", productSlug: "wheelchair", image: null, details: { name: "City 200", salePrice: 1500 },
    }],
    serviceAreas: [{ region: geography("Souss"), city: geography("Agadir") }],
    contactMethods: [
      contact("c1", "public@example.test"),
      contact("c2", "private@example.test", { isPublic: false }),
      contact("c3", "archived@example.test", { status: "archived" }),
    ],
    branches: [
      branch("main", { isPrimary: true, contactMethods: [contact("b1", "main@example.test")] }),
      branch("second", { contactMethods: [contact("b2", "hidden@example.test", { isPublic: false })] }),
      branch("secret", { isPublic: false }),
      branch("closed", { status: "inactive" }),
    ],
  } as unknown as ComponentProps<typeof CompanyProfilePreviewContent>["workspace"];

  it("previews only what the public company page would show", () => {
    const html = renderWithIntl(<CompanyProfilePreviewContent locale="en" workspace={populated} />);
    for (const shown of [
      "Care equipment", "Supplier", "Repairs", "Mattress disinfection", "Wheelchair", "1 item for sale", "Delivery", "Agadir",
      "Street main", "Label second", "public@example.test", "main@example.test",
      "No description added in this language yet.", "1 private contact hidden from visitors",
    ]) expect(html).toContain(shown);
    for (const hidden of [
      "Texte français", "Sans anglais", "Street secret", "Street closed",
      "private@example.test", "archived@example.test", "hidden@example.test",
    ]) expect(html).not.toContain(hidden);
    expect(html).toContain('dir="ltr"');
    expect(renderWithIntl(<CompanyProfilePreviewContent locale="ar" workspace={populated} />)).toMatch(/^<div[^>]*dir="rtl"/);
  });

  it("uses saved hours of public branches and the listing default", () => {
    const closed = { kind: "closed" };
    const weekly = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => [day, closed]));
    state.useQuery.mockImplementation((_query, args) =>
      args === "skip" || "id" in args.target
        ? undefined
        : {
            image: null,
            listing: { weekly, noteFr: "Default note" },
            places: [
              { place: { kind: "companyBranch", id: "main" }, hours: { weekly, noteFr: "Main note" } },
              { place: { kind: "companyBranch", id: "secret" }, hours: { weekly, noteFr: "Secret note" } },
            ],
          },
    );
    const html = renderWithIntl(<CompanyProfilePreviewContent locale="en" workspace={populated} />);
    expect(html).toContain("Main note");
    expect(html).toContain("Default note");
    expect(html).not.toContain("Secret note");
  });

  it("does not request practical details for a member who cannot edit the listing", () => {
    state.useQuery.mockReturnValue(null);
    renderWithIntl(
      <CompanyProfilePreviewContent
        locale="en"
        workspace={{ ...workspace, membershipPermissions: ["affiliations.manage"] }}
      />,
    );
    expect(state.useQuery.mock.calls.map((call) => call[1])).toContain("skip");
    expect(state.useQuery.mock.calls.map((call) => call[1])).not.toContainEqual({ target: { kind: "company", id: "test-company" } });
  });
});

describe("ProviderProfileNavigation & Editor Toolbar", () => {
  beforeEach(() => {
    state.searchParams = new URLSearchParams();
    state.useQuery.mockReset();
  });

  it("renders single-row non-wrapping tabs, active aria-current, section counts, integrated actions, and custom hrefs", () => {
    const html = renderWithIntl(
      <ProviderProfileNavigation
        actions={
          <button aria-haspopup="dialog" type="button">
            Preview profile
          </button>
        }
        counts={{
          profession: 2,
          services: 0,
          locations: 3,
          contacts: 1,
        }}
        getSectionHref={(item) => `/espace/admin/fiches/professionnel/dr-test?section=${item}`}
        section="locations"
        slug="dr-test"
        type="professional"
      />,
    );

    expect(html).toMatch(/<nav[^>]*aria-label="Edit profile"[^>]*class="[^"]*flex-nowrap[^"]*"/);
    expect(html).not.toMatch(/<nav[^>]*class="[^"]*flex-wrap[^"]*"/);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/espace\/admin\/fiches\/professionnel\/dr-test\?section=locations"/);
    expect(html).toContain('href="/espace/admin/fiches/professionnel/dr-test?section=practical"');
    expect(html).toContain('href="/espace/admin/fiches/professionnel/dr-test?section=contacts"');
    expect(html).toContain('data-slot="provider-tab-count"');
    expect(html).toContain("tabular-nums");
    expect(html).toMatch(/Locations<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>3<\/span>/);
    expect(html).toMatch(/Contacts<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>1<\/span>/);
    expect(html).toMatch(/Profession &amp; specialties<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>2<\/span>/);
    // Zero counts are omitted to avoid cluttering empty tabs.
    expect(html).not.toMatch(/Services<\/span>\s*<span[^>]*data-slot="provider-tab-count"/);
    expect(html).toContain('data-slot="provider-profile-navigation-actions"');
    expect(html).toMatch(/data-slot="provider-profile-navigation-actions"[\s\S]*aria-haspopup="dialog"[^>]*>Preview profile<\/button>/);
  });

  it("wires live workspace counts and integrated Preview profile action in ProfessionalProfileEditor", () => {
    const populatedWorkspace = makeProfessionalWorkspace({
      professions: [{ isPrimary: true, nameFr: "Médecin", nameAr: "طبيب", nameEn: "Doctor" }] as unknown as ProfessionalWorkspace["professions"],
      specialties: [
        { isPrimary: true, nameFr: "Cardiologie", nameAr: "أمراض القلب", nameEn: "Cardiology" },
        { isPrimary: false, nameFr: "Médecine interne", nameAr: "الطب الباطني", nameEn: "Internal medicine" },
      ] as unknown as ProfessionalWorkspace["specialties"],
      services: [{ nameFr: "Consultation", nameAr: "استشارة", nameEn: "Consultation" }] as unknown as ProfessionalWorkspace["services"],
      languages: [
        { nameFr: "Français", nameAr: "الفرنسية", nameEn: "French" },
        { nameFr: "Arabe", nameAr: "العربية", nameEn: "Arabic" },
      ] as unknown as ProfessionalWorkspace["languages"],
      locations: [{ city: { nameFr: "Casablanca", nameAr: "الدار البيضاء", nameEn: "Casablanca" } }] as unknown as ProfessionalWorkspace["locations"],
      serviceAreas: [{ region: { nameFr: "Casablanca-Settat", nameAr: "الدار البيضاء-سطات", nameEn: "Casablanca-Settat" } }] as unknown as ProfessionalWorkspace["serviceAreas"],
      contactMethods: [
        { status: "active", isPublic: true },
        { status: "archived", isPublic: false },
      ] as unknown as ProfessionalWorkspace["contactMethods"],
    });

    const html = renderWithIntl(
      <ProfessionalProfileEditor
        locale="en"
        section="profile"
        workspace={populatedWorkspace}
      />,
    );

    expect(html).toContain('data-slot="provider-profile-navigation"');
    expect(html).toContain('data-slot="provider-profile-navigation-actions"');
    expect(html).toMatch(/aria-haspopup="dialog"[\s\S]*Preview profile/);
    // Profession count sums professions (1) + specialties (2) = 3.
    expect(html).toMatch(/Profession &amp; specialties<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>3<\/span>/);
    // Contacts count includes only active contacts (1), excluding archived.
    expect(html).toMatch(/Contacts<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>1<\/span>/);
    expect(html).toMatch(/Languages<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>2<\/span>/);
  });

  it("wires live company counts and company-specific labels in CompanyProfileEditor", () => {
    const populatedCompanyWorkspace: ComponentProps<typeof CompanyProfileEditor>["workspace"] = {
      ...workspace,
      categories: [{ assignmentId: "c1" }] as unknown as ComponentProps<typeof CompanyProfileEditor>["workspace"]["categories"],
      services: [{ assignmentId: "s1" }, { assignmentId: "s2" }] as unknown as ComponentProps<typeof CompanyProfileEditor>["workspace"]["services"],
      equipment: [{ equipmentId: "e1" }] as unknown as ComponentProps<typeof CompanyProfileEditor>["workspace"]["equipment"],
      branches: [
        { _id: "b1", status: "active" },
        { _id: "b2", status: "inactive" },
      ] as unknown as ComponentProps<typeof CompanyProfileEditor>["workspace"]["branches"],
      serviceAreas: [{ serviceAreaId: "a1" }] as unknown as ComponentProps<typeof CompanyProfileEditor>["workspace"]["serviceAreas"],
      contactMethods: [
        { _id: "ct1", status: "active" },
        { _id: "ct2", status: "active" },
        { _id: "ct3", status: "archived" },
      ] as unknown as ComponentProps<typeof CompanyProfileEditor>["workspace"]["contactMethods"],
    };

    const html = renderWithIntl(
      <CompanyProfileEditor
        locale="en"
        section="profile"
        workspace={populatedCompanyWorkspace}
      />,
    );

    expect(html).toMatch(/<nav[^>]*aria-label="Edit profile"[^>]*class="[^"]*flex-nowrap[^"]*"/);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>[\s\S]*Company profile<\/span>/);
    expect(html).toMatch(/Categories<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>1<\/span>/);
    expect(html).toMatch(/Services<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>2<\/span>/);
    expect(html).not.toMatch(/Equipment<\/span>/);
    expect(html).toMatch(/Branches<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>1<\/span>/);
    expect(html).toMatch(/Contacts<\/span>\s*<span[^>]*data-slot="provider-tab-count"[^>]*>2<\/span>/);
  });
});
