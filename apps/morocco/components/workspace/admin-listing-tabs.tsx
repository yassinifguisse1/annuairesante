"use client";

import { useTranslations } from "next-intl";

import type { ProviderActivityType } from "@/domain/account-navigation";
import { adminListingHref, type AdminListingSection } from "@/domain/admin-listing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Overview, listing editor, and member roster, as the caller's permissions allow. */
export function AdminListingTabs({ type, slug, section, canEdit, canManageMembers, query }: Readonly<{
  type: ProviderActivityType;
  slug: string;
  section: AdminListingSection;
  canEdit: boolean;
  canManageMembers: boolean;
  query?: Record<string, string>;
}>) {
  const t = useTranslations("adminListingManagement.tabs");
  const editing = section !== "overview" && section !== "members";
  const items: { section: AdminListingSection; label: string; current: boolean }[] = [
    { section: "overview", label: t("overview"), current: section === "overview" },
    ...(canEdit ? [{ section: "profile" as const, label: t("edit"), current: editing }] : []),
    ...(canManageMembers ? [{ section: "members" as const, label: t("members"), current: section === "members" }] : []),
  ];
  if (items.length < 2) return null;

  return (
    <nav aria-label={t("label")} className="flex flex-wrap gap-1 rounded-2xl border border-[#dce6e3] bg-white p-1.5">
      {items.map((item) => (
        <Link
          aria-current={item.current ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]",
            item.current ? "bg-[#e6f4ef] text-[#09645f]" : "text-[#345459] hover:bg-[#f4f8f7]",
          )}
          href={adminListingHref(type, slug, item.section, query)}
          key={item.section}
          scroll={false}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
