"use client";

import { useQuery } from "convex/react";
import {
  HeartPulse,
  LoaderCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { LanguageSelector } from "@/components/navigation/language-selector";
import type {
  AccountDashboardActivity,
  AccountDashboardContext,
  AccountDashboardUser,
} from "@/components/workspace/account-dashboard";
import { AccountSidebar } from "@/components/workspace/account-sidebar";
import { RequireAuth } from "@/components/workspace/require-auth";
import { api } from "@/convex/_generated/api";
import { buildAccountNavigation } from "@/domain/account-navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const SIDEBAR_PREFERENCE_KEY = "annuaire-sante-workspace-sidebar-collapsed";
const SIDEBAR_PREFERENCE_EVENT = "workspace-sidebar-preference-change";

function subscribeToSidebarPreference(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(SIDEBAR_PREFERENCE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(SIDEBAR_PREFERENCE_EVENT, onStoreChange);
  };
}

function getSidebarPreference() {
  try {
    return window.localStorage.getItem(SIDEBAR_PREFERENCE_KEY) === "true";
  } catch {
    return false;
  }
}

type AccountWorkspaceData = {
  currentUser: AccountDashboardUser;
  activities: readonly AccountDashboardActivity[];
  accountContext: AccountDashboardContext;
};

const AccountWorkspaceContext = createContext<AccountWorkspaceData | null>(null);

export function useAccountWorkspace(): AccountWorkspaceData {
  const context = useContext(AccountWorkspaceContext);
  if (context === null) {
    throw new Error(
      "useAccountWorkspace must be used within an AccountWorkspaceShell",
    );
  }
  return context;
}

export function AccountWorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AccountWorkspaceShellInner>{children}</AccountWorkspaceShellInner>
    </RequireAuth>
  );
}

function WorkspaceBrand({ collapsed = false }: { collapsed?: boolean }) {
  const common = useTranslations("common");
  return (
    <Link
      aria-label={common("brandHome")}
      className="inline-flex min-h-11 items-center gap-2.5 text-[#142d32] no-underline outline-offset-4 focus-visible:outline-3 focus-visible:outline-[#087f7875]"
      href={pathnames.home}
    >
      <span
        aria-hidden="true"
        className="grid size-8 -rotate-3 place-items-center rounded-[0.65rem_0.65rem_0.65rem_0.22rem] border border-[#087f7838] bg-[#eefaf7] text-[#087f78]"
      >
        <HeartPulse className="rotate-3" size={18} strokeWidth={1.9} />
      </span>
      <span className={cn("whitespace-nowrap font-['Figtree_Variable','Avenir_Next',sans-serif] text-[0.98rem] font-[610] tracking-[-0.035em]", collapsed && "sr-only")} translate="no">
        Annuaire <strong className="font-[790] text-[#087f78]">Santé</strong>
      </span>
    </Link>
  );
}

function ShellLoading() {
  const t = useTranslations("provider");
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="grid min-h-dvh place-items-center bg-[#f7f8f6] text-center"
      role="status"
    >
      <div className="grid justify-items-center gap-3">
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin text-[#087f78] motion-reduce:animate-none"
          size={25}
          strokeWidth={1.8}
        />
        <p className="text-sm font-[650] text-[#567176]">{t("loading")}</p>
      </div>
    </div>
  );
}

function getActiveActivity(
  pathname: string,
  activities: readonly AccountDashboardActivity[],
) {
  return activities.find((activity) => {
    const href =
      activity.type === "company"
        ? pathnames.workspaceCompany(activity.slug)
        : pathnames.workspaceProfessional(activity.slug);
    return pathname === href || pathname.startsWith(`${href}/`);
  });
}

