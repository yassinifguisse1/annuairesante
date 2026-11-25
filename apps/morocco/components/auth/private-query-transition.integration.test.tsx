// @vitest-environment node
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isLoading: false },
  isSigningOut: false,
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
  usePathname: () => "/espace",
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/lib/use-hydrated", () => ({
  useHydrated: () => true,
}));

import { AuthAccountControl } from "@/components/auth/auth-account-control";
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
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual([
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
    expect(state.useQuery.mock.calls.map((call) => call[1])).toEqual(["skip"]);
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

  it("places Administration first and shows the provider shortcut for a mixed account", () => {
    const context = { hasAdminAccess: true, providerActivityCount: 1 };
    state.queryResults = [{ displayName: "QA Owner" }, context];
    const headerMenu = renderAccountControl();
    expect(headerMenu.indexOf('href="/espace/admin"')).toBeGreaterThanOrEqual(0);
    expect(headerMenu.indexOf('href="/espace/admin"')).toBeLessThan(headerMenu.indexOf('href="/espace/compte"'));
    expect(headerMenu).toContain('href="/espace">providerWorkspace</a>');

    state.queryResults = [context];
    const sidebar = renderAdminSidebar();
    expect(sidebar).toContain('href="/espace/compte"');
    expect(sidebar).toContain('href="/espace"');
    expect(sidebar).toContain('providerWorkspace');
    expect(sidebar).toContain('signOut');
  });

  it("omits the provider shortcut for an administrator without memberships", () => {
    const context = { hasAdminAccess: true, providerActivityCount: 0 };
    state.queryResults = [{ displayName: "QA Owner" }, context];
    const headerMenu = renderAccountControl();
    expect(headerMenu).toContain('href="/espace/admin">administration</a>');
    expect(headerMenu).not.toContain('href="/espace"');

    state.queryResults = [context];
    expect(renderAdminSidebar()).not.toContain('href="/espace"');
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
