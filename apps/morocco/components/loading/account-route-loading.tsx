"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import {
  AccountSettingsSkeleton, ClaimsSkeleton, CompanyMembersSkeleton, OnboardingSkeleton,
  ProviderEditorLoading, ProviderOverviewSkeleton, ProviderVerificationSkeleton,
} from "@/components/loading/account-skeletons";
import { LeadDetailSkeleton, LeadInboxSkeleton } from "@/components/loading/lead-skeletons";
import { Skeleton } from "@/components/loading/skeleton";
import {
  workspaceFixedSidebarClassName, workspaceSidebarLayoutClassName,
} from "@/components/workspace/workspace-styles";
import { getAccountEditorActivity, getProviderWorkspaceRoute, resolveProviderEditorSection } from "@/domain/account-navigation";
import { resolveLeadRouteSelection } from "@/domain/lead-display";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

function accountSkeleton(pathname: string, search?: Pick<URLSearchParams, "get">) {
  if (pathname === pathnames.workspaceClaims) return <ClaimsSkeleton />;
  if (pathname === pathnames.workspaceOnboarding) {
    const kind = search?.get("type");
    return <OnboardingSkeleton form={kind === "professional" || kind === "company"} />;
  }
  const activity = getProviderWorkspaceRoute(pathname);
  if (!activity) {
    const editor = getAccountEditorActivity(search ?? null);
    return editor
      ? <AccountSettingsSkeleton provider={editor.type} section={search?.get("section") ?? null} />
      : <AccountSettingsSkeleton />;
  }
  const company = activity.type === "company";
  const relative = pathname.slice(activity.href.length);
  if (relative.startsWith("/leads/")) return <LeadDetailSkeleton company={company} />;
  if (relative === "/leads") {
    const selection = resolveLeadRouteSelection({
      view: search?.get("view") ?? undefined,
      status: search?.get("status") ?? undefined,
    });
    return <LeadInboxSkeleton company={company} pipeline={selection.view === "pipeline"} singleStage={selection.statusFilter !== "all"} />;
  }
  if (company && relative === "/members") return <CompanyMembersSkeleton />;
  const section = search?.get("section") ?? null;
  if (section === "verification") return <ProviderVerificationSkeleton />;
  if (!company && resolveProviderEditorSection("professional", section)) {
    return <ProviderEditorLoading provider="professional" section={section} />;
  }
  return <ProviderOverviewSkeleton company={company} />;
}

function AccountSkeletonWithSearch({ pathname }: { pathname: string }) {
  const search = useSearchParams();
  return accountSkeleton(pathname, search);
}

export function AccountRouteLoading() {
  const pathname = usePathname();
  return (
    <Suspense fallback={accountSkeleton(pathname)}>
      <AccountSkeletonWithSearch pathname={pathname} />
    </Suspense>
  );
}

export function AccountShellLoading() {
  const pathname = usePathname();
  const provider = getProviderWorkspaceRoute(pathname);
  const fullWidth = provider !== undefined || pathname === pathnames.workspaceClaims;
  return (
    <div className={workspaceSidebarLayoutClassName} data-workspace-sidebar>
      <div aria-hidden="true" className="min-w-0">
        <div className={cn("flex flex-col gap-2 rounded-2xl p-2 min-[960px]:gap-3", workspaceFixedSidebarClassName, "border border-neutral-200 bg-white")}>
          <div className="flex items-center gap-2.5 rounded-xl border border-neutral-200 p-2 min-[960px]:p-3">
            <Skeleton className="size-7 shrink-0 rounded-lg" />
            <div className="grid gap-1.5"><Skeleton className="h-2.5 w-16" /><Skeleton className="h-3 w-24" /></div>
          </div>
          <div className="hidden gap-5 px-3 py-3 min-[960px]:grid">
            {["w-24", "w-28", "w-16", "w-20"].map((width) => (
              <div className="flex items-center gap-2.5" key={width}>
                <Skeleton className="size-4 rounded-sm" />
                <Skeleton className={cn("h-3.5", width)} />
              </div>
            ))}
          </div>
          <div className="flex h-12 items-center gap-3 px-3 min-[960px]:hidden">
            <Skeleton className="size-4 shrink-0" /><Skeleton className="h-3.5 w-36" />
            <Skeleton className="ms-auto size-3.5 shrink-0" />
          </div>
          <div className="mt-auto hidden items-center gap-2.5 border-t border-neutral-200 ps-2 pt-4 min-[960px]:flex">
            <Skeleton className="size-9 shrink-0 rounded-full" /><Skeleton className="h-3 w-20" />
          </div>
        </div>
      </div>
      <div className={cn("w-full min-w-0", !fullWidth && "max-w-[80rem]")}><AccountRouteLoading /></div>
    </div>
  );
}
