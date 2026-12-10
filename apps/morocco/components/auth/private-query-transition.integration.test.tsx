// @vitest-environment node
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isLoading: false },
  isSigningOut: false,
  pathname: "/espace",
  redirects: [] as string[],
  queryResults: [] as unknown[],
  useQuery: vi.fn(),
  usePaginatedQuery: vi.fn(() => ({ status: "LoadingFirstPage", results: [], isLoading: true, loadMore: vi.fn() })),
}));

vi.mock("convex/react", () => ({
  useQuery: state.useQuery,
  usePaginatedQuery: state.usePaginatedQuery,
  useMutation: () => vi.fn(),
}));

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));

vi.mock("@/components/auth/use-resolved-convex-auth", () => ({
  useResolvedConvexAuth: () => state.auth,
}));

vi.mock("@/components/auth/use-sign-out-without-return-to", () => ({
  useSignOutWithoutReturnTo: () => ({
    isSigningOut: state.isSigningOut,
    signOut: async () => undefined,
  }),
}));

vi.mock("@/components/auth/auth-transition", () => ({
  useAuthTransition: () => ({
    isSigningOut: state.isSigningOut,
    phase: state.isSigningOut ? "signingOut" : "idle",
    signOut: async () => undefined,
  }),
}));

vi.mock("@/components/providers/convex-client-provider", () => ({
  useIsConvexConfigured: () => true,
}));

vi.mock("@/components/workspace/require-auth", () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/components/workspace/account-sidebar", () => ({
  AccountSidebar: () => createElement("nav"),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) =>
    createElement("a", { href }, children),
  redirect: ({ href }: { href: string }) => {
    state.redirects.push(href);
    throw new Error("redirect");
  },
  usePathname: () => state.pathname,
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/lib/use-hydrated", () => ({
  useHydrated: () => true,
}));

import { AuthAccountControl } from "@/components/auth/auth-account-control";
import { AddActivityLink } from "@/components/workspace/add-activity-link";
import { AccountWorkspaceShell } from "@/components/workspace/account-workspace-shell";
import { AdminGeographyManager } from "@/components/workspace/admin-geography-manager";
import { AdminSidebar } from "@/components/workspace/admin-sidebar";
import { AdminTaxonomyManager } from "@/components/workspace/admin-taxonomy-manager";
import { AdminLeadOversight } from "@/components/workspace/leads/admin-lead-oversight";
import { api } from "@/convex/_generated/api";

function renderAccountControl() {
  return renderToStaticMarkup(createElement(AuthAccountControl));
}

function renderAccountWorkspace() {
  return renderToStaticMarkup(
    createElement(
      AccountWorkspaceShell,
      null,
      createElement("p", null, "private workspace"),
    ),
  );
}

function renderAdminSidebar() {
  return renderToStaticMarkup(createElement(AdminSidebar, {
    displayName: "QA Owner",
    accessLevel: "platform_owner",
    items: [],
  }));
}

function renderAddActivityLink() {
  return renderToStaticMarkup(createElement(AddActivityLink));
}

function renderAdminModules() {
  return renderToStaticMarkup(createElement(Fragment, null,
    createElement(AdminGeographyManager, { kind: "regions", locale: "en" }),
    createElement(AdminTaxonomyManager, { section: "professions" }),
    createElement(AdminLeadOversight, { locale: "en", initialObservedAt: Date.UTC(2026, 10, 25) }),
  ));
}

