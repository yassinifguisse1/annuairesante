"use client";

import { useQuery } from "convex/react";
import {
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Compass,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Stethoscope,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  isAccountNavItemActive,
  professionalSidebarDetailSections,
  providerActivityEntryHref,
  providerEditorHref,
  providerWorkspaceInboxPaths,
  providerWorkspaceSectionHref,
  resolveProviderEditorSection,
  resolveProviderWorkspaceSection,
  type AccountNavActivityItem,
  type AccountNavModel,
  type getProviderWorkspaceRoute,
} from "@/domain/account-navigation";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { Link } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { leadMonthKey } from "@/lib/lead-calendar";
import { attachNavigationDisclosure, isSameWindowLinkClick } from "@/lib/navigation-disclosure";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const itemBase =
  "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aead7]";
const itemIdle = "text-[#d6e8e6] hover:bg-[#1c4245] hover:text-white";
const itemActive = "bg-[#23504e] text-white";

const SWITCHER_STATUS_CLASS: Record<ProviderProfileStatus, string> = {
  draft: "border-[#e7c48a]/40 bg-[#4b3b1f] text-[#fae0b3]",
  pending_review: "border-[#9bc4f0]/40 bg-[#1d3b5c] text-[#cde3ff]",
  published: "border-[#7fdac2]/40 bg-[#144f47] text-[#a9f3df]",
  suspended: "border-[#f0a8a8]/40 bg-[#522426] text-[#ffd4d4]",
  archived: "border-white/20 bg-white/10 text-[#b7cfcd]",
};

const KNOWN_ROLES = new Set([
  "owner",
  "manager",
  "secretary",
  "editor",
  "sales",
  "staff",
]);

function SidebarLink({
  href,
  label,
  active,
  badge,
  children,
}: {
  href: ComponentProps<typeof Link>["href"];
  label: string;
  active: boolean;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(itemBase, active ? itemActive : itemIdle)}
      href={href}
    >
      {children}
      <span className="min-w-0 wrap-anywhere" dir="auto">{label}</span>
      {badge}
    </Link>
  );
}

function SidebarGroup({ label, icon: Icon, active, children }: {
  label: string;
  icon: LucideIcon;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group/account-section" open={active}>
      <summary className={cn(itemBase, active ? "bg-white/10 text-white" : itemIdle, "cursor-pointer list-none touch-manipulation group-open/account-section:bg-white/5 [&::-webkit-details-marker]:hidden")}>
        <Icon aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
        <span className="min-w-0 wrap-anywhere">{label}</span>
        <ChevronDown aria-hidden="true" className="ms-auto shrink-0 group-open/account-section:rotate-180" size={16} />
      </summary>
      <ul className="ms-4 mt-1 grid gap-0.5 border-s border-white/15 ps-2">{children}</ul>
    </details>
  );
}

function SidebarLeadBadge({ activity }: { activity: AccountNavActivityItem }) {
  const t = useTranslations("provider.listingOverview");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const [monthStart] = useState(() => leadMonthKey(Date.now()));
  const canQuery =
    shouldSubscribeToPrivateQuery({
      isAuthenticated,
      isAuthLoading: isLoading,
      isSigningOut,
    }) &&
    activity.canViewLeads &&
    Boolean(activity.entityId);
  const provider =
    canQuery && activity.entityId
      ? activity.type === "professional"
        ? { kind: "professional" as const, id: activity.entityId as Id<"professionals"> }
        : { kind: "company" as const, id: activity.entityId as Id<"companies"> }
      : null;
  const overview = useQuery(
    api.leads.queries.getLeadOverview,
    provider ? { provider, monthStart } : "skip",
  );
  const newLeads = overview?.newLeads;
  if (!newLeads || newLeads.count <= 0) return null;

  const formatted = t(newLeads.capped ? "leadCountCapped" : "leadCount", {
    count: newLeads.count,
  });

  return (
    <span
      className="ms-auto inline-flex min-h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#8aead7] px-1.5 text-[0.7rem] font-bold text-[#123236] tabular-nums"
      data-testid="sidebar-new-leads-badge"
    >
      <bdi>{formatted}</bdi>
      <span className="sr-only"> {t("newLeads", { count: newLeads.count })}</span>
    </span>
  );
}

