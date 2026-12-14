"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { PanelLeftOpen } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { AccountSidebar } from "@/components/workspace/account-sidebar";
import { PendingItemsNotice } from "@/components/workspace/pending-items-notice";
import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { AccountShellLoading } from "@/components/loading/account-route-loading";
import { RequireAuth } from "@/components/workspace/require-auth";
import { workspaceSidebarSurfaceClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import {
  buildAccountNavigation,
  getAccountEditorActivity,
  getProviderWorkspaceRoute,
  resolveAdministrativeAccountRoute,
  type AccountNavActivityItem,
} from "@/domain/account-navigation";
import { redirect, usePathname } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

type AccountWorkspaceData = {
  currentUser: NonNullable<FunctionReturnType<typeof api.users.queries.getCurrentUser>>;
  landingHref: string;
  activities: readonly AccountNavActivityItem[];
  selectedActivity: AccountNavActivityItem | undefined;
  editorActivity: Pick<AccountNavActivityItem, "type" | "slug"> | undefined;
  editorSection: string | null;
};

const AccountWorkspaceContext = createContext<AccountWorkspaceData | null>(null);

const SIDEBAR_STORAGE_KEY = "annuaire:workspace-sidebar-collapsed";
const DESKTOP_SIDEBAR_MEDIA = "(min-width: 960px)";
const sidebarListeners = new Set<() => void>();
let cachedSidebarCollapsed: boolean | null = null;

function readStoredSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  if (cachedSidebarCollapsed !== null) return cachedSidebarCollapsed;
  try {
    cachedSidebarCollapsed = window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    cachedSidebarCollapsed = false;
  }
  return cachedSidebarCollapsed;
}

function writeStoredSidebarCollapsed(collapsed: boolean) {
  cachedSidebarCollapsed = collapsed;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // Ignore storage failures in restricted browser modes.
  }
  for (const listener of sidebarListeners) listener();
}

function subscribeSidebarCollapsed(listener: () => void) {
  sidebarListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      sidebarListeners.delete(listener);
    };
  }
  function handleStorage(event: StorageEvent) {
    if (event.key !== SIDEBAR_STORAGE_KEY) return;
    cachedSidebarCollapsed = event.newValue === "1";
    listener();
  }
  window.addEventListener("storage", handleStorage);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function subscribeDesktopViewport(listener: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => undefined;
  }
  const media = window.matchMedia(DESKTOP_SIDEBAR_MEDIA);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function getDesktopViewportSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_SIDEBAR_MEDIA).matches;
}

/**
 * Account workspace data, fetched once by the shell and shared with the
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
 * Persistent layout for account pages and Provider Member tools.
 * Administrative accounts are sent to the Administrative Workspace.
 * Each private data operation still enforces its own permissions.
 */
export function AccountWorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth loading={<AccountShellLoading />}>
      <Suspense fallback={<AccountShellLoading />}>
        <AccountWorkspaceShellInner>{children}</AccountWorkspaceShellInner>
      </Suspense>
    </RequireAuth>
  );
}