describe("private query subscriptions during auth transitions", () => {
  beforeEach(() => {
    state.auth = { isAuthenticated: true, isLoading: false };
    state.isSigningOut = false;
    state.pathname = "/espace";
    state.redirects = [];
    state.queryResults = [];
    state.usePaginatedQuery.mockClear();
    state.useQuery.mockReset();
    state.useQuery.mockImplementation((_query, args) => {
      if (args === "skip") return undefined;
      return state.queryResults.shift();
    });
  });

  it("loads authenticated account context in the menu and workspace", () => {
    state.queryResults = [
      { displayName: "QA Owner" },
      { hasAdminAccess: false },
    ];
    renderAccountControl();

    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([{}, {}]);

    state.useQuery.mockClear();
    state.queryResults = [
      { displayName: "QA Owner" },
      [],
      { hasAdminAccess: false },
    ];
    expect(renderAccountWorkspace()).toContain("private workspace");
    // The fourth subscription is the pending-items notice (S2).
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([
      {},
      {},
      {},
      {},
    ]);
  });

  it("stops every account-context subscription during sign-out", () => {
    state.isSigningOut = true;

    renderAccountControl();
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([
      "skip",
      "skip",
    ]);

    state.useQuery.mockClear();
    renderAccountWorkspace();
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([
      "skip",
      "skip",
      "skip",
    ]);

    state.useQuery.mockClear();
    renderAdminSidebar();
    renderAddActivityLink();
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual(["skip", "skip"]);
  });

  it.each([
    { phase: "while authentication is loading", isAuthenticated: false, isLoading: true, isSigningOut: false },
    { phase: "during sign-out", isAuthenticated: true, isLoading: false, isSigningOut: true },
    { phase: "while signed out", isAuthenticated: false, isLoading: false, isSigningOut: false },
  ])("stops admin catalog and lead subscriptions $phase", ({ isAuthenticated, isLoading, isSigningOut }) => {
    state.auth = { isAuthenticated, isLoading };
    state.isSigningOut = isSigningOut;
    renderAdminModules();

    expect(state.useQuery.mock.calls.every(([, args]) => args === "skip")).toBe(true);
    expect(state.usePaginatedQuery).toHaveBeenCalledTimes(1);
    expect(state.usePaginatedQuery).toHaveBeenCalledWith(expect.anything(), "skip", expect.anything());
  });

  it("subscribes to admin catalog and lead data once authentication is confirmed", () => {
    renderAdminModules();

    expect(state.useQuery).toHaveBeenCalledWith(api.geography.queries.listGeographyAdmin, expect.objectContaining({ kind: "regions" }));
    expect(state.useQuery).toHaveBeenCalledWith(api.leads.adminQueries.getAdminLeadOversightStats, expect.objectContaining({ filters: expect.any(Object) }));
    expect(state.usePaginatedQuery).toHaveBeenCalledWith(api.taxonomies.queries.listAdminTaxonomies, expect.objectContaining({ kind: "professions" }), expect.anything());
    expect(state.usePaginatedQuery).toHaveBeenCalledWith(api.leads.adminQueries.listAdminLeadOversight, expect.objectContaining({ locale: "en" }), expect.anything());
  });

  it("offers an administrator only Administration, settings, and sign-out", () => {
    state.queryResults = [{ displayName: "QA Owner" }, { hasAdminAccess: true, providerActivityCount: 0 }];
    const headerMenu = renderAccountControl();
    expect([...headerMenu.matchAll(/href="([^"]+)"/g)].map(([, href]) => href)).toEqual([
      "/espace/admin",
      "/espace/admin/compte",
    ]);
    expect(headerMenu).toContain("signOut");

    const sidebar = renderAdminSidebar();
    expect(new Set([...sidebar.matchAll(/href="([^"]+)"/g)].map(([, href]) => href))).toEqual(
      new Set(["/espace/admin/compte"]),
    );
    expect(sidebar).toContain("signOut");
  });

  it("keeps the workspace menu for accounts without administrative access", () => {
    state.queryResults = [{ displayName: "QA Provider" }, { hasAdminAccess: false, providerActivityCount: 1 }];
    const headerMenu = renderAccountControl();
    expect(headerMenu).toContain('href="/espace">myWorkspace</a>');
    expect(headerMenu).toContain('href="/espace/compte"');
    expect(headerMenu).not.toContain("/espace/admin");
  });

  it("hides the add-activity action from administrators only", () => {
    state.queryResults = [{ status: "active" }, { hasAdminAccess: true }];
    expect(renderAddActivityLink()).toBe("");
    state.queryResults = [{ status: "active" }, { hasAdminAccess: false }];
    expect(renderAddActivityLink()).toContain('href="/espace/onboarding"');
    state.queryResults = [{ status: "suspended" }];
    expect(renderAddActivityLink()).toBe("");
  });

  it.each([
    ["/espace", "/espace/admin"],
    ["/espace/onboarding", "/espace/admin"],
    ["/espace/revendications", "/espace/admin"],
    ["/espace/professionnel/dr-mixed", "/espace/admin"],
    ["/espace/entreprise/atlas/leads", "/espace/admin"],
    ["/espace/compte", "/espace/admin/compte"],
  ])("sends an administrator from %s to %s without rendering the account page", (pathname, target) => {
    state.pathname = pathname;
    state.queryResults = [{ displayName: "QA Owner" }, [], { hasAdminAccess: true }];
    expect(renderAccountWorkspace()).not.toContain("private workspace");
    expect(state.redirects).toEqual([target]);
  });

  it("keeps signed-out queries skipped and restores them after login", () => {
    state.auth = { isAuthenticated: false, isLoading: false };
    renderAccountControl();
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([
      "skip",
      "skip",
    ]);

    state.useQuery.mockClear();
    state.auth = { isAuthenticated: true, isLoading: false };
    state.queryResults = [
      { displayName: "QA Owner" },
      { hasAdminAccess: false },
    ];
    renderAccountControl();
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([{}, {}]);
  });
});
