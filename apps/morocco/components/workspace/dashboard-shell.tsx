"use client";

import { LoaderCircle, LogOut, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";

export type DashboardNavItem = {
  kind: "section";
  id: string;
  label: string;
} | {
  kind: "link";
  id: string;
  label: string;
  href: string;
};

export function DashboardShell({
  title,
  eyebrow,
  items,
  activeId,
  onNavigate,
  children,
}: {
  title: string;
  eyebrow: string;
  items: readonly DashboardNavItem[];
  activeId: string;
  onNavigate: (id: string) => void;
  children: ReactNode;
}) {
  const t = useTranslations("provider");
  const auth = useTranslations("auth");
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label={t("dashboardNav")} className="grid gap-1">
      {items.map((item) => (
        item.kind === "link" ? (
          <Link
            className="flex min-h-11 items-center rounded-full px-4 text-start text-sm font-bold text-[#29464b] no-underline transition-colors hover:bg-[#f4f7f6] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            href={item.href}
            key={item.id}
            onClick={() => setOpen(false)}
          >
            {item.label}
          </Link>
        ) : (
          <button
            className={cn(
              "min-h-11 rounded-full px-4 text-start text-sm font-bold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]",
              activeId === item.id
                ? "bg-[#eefaf7] text-[#09645f]"
                : "text-[#29464b] hover:bg-[#f4f7f6]",
            )}
            key={item.id}
            onClick={() => {
              onNavigate(item.id);
              setOpen(false);
            }}
            type="button"
          >
            {item.label}
          </button>
        )
      ))}
    </nav>
  );

  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-6 min-[900px]:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden min-[900px]:block">
        <div className="sticky top-24 rounded-[1.35rem] border border-[#142d3214] bg-white p-4">
          <p className="px-4 text-[0.72rem] font-[740] tracking-[0.12em] text-[#087f78] uppercase">
            {eyebrow}
          </p>
          <p className="mt-2 px-4 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-medium tracking-[-0.03em] text-[#171d1f]">
            {title}
          </p>
          <div className="mt-4">{nav}</div>
          <div className="mt-4 grid gap-2 border-t border-[#142d3214] pt-4">
            <Link
              className={secondaryButtonClassName}
              href={pathnames.workspaceHome}
            >
              {t("backToHub")}
            </Link>
            <button
              aria-busy={isSigningOut || undefined}
              className={secondaryButtonClassName}
              disabled={isSigningOut}
              onClick={() => void signOut()}
              type="button"
            >
              {isSigningOut ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                  size={16}
                />
              ) : (
                <LogOut aria-hidden="true" size={16} />
              )}
              {isSigningOut ? auth("signingOut") : t("signOut")}
            </button>
          </div>
        </div>
      </aside>

      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3 min-[900px]:hidden">
          <div>
            <p className="text-[0.72rem] font-[740] tracking-[0.12em] text-[#087f78] uppercase">
              {eyebrow}
            </p>
            <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-2xl font-medium tracking-[-0.03em] text-[#171d1f]">
              {title}
            </h1>
          </div>
          <button
            aria-expanded={open}
            aria-label={t("openSections")}
            className="grid size-11 place-items-center rounded-full border border-[#142d321c] bg-white"
            onClick={() => setOpen((current) => !current)}
            type="button"
          >
            <Menu aria-hidden="true" size={20} />
          </button>
        </div>
        {open ? (
          <div className="rounded-[1.25rem] border border-[#142d3214] bg-white p-3 min-[900px]:hidden">
            {nav}
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
