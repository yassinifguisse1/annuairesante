"use client";

import { LoaderCircle, LogOut, Plus, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import {
  isAccountNavItemActive,
  type AccountNavModel,
} from "@/domain/account-navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const itemBase =
  "flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-[650] no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]";
const itemIdle = "text-[#29464b] hover:bg-[#eefaf7] hover:text-[#09645f]";
const itemActive = "bg-[#eefaf7] text-[#09645f]";
const groupLabel =
  "px-3 text-[0.68rem] font-[740] tracking-[0.12em] text-[#87a0a3] uppercase";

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
  children?: React.ReactNode;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(itemBase, active ? itemActive : itemIdle)}
      href={href}
      onClick={onNavigate}
    >
      {children}
      <span className="min-w-0 truncate">{label}</span>
    </Link>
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

  return (
    <div className="flex h-full flex-col gap-6">
      <nav aria-label={provider("dashboardNav")} className="grid gap-5">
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

        <div className="grid gap-1">
          <p className={groupLabel}>{provider("navDiscover")}</p>
          {model.discover.map((item) => (
            <SidebarLink
              active={isAccountNavItemActive(currentPath, item)}
              href={item.href}
              key={item.key}
              label={t(item.labelKey as never)}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        <div className="grid gap-1">
          <p className={groupLabel}>{provider("myActivities")}</p>
          {model.activities.map((activity) => (
            <SidebarLink
              active={isAccountNavItemActive(currentPath, activity)}
              href={activity.href}
              key={activity.key}
              label={activity.label}
              onNavigate={onNavigate}
            >
              <span
                aria-hidden="true"
                className="inline-block size-1.5 shrink-0 rounded-full bg-[#087f78]"
              />
            </SidebarLink>
          ))}
          <SidebarLink
            active={isAccountNavItemActive(currentPath, {
              href: model.addActivityHref,
            })}
            href={model.addActivityHref}
            label={nav("addActivity")}
            onNavigate={onNavigate}
          >
            <Plus aria-hidden="true" className="shrink-0" size={15} strokeWidth={2.2} />
          </SidebarLink>
        </div>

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

      <div className="mt-auto grid gap-2 border-t border-[#142d3214] pt-4">
        <p className="truncate px-3 text-sm font-semibold text-[#171d1f]" title={displayName}>
          {displayName}
        </p>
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
