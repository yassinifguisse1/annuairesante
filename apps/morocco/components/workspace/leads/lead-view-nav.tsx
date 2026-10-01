"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Inbox ↔ Pipeline switch shared by both Lead/CRM views. */
export function LeadViewNav({
  inboxHref,
  pipelineHref,
  active,
}: {
  inboxHref: string;
  pipelineHref: string;
  active: "inbox" | "pipeline";
}) {
  const t = useTranslations("leadsInbox");
  const tabs = [
    { key: "inbox" as const, href: inboxHref, label: t("inboxTab") },
    { key: "pipeline" as const, href: pipelineHref, label: t("pipelineTab") },
  ];
  return (
    <nav
      aria-label={t("viewNavLabel")}
      className="inline-flex gap-1 rounded-lg border border-[#142d321c] bg-[#f1f5f3] p-1"
    >
      {tabs.map((tab) => (
        <Link
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 touch-manipulation items-center rounded-md px-3.5 text-sm font-bold no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none",
            tab.key === active
              ? "bg-white text-[#09645f] shadow-[0_1px_2px_rgba(35,65,67,0.1)]"
              : "text-[#567176] hover:bg-white/60 hover:text-[#29464b]",
          )}
          href={tab.href}
          key={tab.key}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