function AccountWorkspaceShellInner({ children }: { children: ReactNode }) {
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
  const locale = useLocale();
  const provider = useTranslations("provider");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [lastActivityHref, setLastActivityHref] = useState<string>();
  const [animateSidebar, setAnimateSidebar] = useState(false);
  const sidebarId = useId();
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    readStoredSidebarCollapsed,
    () => false,
  );
  const isDesktop = useSyncExternalStore(
    subscribeDesktopViewport,
    getDesktopViewportSnapshot,
    () => true,
  );
  const isDesktopCollapsed = isDesktop && sidebarCollapsed;

  const setCollapsedWithFocus = useCallback(
    (nextCollapsed: boolean, moveFocus: boolean) => {
      setAnimateSidebar(true);
      writeStoredSidebarCollapsed(nextCollapsed);
      if (!moveFocus) return;
      requestAnimationFrame(() => {
        if (nextCollapsed) {
          openButtonRef.current?.focus();
        } else {
          closeButtonRef.current?.focus();
        }
      });
    },
    [],
  );

  const closeSidebar = useCallback(() => {
    setCollapsedWithFocus(true, true);
  }, [setCollapsedWithFocus]);

  const openSidebar = useCallback(() => {
    setCollapsedWithFocus(false, true);
  }, [setCollapsedWithFocus]);

  useEffect(() => {
    if (!isDesktop) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "b" ||
        event.defaultPrevented
      ) {
        return;
      }
      if (event.target instanceof HTMLElement && event.target.isContentEditable) {
        return;
      }
      event.preventDefault();
      const nextCollapsed = !readStoredSidebarCollapsed();
      const focusWasInsideSidebar =
        document.activeElement instanceof Node &&
        Boolean(asideRef.current?.contains(document.activeElement));
      setCollapsedWithFocus(nextCollapsed, nextCollapsed ? focusWasInsideSidebar : false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDesktop, setCollapsedWithFocus]);

  if (
    currentUser === undefined ||
    currentUser === null ||
    activities === undefined ||
    accountContext === undefined
  ) {
    return <AccountShellLoading />;
  }

  // Administrative accounts use only the Administrative Workspace.
  if (accountContext.hasAdminAccess) {
    return redirect({ href: resolveAdministrativeAccountRoute(pathname), locale });
  }

  const model = buildAccountNavigation({ activities });
  const requestedEditorActivity = pathname === pathnames.workspaceAccount ? getAccountEditorActivity(searchParams) : undefined;
  const activityRoute = requestedEditorActivity ?? getProviderWorkspaceRoute(pathname);
  const linkedActivity = model.activities.find((activity) => activity.href === activityRoute?.href);
  if (linkedActivity && linkedActivity.href !== lastActivityHref) {
    setLastActivityHref(linkedActivity.href);
  }
  const selectedActivity = activityRoute ? linkedActivity : model.activities.find((activity) => activity.href === lastActivityHref)
    ?? (model.activities.length === 1 ? model.activities[0] : undefined);
  const data: AccountWorkspaceData = {
    currentUser,
    landingHref: model.landingHref,
    activities: model.activities,
    selectedActivity,
    editorActivity: requestedEditorActivity,
    editorSection: searchParams?.get("section") ?? null,
  };
  const fullWidth = pathname === pathnames.workspaceClaims || (
    activityRoute !== undefined && (
      pathname === activityRoute.href ||
      pathname === `${activityRoute.href}/members` ||
      pathname === `${activityRoute.href}/leads` ||
      pathname.startsWith(`${activityRoute.href}/leads/`)
    )
  );

  return (
    <AccountWorkspaceContext.Provider value={data}>
      <div
        className={cn(
          "grid w-full items-start gap-5 [--workspace-sidebar-width:14.5rem] min-[1200px]:[--workspace-sidebar-width:16rem]",
          animateSidebar &&
            "min-[960px]:transition-[grid-template-columns,gap] min-[960px]:duration-[240ms] min-[960px]:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          sidebarCollapsed
            ? "min-[960px]:grid-cols-[3rem_minmax(0,1fr)] min-[960px]:gap-4"
            : "min-[960px]:grid-cols-[var(--workspace-sidebar-width)_minmax(0,1fr)] min-[1200px]:gap-7",
        )}
        data-sidebar-state={sidebarCollapsed ? "collapsed" : "expanded"}
        data-workspace-sidebar
      >
        <div className="min-w-0 min-[960px]:-mt-[calc(var(--workspace-padding-top)-0.75rem)] min-[960px]:-mb-[calc(var(--workspace-padding-bottom)-0.75rem)] min-[960px]:self-stretch">
          <div className="relative min-[960px]:sticky min-[960px]:top-[calc(5.4rem_+_1px)] min-[960px]:z-20 min-[960px]:h-[calc(100dvh-6.15rem-1px)]">
            <button
              aria-controls={sidebarId}
              aria-expanded={!sidebarCollapsed}
              aria-label={provider("openSidebar")}
              className={cn(
                "hidden size-11 cursor-pointer place-items-center rounded-xl bg-[#123236] text-[#a0eadb] shadow-[0_8px_24px_rgba(18,50,54,0.22),0_1px_3px_rgba(18,50,54,0.16),inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_0_1px_rgba(255,255,255,0.1)] outline-none touch-manipulation hover:bg-[#1a4347] hover:text-white hover:shadow-[0_10px_28px_rgba(18,50,54,0.28),inset_0_1px_0_rgba(255,255,255,0.2),inset_0_0_0_1px_rgba(138,234,215,0.35)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] motion-reduce:transform-none motion-reduce:transition-none min-[960px]:absolute min-[960px]:top-0 min-[960px]:start-0 min-[960px]:z-20 min-[960px]:grid",
                animateSidebar
                  ? "transition-[opacity,scale,visibility,background-color,color,box-shadow] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)]"
                  : "transition-[background-color,color,box-shadow,scale] duration-150 ease-out",
                sidebarCollapsed
                  ? "min-[960px]:pointer-events-auto min-[960px]:visible min-[960px]:scale-100 min-[960px]:opacity-100"
                  : "min-[960px]:pointer-events-none min-[960px]:invisible min-[960px]:scale-[0.92] min-[960px]:opacity-0",
              )}
              data-testid="workspace-sidebar-open"
              inert={!isDesktopCollapsed || undefined}
              onClick={openSidebar}
              ref={openButtonRef}
              title={provider("openSidebar")}
              type="button"
            >
              <PanelLeftOpen aria-hidden="true" className="rtl:-scale-x-100" size={18} strokeWidth={1.85} />
            </button>

            <aside
              aria-hidden={isDesktopCollapsed || undefined}
              className={cn(
                "rounded-2xl p-2 shadow-[0_12px_36px_rgba(18,50,54,0.12)] min-[960px]:absolute min-[960px]:top-0 min-[960px]:start-0 min-[960px]:z-10 min-[960px]:h-full min-[960px]:w-[var(--workspace-sidebar-width)] min-[960px]:overflow-y-auto min-[960px]:overscroll-contain min-[960px]:p-4",
                workspaceSidebarSurfaceClassName,
                animateSidebar &&
                  "min-[960px]:transition-[translate,opacity,visibility] min-[960px]:duration-[240ms] min-[960px]:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                sidebarCollapsed
                  ? "min-[960px]:pointer-events-none min-[960px]:invisible min-[960px]:ltr:-translate-x-[calc(100%+1.5rem)] min-[960px]:rtl:translate-x-[calc(100%+1.5rem)] min-[960px]:opacity-0"
                  : "min-[960px]:pointer-events-auto min-[960px]:visible min-[960px]:translate-x-0 min-[960px]:opacity-100",
              )}
              id={sidebarId}
              inert={isDesktopCollapsed || undefined}
              ref={asideRef}
            >
              <Suspense>
                <AccountSidebar
                  activityRoute={activityRoute}
                  closeSidebarButtonRef={closeButtonRef}
                  currentPath={pathname}
                  displayName={currentUser.displayName}
                  model={model}
                  onCloseSidebar={closeSidebar}
                  selectedActivity={selectedActivity}
                  sidebarCollapsed={isDesktopCollapsed}
                  sidebarId={sidebarId}
                />
              </Suspense>
            </aside>
          </div>
        </div>

        <div className={cn("w-full min-w-0", !fullWidth && "max-w-[80rem]")}>
          <PendingItemsNotice />
          {children}
        </div>
      </div>
    </AccountWorkspaceContext.Provider>
  );
}
