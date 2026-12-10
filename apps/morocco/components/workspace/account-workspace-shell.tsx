"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  useContext,
  useState,
  type ReactNode,
} from "react";

import { AccountSidebar } from "@/components/workspace/account-sidebar";
import { PendingItemsNotice } from "@/components/workspace/pending-items-notice";
import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { AccountShellLoading } from "@/components/loading/account-route-loading";
import { RequireAuth } from "@/components/workspace/require-auth";
import {
  workspaceFixedSidebarClassName,
  workspaceSidebarLayoutClassName,
  workspaceSidebarSurfaceClassName,
} from "@/components/workspace/workspace-styles";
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
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [lastActivityHref, setLastActivityHref] = useState<string>();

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
      <div className={workspaceSidebarLayoutClassName} data-workspace-sidebar>
        <div className="min-w-0">
          <aside className={`rounded-2xl p-2 shadow-[0_12px_36px_rgba(18,50,54,0.12)] ${workspaceSidebarSurfaceClassName} ${workspaceFixedSidebarClassName}`}>
            <Suspense>
              <AccountSidebar
                activityRoute={activityRoute}
                currentPath={pathname}
                displayName={currentUser.displayName}
                model={model}
                selectedActivity={selectedActivity}
              />
            </Suspense>
          </aside>
        </div>

        <div className={cn("w-full min-w-0", !fullWidth && "max-w-[80rem]")}>
          <PendingItemsNotice />
          {children}
        </div>
      </div>
    </AccountWorkspaceContext.Provider>
  );
}
