"use client";

import { useQuery } from "convex/react";
import {
  Activity,
  BriefcaseBusiness,
  ChevronDown,
  ClipboardCheck,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, type MouseEvent } from "react";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { workspaceFixedSidebarClassName, workspaceSidebarSurfaceClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { AdminNavigationItem } from "@/domain/admin-navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const icons = {
  overview: LayoutDashboard,
  professionals: Stethoscope,
  verification: ShieldCheck,
  claims: ClipboardCheck,
  activity: Activity,
};

const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aead7]";
const profileLinkClass = cn("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-sm font-semibold text-[#d6e8e6] touch-manipulation transition-colors hover:bg-[#1c4245] hover:text-white", focusClass);

export function AdminSidebar({
  displayName,
  accessLevel,
  items,
}: {
  displayName: string;
  accessLevel: "platform_owner" | "admin_worker";
  items: readonly AdminNavigationItem[];
}) {
  const t = useTranslations("workspace.admin");
  const nav = useTranslations("navigation");
  const auth = useTranslations("auth");
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const canLoadAccount = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const accountContext = useQuery(api.workspace.queries.getMyAccountContext, canLoadAccount ? {} : "skip");
  const hasProviderActivities = (accountContext?.providerActivityCount ?? 0) > 0;
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  function closeMobileNavigation(restoreFocus = false) {
    if (!disclosure.current?.open) return;
    disclosure.current.open = false;
    if (restoreFocus) trigger.current?.focus();
  }

  function navigation() {
    return (
      <nav aria-label={t("dashboard.navigation")}>
        <ul className="grid gap-1">
          {items.map(({ key, href }) => {
            const active = pathname === href ||
              (key !== "overview" && pathname.startsWith(`${href}/`));
            const Icon = icons[key];
            return (
              <li key={key}>
                <Link
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold touch-manipulation transition-colors",
                    focusClass,
                    active ? "bg-[#23504e] text-white" : "text-[#d6e8e6] hover:bg-[#1c4245] hover:text-white",
                  )}
                  href={href}
                  onClick={(event) => {
                    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                      closeMobileNavigation(true);
                    }
                  }}
                >
                  <Icon aria-hidden="true" className={cn("shrink-0", active && "text-[#a0eadb]")} size={18} />
                  {t(`sections.${key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  function closeProfileOnNavigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.currentTarget.closest("details")?.removeAttribute("open");
    closeMobileNavigation(true);
  }

  function profileMenu() {
    return (
      <details
        className="group/profile"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !event.currentTarget.open) return;
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }}
      >
        <summary className={cn("flex min-h-11 min-w-0 cursor-pointer list-none items-center gap-2.5 rounded-xl px-2 py-2 touch-manipulation hover:bg-[#1c4245] [&::-webkit-details-marker]:hidden", focusClass)}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#21504f] text-[#a0eadb]">
            <UserRound aria-hidden="true" size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold wrap-anywhere"><bdi>{displayName}</bdi></span>
            <span className="block text-xs leading-5 text-[#bdd9d5]">
              {t(accessLevel === "platform_owner" ? "accessPlatformOwner" : "accessAdminWorker")}
            </span>
          </span>
          <ChevronDown aria-hidden="true" className="shrink-0 group-open/profile:rotate-180" size={16} />
        </summary>
        <div className="mt-1 grid gap-1">
          <Link className={profileLinkClass} href={pathnames.workspaceAccount} onClick={closeProfileOnNavigate}>
            <Settings aria-hidden="true" className="shrink-0" size={17} />
            {nav("accountSettings")}
          </Link>
          {hasProviderActivities && (
            <Link className={profileLinkClass} href={pathnames.workspaceHome} onClick={closeProfileOnNavigate}>
              <BriefcaseBusiness aria-hidden="true" className="shrink-0" size={17} />
              {nav("providerWorkspace")}
            </Link>
          )}
          <button
            aria-busy={isSigningOut || undefined}
            className={cn(profileLinkClass, "disabled:cursor-not-allowed disabled:opacity-60")}
            disabled={isSigningOut}
            onClick={() => void signOut()}
            type="button"
          >
            {isSigningOut ? (
              <LoaderCircle aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" size={17} />
            ) : (
              <LogOut aria-hidden="true" className="shrink-0 rtl:rotate-180" size={17} />
            )}
            {isSigningOut ? auth("signingOut") : nav("signOut")}
          </button>
        </div>
      </details>
    );
  }

  return (
    <aside className={`min-w-0 rounded-2xl p-2 shadow-[0_12px_36px_rgba(18,50,54,0.12)] ${workspaceSidebarSurfaceClassName} ${workspaceFixedSidebarClassName}`}>
      <div className="hidden min-h-full flex-col min-[960px]:flex">
        <div className="mb-5 flex items-center gap-3 border-b border-white/15 px-2 pt-2 pb-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#21504f] text-[#a0eadb]">
            <ShieldCheck aria-hidden="true" size={22} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{t("eyebrow")}</p>
            <p className="mt-0.5 text-xs text-[#bdd9d5]">{t("dashboard.workspace")}</p>
          </div>
        </div>
        <div className="pb-7">{navigation()}</div>
        <div className="mt-auto border-t border-white/15 pt-4">
          {profileMenu()}
        </div>
      </div>

      <details
        className="group min-[960px]:hidden"
        onKeyDown={(event) => {
          if (event.key === "Escape" && disclosure.current?.open) {
            event.preventDefault();
            closeMobileNavigation(true);
          }
        }}
        ref={disclosure}
      >
        <summary className={cn("flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold touch-manipulation hover:bg-[#1c4245] [&::-webkit-details-marker]:hidden", focusClass)} ref={trigger}>
          <Menu aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={19} />
          {t("dashboard.navigation")}
          <ChevronDown aria-hidden="true" className="ms-auto shrink-0 group-open:rotate-180" size={18} />
        </summary>
        <div className="mt-2 grid gap-2 border-t border-white/15 pt-2">
          {navigation()}
          <div className="border-t border-white/15 pt-2">{profileMenu()}</div>
        </div>
      </details>
    </aside>
  );
}