function AccountWorkspaceShellInner({ children }: { children: ReactNode }) {
  const provider = useTranslations("provider");
  const navigation = useTranslations("navigation");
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
  const isAdmin =
    pathname === pathnames.workspace.admin ||
    pathname.startsWith(`${pathnames.workspace.admin}/`);
  const adminAuthorization = useQuery(
    api.authorization.queries.getMyAuthorization,
    shouldLoadPrivateData && isAdmin ? {} : "skip",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarFallback, setSidebarFallback] = useState<boolean | null>(null);
  const storedSidebarCollapsed = useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarPreference,
    () => false,
  );
  const sidebarCollapsed = sidebarFallback ?? storedSidebarCollapsed;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef.current;
    document.body.style.overflow = "hidden";
    const drawer = drawerRef.current;
    const focusable = drawer?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        return;
      }
      if (event.key !== "Tab" || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [menuOpen]);

  if (
    currentUser === undefined ||
    currentUser === null ||
    activities === undefined ||
    accountContext === undefined ||
    (isAdmin && adminAuthorization === undefined)
  ) {
    return <ShellLoading />;
  }

  const model = buildAccountNavigation({
    activities,
    hasAdminAccess: accountContext.hasAdminAccess,
  });
  const activeActivity = getActiveActivity(pathname, activities);
  const workspaceName = isAdmin
    ? provider("administrationEyebrow")
    : activeActivity?.displayName ?? provider("hubTitle");
  const workspaceKind = isAdmin
    ? provider("administrationTitle")
    : activeActivity
      ? provider(
          activeActivity.type === "company"
            ? "typeCompany"
            : "typeProfessional",
        )
      : currentUser.displayName;
  const data: AccountWorkspaceData = { currentUser, activities, accountContext };
  const closeMenu = () => setMenuOpen(false);
  const toggleSidebar = () => {
    try {
      window.localStorage.setItem(
        SIDEBAR_PREFERENCE_KEY,
        String(!sidebarCollapsed),
      );
      setSidebarFallback(null);
      window.dispatchEvent(new Event(SIDEBAR_PREFERENCE_EVENT));
    } catch {
      setSidebarFallback(!sidebarCollapsed);
    }
  };

  const renderSidebar = (collapsed: boolean, onNavigate?: () => void) => (
    <AccountSidebar
      activeActivity={activeActivity}
      currentPath={pathname}
      currentUser={currentUser}
      adminPermissionKeys={adminAuthorization?.permissionKeys ?? []}
      isAdmin={isAdmin}
      model={model}
      collapsed={collapsed}
      onNavigate={onNavigate}
      workspaceKind={workspaceKind}
      workspaceName={workspaceName}
    />
  );

  return (
    <AccountWorkspaceContext.Provider value={data}>
      <Link
        className="fixed top-2 z-[150] -translate-y-[150%] rounded-lg bg-[#142d32] px-3 py-2 text-sm font-bold text-white transition-transform focus:translate-y-0 motion-reduce:transition-none inset-inline-start-2"
        href="#contenu-principal"
      >
        {navigation("skipToContent")}
      </Link>
      <div
        aria-hidden={menuOpen || undefined}
        className={cn(
          "min-h-dvh bg-[#f7f8f6] min-[1024px]:grid min-[1024px]:transition-[grid-template-columns] min-[1024px]:duration-150 motion-reduce:transition-none",
          sidebarCollapsed
            ? "min-[1024px]:grid-cols-[4.75rem_minmax(0,1fr)]"
            : "min-[1024px]:grid-cols-[15.5rem_minmax(0,1fr)]",
        )}
        inert={menuOpen ? true : undefined}
      >
        <aside className="hidden border-e border-[#142d3214] bg-[#fbfcfa] min-[1024px]:block" id="workspace-desktop-sidebar">
          <div className="sticky top-0 flex h-dvh min-w-0 flex-col overflow-x-hidden overflow-y-auto px-3.5 py-3">
            <div className={cn("flex gap-2 pb-3", sidebarCollapsed ? "flex-col items-center" : "items-center justify-between px-2")}>
              <WorkspaceBrand collapsed={sidebarCollapsed} />
              <button
                aria-controls="workspace-desktop-sidebar"
                aria-expanded={!sidebarCollapsed}
                aria-label={provider(sidebarCollapsed ? "expandSidebar" : "collapseSidebar")}
                className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-lg text-[#60777b] transition-colors duration-150 hover:bg-[#eef3f1] hover:text-[#173d3d] focus-visible:outline-3 focus-visible:outline-[#087f7875] active:scale-[0.96]"
                onClick={toggleSidebar}
                title={provider(sidebarCollapsed ? "expandSidebar" : "collapseSidebar")}
                type="button"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen aria-hidden="true" size={18} />
                ) : (
                  <PanelLeftClose aria-hidden="true" size={18} />
                )}
              </button>
            </div>
            {renderSidebar(sidebarCollapsed)}
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[#142d3214] bg-white/94 px-3 backdrop-blur-md min-[640px]:px-5 min-[1024px]:h-[3.75rem] min-[1024px]:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                aria-controls="workspace-drawer"
                aria-expanded={menuOpen}
                aria-label={provider("openDashboardMenu")}
                className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875] min-[1024px]:hidden"
                onClick={() => setMenuOpen(true)}
                ref={triggerRef}
                type="button"
              >
                <Menu aria-hidden="true" size={19} />
              </button>
              <div className="min-w-0">
                <p className="truncate text-[0.67rem] font-[740] tracking-[0.1em] text-[#60777b] uppercase">
                  {workspaceKind}
                </p>
                <p className="truncate text-[0.86rem] font-[690] text-[#1b3034]">
                  {workspaceName}
                </p>
              </div>
            </div>
            <Suspense>
              <LanguageSelector compact />
            </Suspense>
          </header>

          <main
            className="min-w-0 px-3 py-5 min-[640px]:px-5 min-[640px]:py-6 min-[1024px]:px-7 min-[1440px]:px-9"
            id="contenu-principal"
          >
            {children}
          </main>
        </div>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-[120] min-[1024px]:hidden">
          <button
            aria-label={provider("closeDashboardMenu")}
            className="absolute inset-0 bg-[#142d32]/38 backdrop-blur-[1px]"
            onClick={closeMenu}
            tabIndex={-1}
            type="button"
          />
          <div
            aria-label={provider("dashboardNav")}
            aria-modal="true"
            className="absolute inset-y-0 flex w-[min(19rem,calc(100vw-2.5rem))] min-w-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain border-e border-[#142d3214] bg-[#fbfcfa] p-3 shadow-[0_18px_50px_rgba(20,45,50,0.18)] motion-safe:animate-[workspace-drawer-in_180ms_ease-out] inset-inline-start-0"
            id="workspace-drawer"
            ref={drawerRef}
            role="dialog"
          >
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <WorkspaceBrand />
              <button
                aria-label={provider("closeDashboardMenu")}
                className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                onClick={closeMenu}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            {renderSidebar(false, closeMenu)}
          </div>
        </div>
      ) : null}
    </AccountWorkspaceContext.Provider>
  );
}
