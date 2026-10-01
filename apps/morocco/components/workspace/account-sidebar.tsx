"use client";

import {
  BadgeCheck,
  Building2,
  Columns3,
  ExternalLink,
  FileCheck2,
  Gauge,
  LayoutDashboard,
  KeyRound,
  MapPinned,
  LoaderCircle,
  LogOut,
  Settings2,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  Tags,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import type {
  AccountDashboardActivity,
  AccountDashboardUser,
} from "@/components/workspace/account-dashboard";
import {
  isAccountNavItemActive,
  type AccountNavModel,
} from "@/domain/account-navigation";
import {
  buildAdminNavigation,
  isAdminNavItemActive,
  type AdminNavItemKey,
} from "@/domain/admin-navigation";
import {
  companySettingsHref,
  isCompanySettingsSection,
} from "@/domain/company-settings-navigation";
import {
  isProfessionalSettingsSection,
  professionalSettingsHref,
} from "@/domain/professional-settings-navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const itemBase =
  "group relative flex min-h-11 touch-manipulation items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.82rem] font-[620] no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#087f7875]";
const itemIdle = "text-[#4c6468] hover:bg-[#eef3f1] hover:text-[#173d3d]";
const itemActive =
  "bg-[#e8f4f0] text-[#09645f] before:absolute  before:rounded-full before:bg-[#087f78] before:inset-inline-start-0";
const groupLabel =
  "px-2.5 text-[0.61rem] font-[760] tracking-[0.14em] text-[#5f7478] uppercase";



type SidebarLinkProps = {
  href: string;
  label: string;
  active: boolean;
  collapsed?: boolean;
  icon: ReactNode;
  onNavigate?: (() => void) | undefined;
};



function SidebarLink({
  href,
  label,
  active,
  collapsed = false,
  icon,
  onNavigate,
}: SidebarLinkProps) {
  return (
    <Link
      aria-label={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        itemBase,
        active ? itemActive : itemIdle,
        collapsed && "justify-center px-0",
      )}
      href={href}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
    >
      <span
        aria-hidden="true"
        className="shrink-0 text-[#60777b] group-hover:text-current [&>svg]:size-[1rem]"
      >
        {icon}
      </span>
      <span className={cn("min-w-0 truncate", collapsed && "sr-only")}>
        {label}
      </span>
    </Link>
  );
}

