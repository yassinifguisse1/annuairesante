// @vitest-environment node
import { getFunctionName, type FunctionReference } from "convex/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ActivitySwitcher } from "@/components/workspace/activity-switcher";
import { CompanyMembersPage } from "@/components/workspace/company-members-page";
import { ListingPublicationCard } from "@/components/workspace/provider-overview-cards";
import { buildAccountNavigation } from "@/domain/account-navigation";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

const state = vi.hoisted(() => ({ results: {} as Record<string, unknown> }));

vi.mock("convex/react", () => ({
  useAction: () => vi.fn(),
  useMutation: () => vi.fn(),
  useQuery: (reference: FunctionReference<"query">) => state.results[getFunctionName(reference)],
}));
vi.mock("@/components/workspace/require-auth", () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: ReactNode; href: unknown }) => <a href={String(href)}>{children}</a>,
  usePathname: () => "/espace",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function render(children: ReactNode, locale: "en" | "ar" = "en") {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Casablanca">
      {children}
    </NextIntlClientProvider>,
  );
}

function teamPage({ isOwner, locale }: { isOwner: boolean; locale?: "en" | "ar" }) {
  const roles = [
    { customRoleId: "r1", name: "Receptionist", permissions: ["leads.manage"], memberCount: 1, canAssign: true, updatedAt: 1 },
    { customRoleId: "r2", name: "Team lead", permissions: ["team.view", "team.manage"], memberCount: 0, canAssign: isOwner, updatedAt: 1 },
  ];
  state.results = {
    "companies/team:getCompanyTeam": {
      companyId: "c1", displayName: "Clinic", canManage: true, canManageOwners: isOwner, canGrantTeamManage: isOwner,
      canLeave: true, canManageCustomRoles: isOwner, customRoles: roles,
      viewerMembershipId: "viewer", viewerRole: isOwner ? "owner" : "manager", viewerPermissions: [],
      members: [{
        membershipId: "m1", displayName: "Salma", email: "salma@example.test", role: "staff", customRoleId: "r1",
        customRoleName: "Receptionist", status: "active", permissions: ["leads.manage"], hasCustomPermissions: false,
        crmScope: "all", isEditable: true, isRemovable: true, updatedAt: 1, hasCrmAccess: true,
      }],
    },
    "companies/invitations:listPending": {
      deliveryAvailable: true,
      invitations: [{
        id: "i1", email: "new@example.test", role: "staff", customRoleId: "r1", customRoleName: "Receptionist",
        permissions: ["leads.manage"], delivery: "sent", expiresAt: 1, sentAt: 1, canManage: true,
      }],
    },
  };
  return render(<CompanyMembersPage slug="clinic" />, locale);
}

describe("Custom Company Roles in the workspace", () => {
  it("lists custom roles after the built-in ones and selects the member's role", () => {
    const html = teamPage({ isOwner: true });
    expect(html).toMatch(/<option value="staff">Staff<\/option><optgroup label="Custom roles">/);
    expect(html).toContain('<option value="custom:r1" selected="">Receptionist</option>');
    expect(html).toContain('<option value="custom:r2">Team lead</option>');
    // Permissions are fixed by the role: no per-member override, no "Custom" badge.
    expect(html).not.toContain("Customize permissions");
    expect(html).not.toContain(`>${en.provider.permissions.customBadge}<`);
    expect(html).toContain(en.provider.customRoles.permissionsFromRole);
    // The pending custom-role invitation names the role and can be renewed.
    expect(html).toContain("⁨Receptionist⁩ · ");
    expect(html).toContain(`>${en.companyInvitation.resend}<`);
  });

  it("shows role management to Owners only and hides unassignable roles from delegates", () => {
    const ownerHtml = teamPage({ isOwner: true });
    expect(ownerHtml).toContain('aria-label="Edit the Receptionist role"');
    expect(ownerHtml).toContain('aria-label="Delete the Receptionist role"');
    expect(ownerHtml).toContain(">Create custom role<");

    const delegateHtml = teamPage({ isOwner: false });
    expect(delegateHtml).not.toContain("Edit the Receptionist role");
    expect(delegateHtml).not.toContain("Create custom role");
    expect(delegateHtml).toContain('value="custom:r1"');
    expect(delegateHtml).not.toContain("Team lead");
  });

  it("renders the owner section in Arabic", () => {
    expect(teamPage({ isOwner: true, locale: "ar" })).toContain(ar.provider.customRoles.description);
  });

  it("names the custom role in the sidebar and the Overview", () => {
    const { activities } = buildAccountNavigation({
      activities: [{
        type: "company", membershipId: "m1", slug: "clinic", displayName: "Clinic", role: "staff",
        customRoleName: "Receptionist", permissions: ["leads.manage"], profileStatus: "published",
      }],
    });
    const switcher = render(
      <ActivitySwitcher activities={activities} addHref="/add" isAccountPage={false} isAdding={false} selected={activities[0]} />,
    );
    expect(switcher).toContain(">Receptionist</bdi>");
    expect(switcher).not.toContain(">Staff<");

    const overview = render(
      <ListingPublicationCard
        listing={{ profileStatus: "published", updatedAt: 1 }}
        locale="en"
        membershipCustomRoleName="Receptionist"
        membershipRole="staff"
        onReviewChange={async () => null}
        publicHref="/clinic"
      />,
    );
    expect(overview).toContain("<bdi>Receptionist</bdi>");
  });
});