function ActivityStatusPill({ status }: { status: ProviderProfileStatus }) {
  const t = useTranslations("provider");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[0.62rem] font-semibold tracking-[0.04em] uppercase",
        SWITCHER_STATUS_CLASS[status],
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
}

function ActivitySwitcher({ activities, selected, addHref, isAdding, isAccountPage }: {
  activities: readonly AccountNavActivityItem[];
  selected: AccountNavActivityItem | undefined;
  addHref: string;
  isAdding: boolean;
  isAccountPage: boolean;
}) {
  const t = useTranslations("provider");
  const nav = useTranslations("navigation");
  const Icon = selected?.type === "professional" ? Stethoscope : selected?.type === "company" ? Building2 : BriefcaseBusiness;
  const triggerClass = cn(itemBase, "min-h-13 border border-[#ffffff25] bg-[#1a3e41] text-white hover:bg-[#23504e]");

  if (activities.length === 0) {
    return (
      <Link aria-current={isAdding ? "page" : undefined} className={triggerClass} href={addHref}>
        <Plus aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={18} />
        {nav("addActivity")}
      </Link>
    );
  }

  return (
    <details className="group/switcher min-w-0" ref={attachNavigationDisclosure}>
      <summary className={cn(triggerClass, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
        <Icon aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={18} />
        <span className="min-w-0 flex-1 leading-snug">
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-[#c0dedb]">
            <span>{t("myActivities")}</span>
            {selected?.profileStatus ? <ActivityStatusPill status={selected.profileStatus} /> : null}
          </span>
          <bdi className="mt-0.5 block wrap-anywhere">{selected?.label ?? t("selectActivity")}</bdi>
        </span>
        <ChevronDown aria-hidden="true" className="ms-auto shrink-0 text-[#a0eadb] group-open/switcher:rotate-180" size={16} />
      </summary>
      <div className="mt-2 grid gap-1 rounded-xl border border-white/15 bg-[#173a3d] p-1.5">
        <ul className="grid max-h-60 gap-0.5 overflow-y-auto p-1">
          {activities.map((activity) => {
            const active = selected?.href === activity.href;
            const archived = activity.profileStatus === "archived";
            const roleText = KNOWN_ROLES.has(activity.role)
              ? t(
                  `role.${activity.role as "owner" | "manager" | "secretary" | "editor" | "sales" | "staff"}`,
                )
              : null;
            return (
              <li key={activity.key}>
                <Link
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    itemBase,
                    active ? itemActive : itemIdle,
                    archived && !active && "opacity-65 text-[#b5cfcd]",
                    archived && active && "opacity-85",
                  )}
                  href={isAccountPage && activity.canManageListing ? providerEditorHref(activity.type, activity.slug) : providerActivityEntryHref(activity)}
                >
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <bdi className="wrap-anywhere">{activity.label}</bdi>
                      {activity.profileStatus ? <ActivityStatusPill status={activity.profileStatus} /> : null}
                    </span>
                    <span className="mt-0.5 block text-xs font-normal text-[#c0dedb]">
                      {t(activity.type === "professional" ? "typeProfessional" : "typeCompany")}
                      {roleText ? ` · ${roleText}` : ""}
                    </span>
                  </span>
                  {active ? <Check aria-hidden="true" className="ms-auto shrink-0 text-[#a0eadb]" size={16} /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-white/15 pt-1">
          <SidebarLink active={isAdding} href={addHref} label={nav("addActivity")}>
            <Plus aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={16} />
          </SidebarLink>
        </div>
      </div>
    </details>
  );
}

function ActivityNavigation({ activity, currentPath, isAccountEditor, section }: {
  activity: AccountNavActivityItem;
  currentPath: string;
  isAccountEditor: boolean;
  section: string | null;
}) {
  const t = useTranslations("provider");
  const activeSection = currentPath === activity.href
    ? resolveProviderWorkspaceSection(activity.type, section)
    : isAccountEditor
      ? (resolveProviderEditorSection(activity.type, section) ?? "profile")
      : null;
  const inboxHref = providerWorkspaceInboxPaths[activity.type](activity.slug);
  const teamHref = activity.type === "company"
    ? pathnames.workspaceCompanyMembers(activity.slug)
    : pathnames.workspaceProfessionalMembers(activity.slug);
  const visibleDetailSections = professionalSidebarDetailSections.filter((detailSection) =>
    detailSection === "affiliations" ? activity.canManageAffiliations : activity.canEditListing,
  );
  const isProfessionalDetailActive =
    activity.type === "professional" &&
    activeSection !== null &&
    visibleDetailSections.some((item) => item === activeSection);

  return (
    <div className="grid gap-0.5">
      {activity.canManageListing && (
        <>
          <SidebarLink active={activeSection === "overview"} href={activity.href} label={t("nav.overview")}>
            <LayoutDashboard aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
          </SidebarLink>
          {activity.type === "professional" ? (
            <>
              {activity.canEditListing && (
                <>
                  <SidebarLink
                    active={activeSection === "profile"}
                    href={providerWorkspaceSectionHref(activity.href, "profile")}
                    label={t("nav.profile")}
                  >
                    <UserRound aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
                  </SidebarLink>
                  <SidebarLink
                    active={activeSection === "practical"}
                    href={providerWorkspaceSectionHref(activity.href, "practical")}
                    label={t("nav.practical")}
                  >
                    <Clock3 aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
                  </SidebarLink>
                </>
              )}
              {visibleDetailSections.length > 0 && (
                <SidebarGroup
                  active={isProfessionalDetailActive}
                  icon={ListChecks}
                  label={t("nav.listingDetails")}
                >
                  {visibleDetailSections.map((detailSection) => (
                    <li key={detailSection}>
                      <SidebarLink
                        active={activeSection === detailSection}
                        href={providerWorkspaceSectionHref(activity.href, detailSection)}
                        label={t(`nav.${detailSection}`)}
                      />
                    </li>
                  ))}
                </SidebarGroup>
              )}
            </>
          ) : null}
          <SidebarLink active={activeSection === "verification"} href={providerWorkspaceSectionHref(activity.href, "verification")} label={t("nav.verification")}>
            <ShieldCheck aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
          </SidebarLink>
        </>
      )}
      {activity.canViewLeads ? (
        <SidebarLink
          active={isAccountNavItemActive(currentPath, { href: inboxHref })}
          badge={<SidebarLeadBadge activity={activity} />}
          href={inboxHref}
          label={t("nav.leads")}
        >
          <Inbox aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
        </SidebarLink>
      ) : null}
      {activity.canViewTeam && (
        <SidebarLink active={isAccountNavItemActive(currentPath, { href: teamHref })} href={teamHref} label={t("companyTeam.title")}>
          <UsersRound aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
        </SidebarLink>
      )}
    </div>
  );
}

export function AccountSidebar({
  activityRoute,
  model,
  currentPath,
  displayName,
  selectedActivity,
}: {
  activityRoute: ReturnType<typeof getProviderWorkspaceRoute>;
  model: AccountNavModel;
  currentPath: string;
  displayName: string;
  selectedActivity: AccountNavActivityItem | undefined;
}) {
  const t = useTranslations();
  const provider = useTranslations("provider");
  const nav = useTranslations("navigation");
  const account = useTranslations("account");
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const searchParams = useSearchParams();
  const section = searchParams.get("section");
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const profileActive = isAccountNavItemActive(currentPath, { href: pathnames.workspaceAccount });
  const personalProfileActive = profileActive && !activityRoute;
  const profileLinkHighlighted =
    personalProfileActive || (profileActive && activityRoute?.type === "company");
  const isAddingActivity = isAccountNavItemActive(currentPath, { href: model.addActivityHref });
  const attachMobileMenu = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const menu = node;

    function closeMobileMenu() {
      const toggle = mobileToggle.current;
      if (!toggle?.getClientRects().length) return false;
      setMobileOpen(false);
      toggle.focus();
      return true;
    }

    function handleClick(event: MouseEvent) {
      if (isSameWindowLinkClick(event, menu)) closeMobileMenu();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented && closeMobileMenu()) {
        event.preventDefault();
      }
    }

    menu.addEventListener("click", handleClick);
    menu.addEventListener("keydown", handleKeyDown);
    return () => {
      menu.removeEventListener("click", handleClick);
      menu.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const discoverGroup = (
    <SidebarGroup
      active={model.discover.some((item) => isAccountNavItemActive(currentPath, item))}
      icon={Compass}
      label={provider("navDiscover")}
    >
      {model.discover.map((item) => (
        <li key={item.key}>
          <SidebarLink
            active={isAccountNavItemActive(currentPath, item)}
            href={item.href}
            label={t(item.labelKey as never)}
          />
        </li>
      ))}
    </SidebarGroup>
  );

  return (
    <div className="flex min-h-full flex-col gap-3">
      <ActivitySwitcher
        activities={model.activities}
        addHref={model.addActivityHref}
        isAccountPage={profileActive}
        isAdding={isAddingActivity}
        selected={selectedActivity}
      />
      <button
        aria-controls={menuId}
        aria-expanded={mobileOpen}
        className={cn(itemBase, itemIdle, "w-full text-start min-[960px]:hidden")}
        onClick={() => setMobileOpen((open) => !open)}
        ref={mobileToggle}
        type="button"
      >
        <Menu aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={18} />
        {provider("dashboardNav")}
        <ChevronDown aria-hidden="true" className={cn("ms-auto shrink-0", mobileOpen && "rotate-180")} size={16} />
      </button>
      <nav
        aria-label={provider("dashboardNav")}
        className={cn("flex flex-1 flex-col gap-5", !mobileOpen && "hidden min-[960px]:flex")}
        id={menuId}
        ref={mobileOpen ? attachMobileMenu : null}
      >
        <div className="grid gap-3">
          {selectedActivity ? (
            <ActivityNavigation
              activity={selectedActivity}
              currentPath={currentPath}
              isAccountEditor={profileActive && activityRoute?.href === selectedActivity.href}
              key={selectedActivity.href}
              section={section}
            />
          ) : (
            discoverGroup
          )}
        </div>

        <div className="mt-auto grid gap-2 border-t border-white/15 pt-4">
          {selectedActivity ? discoverGroup : null}
          {model.personal.map((item) => (
            <SidebarLink
              active={isAccountNavItemActive(currentPath, item)}
              href={item.href}
              key={item.key}
              label={t(item.labelKey as never)}
            />
          ))}
          <Link
            aria-current={personalProfileActive ? "page" : undefined}
            className={cn(itemBase, profileLinkHighlighted ? itemActive : itemIdle, "min-w-0")}
            href={pathnames.workspaceAccount}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#21504f] text-[#a0eadb]">
              <UserRound aria-hidden="true" size={16} />
            </span>
            <span className="min-w-0 leading-snug">
              <bdi className="block wrap-anywhere">{displayName}</bdi>
              <span className="block text-xs font-medium text-[#c0dedb]">{account("title")}</span>
            </span>
            <ChevronRight aria-hidden="true" className="ms-auto shrink-0 text-[#a0eadb] rtl:rotate-180" size={16} />
          </Link>
          <button
            aria-busy={isSigningOut || undefined}
            className={cn(
              itemBase,
              "w-full text-start",
              itemIdle,
              "disabled:cursor-not-allowed disabled:opacity-60",
            )}
            disabled={isSigningOut}
            onClick={() => void signOut()}
            type="button"
          >
            {isSigningOut ? (
              <LoaderCircle
                aria-hidden="true"
                className="shrink-0 animate-spin motion-reduce:animate-none"
                size={15}
                strokeWidth={2}
              />
            ) : (
              <LogOut aria-hidden="true" className="shrink-0" size={15} strokeWidth={2} />
            )}
            <span className="min-w-0 truncate">{nav("signOut")}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
