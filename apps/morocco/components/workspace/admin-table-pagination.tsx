"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { cn } from "@/lib/utils";

export function AdminTablePagination({ page, totalPages, previous, next, loading, compact = false }: Readonly<{
  page: number;
  totalPages: number | undefined;
  previous: (() => void) | undefined;
  next: (() => void) | undefined;
  loading?: boolean;
  compact?: boolean;
}>) {
  const t = useTranslations("adminListingsTable");
  const buttonClassName = cn(secondaryButtonClassName, compact && "w-11 px-0");

  return (
    <nav aria-label={t("pagination")} className={cn("flex flex-wrap items-center gap-2 text-sm text-[#50676b]", compact ? "justify-between" : "justify-end")}>
      <output className={cn("tabular-nums", !compact && "me-1")}>
        {loading ? t("loading") : totalPages === undefined ? t("page", { page }) : t("pageOf", { page, total: totalPages })}
      </output>
      <button aria-label={compact ? t("previous") : undefined} className={cn(buttonClassName, compact && "-order-1")} disabled={!previous} onClick={previous} type="button">
        {compact ? <ChevronLeft aria-hidden="true" className="rtl:-scale-x-100" size={16} /> : t("previous")}
      </button>
      <button aria-label={compact ? t("next") : undefined} className={buttonClassName} disabled={!next} onClick={next} type="button">
        {compact ? <ChevronRight aria-hidden="true" className="rtl:-scale-x-100" size={16} /> : t("next")}
      </button>
    </nav>
  );
}
