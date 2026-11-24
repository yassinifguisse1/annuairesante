"use client";

import { BriefcaseBusiness, ChevronDown, Compass, LoaderCircle, LogOut, Plus, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import {
  isAccountNavItemActive,
  type AccountNavModel,
} from "@/domain/account-navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const itemBase =
  "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8aead7]";
const itemIdle = "text-[#d6e8e6] hover:bg-[#1c4245] hover:text-white";
const itemActive = "bg-[#23504e] text-white";
const groupLabel =
  "px-3 text-[0.68rem] font-[740] tracking-[0.12em] text-[#bdd9d5] uppercase";

function SidebarLink({
  href,
  label,
  active,
  onNavigate,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  onNavigate?: (() => void) | undefined;
  children?: ReactNode;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(itemBase, active ? itemActive : itemIdle)}
      href={href}
      onClick={onNavigate}
    >
      {children}
      <span className="min-w-0 wrap-anywhere" dir="auto">{label}</span>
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
      <summary className={cn(itemBase, itemIdle, "cursor-pointer list-none touch-manipulation group-open/account-section:bg-white/5 [&::-webkit-details-marker]:hidden")}>
        <Icon aria-hidden="true" className="shrink-0 text-[#a0eadb]" size={17} />
        <span className="min-w-0 wrap-anywhere">{label}</span>
        <ChevronDown aria-hidden="true" className="ms-auto shrink-0 group-open/account-section:rotate-180" size={16} />
      </summary>
      <ul className="ms-4 mt-1 grid gap-0.5 border-s border-white/15 ps-2">{children}</ul>
    </details>
  );
}

export function AccountSidebar({
  model,
  currentPath,
  displayName,
  onNavigate,
}: {
  model: AccountNavModel;
  currentPath: string;
  displayName: string;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useTranslations();
  const provider = useTranslations("provider");
  const nav = useTranslations("navigation");
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const isAddingActivity = isAccountNavItemActive(currentPath, { href: model.addActivityHref });

  return (
    <div className="flex min-h-full flex-col gap-6">
      <nav aria-label={provider("dashboardNav")} className="grid gap-3">
        <div className="grid gap-1">
          <p className={groupLabel}>{provider("navPersonal")}</p>
          {model.personal.map((item) => (
            <SidebarLink
              active={isAccountNavItemActive(currentPath, item)}
              href={item.href}
              key={item.key}
              label={t(item.labelKey as never)}
              onNavigate={onNavigate}
            />
          ))}
        </div>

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
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </SidebarGroup>

        <SidebarGroup
          active={isAddingActivity || model.activities.some((activity) => isAccountNavItemActive(currentPath, activity))}
          icon={BriefcaseBusiness}
          label={provider("myActivities")}
        >
          {model.activities.map((activity) => (
            <li key={activity.key}>
              <SidebarLink
                active={isAccountNavItemActive(currentPath, activity)}
                href={activity.href}
                label={activity.label}
                onNavigate={onNavigate}
              >
                <span aria-hidden="true" className="inline-block size-1.5 shrink-0 rounded-full bg-[#a0eadb]" />
              </SidebarLink>
            </li>
          ))}
          <li>
            <SidebarLink
              active={isAddingActivity}
              href={model.addActivityHref}
              label={nav("addActivity")}
              onNavigate={onNavigate}
            >
              <Plus aria-hidden="true" className="shrink-0" size={15} strokeWidth={2.2} />
            </SidebarLink>
          </li>
        </SidebarGroup>

        {model.showAdministration ? (
          <div className="grid gap-1">
            <SidebarLink
              active={isAccountNavItemActive(currentPath, {
                href: model.administrationHref,
              })}
              href={model.administrationHref}
              label={nav("administration")}
              onNavigate={onNavigate}
            >
              <ShieldCheck aria-hidden="true" className="shrink-0" size={15} strokeWidth={2} />
            </SidebarLink>
          </div>
        ) : null}
      </nav>

      <div className="mt-auto grid gap-2 border-t border-white/15 pt-4">
        <div className="flex min-w-0 items-center gap-3 px-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#21504f] text-[#a0eadb]">
            <UserRound aria-hidden="true" size={16} />
          </span>
          <p className="min-w-0 text-sm font-semibold wrap-anywhere"><bdi>{displayName}</bdi></p>
        </div>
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
    </div>
  );
}