function NavGroup({
  label,
  children,
  collapsed = false,
}: {
  label: string;
  children: ReactNode;
  collapsed?: boolean;
}) {
  return (
    <div className="grid gap-1">
      <p className={cn(groupLabel, collapsed && "sr-only")}>{label}</p>
      <div className="grid gap-0.5">{children}</div>
    </div>
  );
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function sectionHref(activity: AccountDashboardActivity, section: string) {
  const base =
    activity.type === "company"
      ? pathnames.workspaceCompany(activity.slug)
      : pathnames.workspaceProfessional(activity.slug);
  return `${base}?section=${section}`;
}

export function AccountSidebar({
  model,
  currentPath,
  currentUser,
  adminPermissionKeys = [],
  activeActivity,
  isAdmin,
  workspaceName,
  workspaceKind,
  collapsed = false,
  onNavigate,
}: {
  model: AccountNavModel;
  currentPath: string;
  currentUser: AccountDashboardUser;
  adminPermissionKeys?: readonly string[];
  activeActivity?: AccountDashboardActivity | undefined;
  isAdmin: boolean;
  workspaceName: string;
  workspaceKind: string;
  collapsed?: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useTranslations();
  const provider = useTranslations("provider");
  const navigation = useTranslations("navigation");
  const searchParams = useSearchParams();
  const router = useRouter();
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const currentSection = searchParams.get("section") ?? "overview";
  const isCompany = activeActivity?.type === "company";
  const isProfessional = activeActivity?.type === "professional";
  const canManageCompany =
    isCompany && ["owner", "manager"].includes(activeActivity.role);
  const canUseCompanyCrm = isCompany && activeActivity.role !== "staff";
  const activityBase = activeActivity
    ? activeActivity.type === "company"
      ? pathnames.workspaceCompany(activeActivity.slug)
      : pathnames.workspaceProfessional(activeActivity.slug)
    : null;
  const leadsHref = activeActivity
    ? activeActivity.type === "company"
      ? pathnames.workspaceCompanyLeads(activeActivity.slug)
      : pathnames.workspaceProfessionalLeads(activeActivity.slug)
    : null;
  const pipelineHref = isCompany
    ? pathnames.workspaceCompanyLeadsPipeline(activeActivity.slug)
    : null;
  const membersHref = isCompany
    ? pathnames.workspaceCompanyMembers(activeActivity.slug)
    : null;
  const currentCrmView = searchParams.get("view") ?? "inbox";
  const WorkspaceIcon = isAdmin
    ? ShieldCheck
    : isProfessional
      ? Stethoscope
      : isCompany
        ? Building2
        : UserRound;
  const activeWorkspaceHref = activeActivity
    ? activeActivity.type === "company"
      ? pathnames.workspaceCompany(activeActivity.slug)
      : pathnames.workspaceProfessional(activeActivity.slug)
    : isAdmin
      ? pathnames.workspace.admin
      : pathnames.workspaceHome;
  const workspaceOptions = [
    {
      href: pathnames.workspaceHome,
      label: provider("hubTitle"),
      type: provider("navPersonal"),
    },
    ...model.activities.map((activity) => ({
      href: activity.href,
      label: activity.label,
      type: provider(
        activity.type === "company" ? "typeCompany" : "typeProfessional",
      ),
    })),
    ...(model.showAdministration
      ? [
          {
            href: model.administrationHref,
            label: navigation("administration"),
            type: provider("administrationEyebrow"),
          },
        ]
      : []),
  ];
  const adminGroups = isAdmin
    ? buildAdminNavigation(adminPermissionKeys)
    : [];
  const adminIcons: Record<AdminNavItemKey, ReactNode> = {
    overview: <LayoutDashboard />,
    professionals: <Stethoscope />,
    companies: <Building2 />,
    claims: <FileCheck2 />,
    verification: <BadgeCheck />,
    leads: <Gauge />,
    geography: <MapPinned />,
    taxonomies: <Tags />,
    roles: <KeyRound />,
    audit: <ScrollText />,
  };

  return (
    <div className="flex min-h-0 min-w-0 max-w-full flex-1 flex-col">
      <Select
        onValueChange={(nextHref) => {
            if (nextHref === activeWorkspaceHref) return;
            router.push(nextHref);
            onNavigate?.();
          }}
        value={activeWorkspaceHref}
      >
        <SelectTrigger
          aria-label={provider("switchWorkspace")}
          className={cn(
            "group/select relative mb-4 rounded-lg border border-[#142d3214] bg-white transition-[border-color,background-color,box-shadow] duration-150 hover:bg-[#f8faf9] focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7826]",
            collapsed
              ? "min-h-11 justify-center p-0 [&>svg]:absolute [&>svg]:end-0.5 [&>svg]:bottom-0.5 [&>svg]:size-2.5"
              : "min-h-[4.1rem] items-center px-3 py-2.5",
          )}
          title={collapsed ? provider("switchWorkspace") : undefined}
        >
          {collapsed ? (
            <WorkspaceIcon
              aria-hidden="true"
              className="size-[1.05rem] text-[#60777b]"
            />
          ) : (
            <div className="grid min-w-0 flex-1 gap-0.5 text-start">
              <span
                className="truncate text-[0.83rem] font-[720] text-[#1b3034]"
                title={workspaceName}
              >
                {workspaceName}
              </span>
              <span className="truncate text-[0.68rem] font-[610] text-[#60777b]">
                {workspaceKind}
              </span>
            </div>
          )}
        </SelectTrigger>
        <SelectContent className="min-w-[15rem]">
          {workspaceOptions.map((workspace) => (
            <SelectItem key={workspace.href} value={workspace.href}>
              <span className="grid gap-0.5">
                <span>{workspace.label}</span>
                <span className="text-xs font-medium text-[#6b8185]">
                  {workspace.type}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <nav aria-label={provider("dashboardNav")} className="grid gap-4">
        {activeActivity && activityBase ? (
          <>
            {isProfessional || canManageCompany ? (
              <NavGroup collapsed={collapsed} label={provider("navWorkspace")}>
                <SidebarLink
                  active={
                    currentPath === activityBase && currentSection === "overview"
                  }
                  href={activityBase}
                  collapsed={collapsed}
                  icon={<LayoutDashboard />}
                  label={provider("nav.overview")}
                  onNavigate={onNavigate}
                />
              </NavGroup>
            ) : null}

            {(canUseCompanyCrm || isProfessional) && leadsHref ? (
              <NavGroup collapsed={collapsed} label={provider("navCrm")}>
                <SidebarLink active={(currentPath === leadsHref && currentCrmView !== "pipeline") || currentPath.startsWith(`${leadsHref}/`)} collapsed={collapsed} href={leadsHref} icon={<FileCheck2 />} label={provider("nav.leads")} onNavigate={onNavigate} />
                {isCompany && pipelineHref ? (
                  <SidebarLink active={currentPath === leadsHref && currentCrmView === "pipeline"} collapsed={collapsed} href={pipelineHref} icon={<Columns3 />} label={provider("nav.pipeline")} onNavigate={onNavigate} />
                ) : null}
              </NavGroup>
            ) : null}

            {canManageCompany && membersHref ? (
              <NavGroup collapsed={collapsed} label={provider("navTeam")}>
                <SidebarLink active={currentPath === membersHref} collapsed={collapsed} href={membersHref} icon={<UsersRound />} label={provider("nav.members")} onNavigate={onNavigate} />
              </NavGroup>
            ) : null}

            {canManageCompany ? (
              <NavGroup collapsed={collapsed} label={provider("navTrust")}>
                <SidebarLink active={currentPath === activityBase && currentSection === "verification"} collapsed={collapsed} href={sectionHref(activeActivity, "verification")} icon={<BadgeCheck />} label={provider("nav.verification")} onNavigate={onNavigate} />
              </NavGroup>
            ) : null}

            {isProfessional ? (
              <NavGroup collapsed={collapsed} label={provider("navTrust")}>
                <SidebarLink active={currentPath === activityBase && currentSection === "verification"} collapsed={collapsed} href={sectionHref(activeActivity, "verification")} icon={<BadgeCheck />} label={provider("nav.verification")} onNavigate={onNavigate} />
              </NavGroup>
            ) : null}

            {canManageCompany ? (
              <NavGroup collapsed={collapsed} label={provider("navConfiguration")}>
                <SidebarLink
                  active={
                    currentPath === activityBase &&
                    isCompanySettingsSection(currentSection)
                  }
                  collapsed={collapsed}
                  href={companySettingsHref(activeActivity.slug, "profile")}
                  icon={<Settings2 />}
                  label={provider("companySettings")}
                  onNavigate={onNavigate}
                />
              </NavGroup>
            ) : null}

            {isProfessional ? (
              <NavGroup collapsed={collapsed} label={provider("navConfiguration")}>
                <SidebarLink
                  active={
                    currentPath === activityBase &&
                    isProfessionalSettingsSection(currentSection)
                  }
                  collapsed={collapsed}
                  href={professionalSettingsHref(activeActivity.slug, "profile")}
                  icon={<Settings2 />}
                  label={provider("professionalSettings")}
                  onNavigate={onNavigate}
                />
              </NavGroup>
            ) : null}
          </>
        ) : isAdmin ? (
          adminGroups.map((group) => (
            <NavGroup
              collapsed={collapsed}
              key={group.key}
              label={t(`workspace.admin.groups.${group.key}` as never)}
            >
              {group.items.map((item) => (
                <SidebarLink
                  active={isAdminNavItemActive(currentPath, item)}
                  collapsed={collapsed}
                  href={item.href}
                  icon={adminIcons[item.key]}
                  key={item.key}
                  label={t(
                    `workspace.admin.modules.${item.key}.title` as never,
                  )}
                  onNavigate={onNavigate}
                />
              ))}
            </NavGroup>
          ))
        ) : (
          <>
            <NavGroup collapsed={collapsed} label={provider("navPersonal")}>
              {model.personal.map((item, index) => (
                <SidebarLink
                  active={isAccountNavItemActive(currentPath, item)}
                  collapsed={collapsed}
                  href={item.href}
                  icon={index === 0 ? <LayoutDashboard /> : index === 1 ? <FileCheck2 /> : <Settings2 />}
                  key={item.key}
                  label={t(item.labelKey as never)}
                  onNavigate={onNavigate}
                />
              ))}
            </NavGroup>
            {model.activities.length > 0 ? (
              <NavGroup collapsed={collapsed} label={provider("myWorkspaces")}>
                {model.activities.map((activity) => (
                  <SidebarLink
                    active={isAccountNavItemActive(currentPath, activity)}
                    collapsed={collapsed}
                    href={activity.href}
                    icon={activity.type === "company" ? <Building2 /> : <Stethoscope />}
                    key={activity.key}
                    label={activity.label}
                    onNavigate={onNavigate}
                  />
                ))}
              </NavGroup>
            ) : null}
            {model.showAdministration ? (
              <NavGroup collapsed={collapsed} label={provider("administrationEyebrow")}>
                <SidebarLink active={isAccountNavItemActive(currentPath, { href: model.administrationHref })} collapsed={collapsed} href={model.administrationHref} icon={<ShieldCheck />} label={navigation("administration")} onNavigate={onNavigate} />
              </NavGroup>
            ) : null}
          </>
        )}
      </nav>

      <div className="mt-auto grid gap-1 border-t border-[#142d3214] pt-3">
        {activeActivity || isAdmin ? (
          <SidebarLink active={false} collapsed={collapsed} href={pathnames.workspaceHome} icon={<LayoutDashboard />} label={provider("backToHub")} onNavigate={onNavigate} />
        ) : null}
        <SidebarLink active={currentPath === pathnames.workspaceAccount} collapsed={collapsed} href={pathnames.workspaceAccount} icon={<Settings2 />} label={navigation("accountSettings")} onNavigate={onNavigate} />
        <SidebarLink active={false} collapsed={collapsed} href={pathnames.home} icon={<ExternalLink />} label={provider("viewPublicSite")} onNavigate={onNavigate} />

        <div className={cn("mt-2 flex items-center gap-2.5 border-t border-[#142d3214] px-2 pt-3", collapsed && "flex-col px-0")}>
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#dcebe7] text-[0.66rem] font-[780] text-[#09645f]">
            {initials(currentUser.displayName)}
          </span>
          <div className={cn("min-w-0 flex-1", collapsed && "sr-only")}>
            <p className="truncate text-[0.78rem] font-[690] text-[#1b3034]">{currentUser.displayName}</p>
            <p className="truncate text-[0.65rem] text-[#60777b]" dir="auto">{currentUser.email}</p>
          </div>
          <button
            aria-busy={isSigningOut || undefined}
            aria-label={navigation("signOut")}
            className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-lg text-[#60777b] transition-colors hover:bg-[#f4eaea] hover:text-[#8e3030] focus-visible:outline-3 focus-visible:outline-[#087f7875] disabled:opacity-60"
            disabled={isSigningOut}
            onClick={() => void signOut()}
            title={collapsed ? navigation("signOut") : undefined}
            type="button"
          >
            {isSigningOut ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={16} /> : <LogOut aria-hidden="true" size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
