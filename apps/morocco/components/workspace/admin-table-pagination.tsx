"use client";

import { useTranslations } from "next-intl";

import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";

export function AdminTablePagination({ page, totalPages, previous, next, loading }: Readonly<{
  page: number;
  totalPages: number | undefined;
  previous: (() => void) | undefined;
  next: (() => void) | undefined;
  loading?: boolean;
}>) {
  const t = useTranslations("adminListingsTable");
  return (
    <nav aria-label={t("pagination")} className="flex flex-wrap items-center justify-end gap-2 text-sm text-[#50676b]">
      <p className="me-1 tabular-nums" role="status">
        {loading ? t("loading") : totalPages === undefined ? t("page", { page }) : t("pageOf", { page, total: totalPages })}
      </p>
      <button className={secondaryButtonClassName} disabled={!previous} onClick={previous} type="button">{t("previous")}</button>
      <button className={secondaryButtonClassName} disabled={!next} onClick={next} type="button">{t("next")}</button>
    </nav>
  );
}
