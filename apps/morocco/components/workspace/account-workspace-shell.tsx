"use client";

import { useQuery } from "convex/react";
import { ChevronDown, LoaderCircle, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from "react";

import { AccountSidebar } from "@/components/workspace/account-sidebar";
import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { RequireAuth } from "@/components/workspace/require-auth";
import {
  workspaceFixedSidebarClassName,
  workspaceSidebarLayoutClassName,
  workspaceSidebarSurfaceClassName,
} from "@/components/workspace/workspace-styles";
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
 * desktop and a collapsible menu on mobile. Wraps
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
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  function closeMenu() {
    if (!disclosure.current?.open) return;
    disclosure.current.open = false;
    trigger.current?.focus();
  }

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
  return (
    <AccountWorkspaceContext.Provider value={data}>
      <div className={workspaceSidebarLayoutClassName} data-workspace-sidebar>
        <div className="min-w-0">
          <aside className={`rounded-2xl p-2 shadow-[0_12px_36px_rgba(18,50,54,0.12)] ${workspaceSidebarSurfaceClassName} ${workspaceFixedSidebarClassName}`}>
            <div className="hidden h-full min-[960px]:block">
              <AccountSidebar currentPath={pathname} displayName={currentUser.displayName} model={model} />
            </div>
            <details
              className="group min-[960px]:hidden"
              onKeyDown={(event) => {
                if (event.key === "Escape" && disclosure.current?.open) {
                  event.preventDefault();
                  closeMenu();
                }
              }}
              ref={disclosure}
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold touch-manipulation hover:bg-[#1c4245] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aead7] [&::-webkit-details-marker]:hidden" ref={trigger}>
                <Menu aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={19} />
                {provider("dashboardNav")}
                <ChevronDown aria-hidden="true" className="ms-auto shrink-0 group-open:rotate-180" size={18} />
              </summary>
              <div className="mt-2 border-t border-white/15 px-1 pt-3 pb-1">
                <AccountSidebar currentPath={pathname} displayName={currentUser.displayName} model={model} onNavigate={closeMenu} />
              </div>
            </details>
          </aside>
        </div>

        <div className="w-full min-w-0 max-w-[80rem]">{children}</div>
      </div>
    </AccountWorkspaceContext.Provider>
  );
}
