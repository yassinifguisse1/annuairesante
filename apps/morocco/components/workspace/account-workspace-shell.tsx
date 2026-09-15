"use client";

import { useQuery } from "convex/react";
import { LoaderCircle, Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { AccountSidebar } from "@/components/workspace/account-sidebar";
import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { RequireAuth } from "@/components/workspace/require-auth";
import { api } from "@/convex/_generated/api";
import type {
  AccountDashboardActivity,
  AccountDashboardContext,
  AccountDashboardUser,
} from "@/components/workspace/account-dashboard";
import { buildAccountNavigation } from "@/domain/account-navigation";
import { usePathname } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";

type AccountWorkspaceData = {
  currentUser: AccountDashboardUser;
  activities: readonly AccountDashboardActivity[];
  accountContext: AccountDashboardContext;
};

const AccountWorkspaceContext = createContext<AccountWorkspaceData | null>(null);

/**
 * Data for the account dashboard, fetched once by the shell and shared with the
 * page content so it is not re-queried per section.
 */
export function useAccountWorkspace(): AccountWorkspaceData {
  const context = useContext(AccountWorkspaceContext);
  if (context === null) {
    throw new Error(
      "useAccountWorkspace must be used within an AccountWorkspaceShell",
    );
  }
  return context;
}

/**
 * Universal authenticated dashboard shell: a persistent account sidebar on
 * desktop, an accessible drawer on mobile, and a main content region. Wraps
 * `/espace`, `/espace/compte`, and `/espace/revendications` so the account
 * navigation stays visible across them. Navigation only — server-side
 * authorization remains the source of truth for every route it links to.
 */
export function AccountWorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AccountWorkspaceShellInner>{children}</AccountWorkspaceShellInner>
    </RequireAuth>
  );
}

function ShellLoading() {
  const t = useTranslations("provider");
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="flex min-h-[14rem] flex-col items-center justify-center gap-3 text-center"
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="animate-spin text-[#087f78] motion-reduce:animate-none"
        size={28}
        strokeWidth={1.8}
      />
      <p className="text-sm font-[650] text-[#567176]">{t("loading")}</p>
    </div>
  );
}

function AccountWorkspaceShellInner({ children }: { children: ReactNode }) {
  const provider = useTranslations("provider");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const shouldLoadPrivateData = shouldSubscribeToPrivateQuery({
    isAuthenticated,
    isAuthLoading: isLoading,
    isSigningOut,
  });
  const queryArgs = shouldLoadPrivateData ? {} : "skip";
  const currentUser = useQuery(api.users.queries.getCurrentUser, queryArgs);
  const activities = useQuery(
    api.workspace.queries.getMyProviderActivities,
    queryArgs,
  );
  const accountContext = useQuery(
    api.workspace.queries.getMyAccountContext,
    queryArgs,
  );
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  if (
    currentUser === undefined ||
    currentUser === null ||
    activities === undefined ||
    accountContext === undefined
  ) {
    return <ShellLoading />;
  }

  const model = buildAccountNavigation({
    activities,
    hasAdminAccess: accountContext.hasAdminAccess,
  });
  const data: AccountWorkspaceData = { currentUser, activities, accountContext };
  const closeMenu = () => setMenuOpen(false);

  return (
    <AccountWorkspaceContext.Provider value={data}>
      <div className="mx-auto grid w-full max-w-[1200px] gap-6 px-4 py-6 min-[1024px]:grid-cols-[16rem_minmax(0,1fr)] min-[1024px]:px-6">
        <aside className="hidden min-[1024px]:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-[1.35rem] border border-[#142d3214] bg-white p-4">
            <AccountSidebar
              currentPath={pathname}
              displayName={currentUser.displayName}
              model={model}
            />
          </div>
        </aside>

        <div className="flex items-center justify-between gap-3 min-[1024px]:hidden">
          <p className="text-[0.72rem] font-[740] tracking-[0.12em] text-[#087f78] uppercase">
            {provider("hubTitle")}
          </p>
          <button
            aria-controls="account-drawer"
            aria-expanded={menuOpen}
            aria-label={provider("openDashboardMenu")}
            className="grid size-11 place-items-center rounded-full border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            onClick={() => setMenuOpen(true)}
            type="button"
          >
            <Menu aria-hidden="true" size={20} />
          </button>
        </div>

        <main className="min-w-0">{children}</main>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-[120] min-[1024px]:hidden">
          <button
            aria-label={provider("closeDashboardMenu")}
            className="absolute inset-0 bg-[#142d32]/40"
            onClick={closeMenu}
            tabIndex={-1}
            type="button"
          />
          <div
            aria-label={provider("dashboardNav")}
            aria-modal="true"
            className="absolute inset-inline-start-0 top-0 flex h-full w-[min(20rem,calc(100vw-3rem))] flex-col overflow-y-auto bg-[#fcfcfa] p-4 shadow-[0_18px_45px_rgba(35,65,67,0.22)]"
            id="account-drawer"
            role="dialog"
          >
            <div className="mb-2 flex justify-end">
              <button
                aria-label={provider("closeDashboardMenu")}
                autoFocus
                className="grid size-10 place-items-center rounded-full border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                onClick={closeMenu}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            <AccountSidebar
              currentPath={pathname}
              displayName={currentUser.displayName}
              model={model}
              onNavigate={closeMenu}
            />
          </div>
        </div>
      ) : null}
    </AccountWorkspaceContext.Provider>
  );
}
