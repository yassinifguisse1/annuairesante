"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ArrowLeft, ChevronRight, Inbox } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { Card, CardDescription, CardFooter, CardTitle } from "@/components/ui/card";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { WorkspaceDataTable, workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { LeadDto } from "@/convex/leads/validators";
import { LEAD_STATUS_FILTERS, type LeadStatusFilter, leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const column = createColumnHelper<LeadDto>();
const columnClasses = {
  contactName: "w-full md:w-[45%]",
  status: "whitespace-nowrap md:w-[13%]",
  source: "hidden whitespace-nowrap md:table-cell md:w-[17%]",
  createdAt: "hidden whitespace-nowrap md:table-cell md:w-[17%]",
  actions: "w-px text-end",
};

export type LeadInboxViewProps = {
  providerName: string;
  statusFilter: LeadStatusFilter;
  buildFilterHref: (filter: LeadStatusFilter) => string;
  buildDetailHref: (leadId: string) => string;
  backHref: string;
  leads: LeadDto[];
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  onLoadMore: () => void;
};

function LeadDate({ value, locale }: { value: number; locale: string }) {
  return (
    <time className="tabular-nums" dateTime={new Date(value).toISOString()}>
      <bdi>{formatDate(value, locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" })}</bdi>
    </time>
  );
}

export function LeadInboxView({
  providerName,
  statusFilter,
  buildFilterHref,
  buildDetailHref,
  backHref,
  leads,
  paginationStatus,
  onLoadMore,
}: LeadInboxViewProps) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const loading = paginationStatus === "LoadingFirstPage";
  const loadingMore = paginationStatus === "LoadingMore";
  const filtered = statusFilter !== "all";

  const columns = useMemo(() => [
    column.accessor("contactName", {
      header: t("contact"),
      cell: ({ row, getValue }) => (
        <div className="min-w-0">
          <p className="font-semibold wrap-anywhere text-[#142d32]" id={`lead-contact-${row.id}`}><bdi>{getValue()}</bdi></p>
          {(row.original.contactEmail ?? row.original.contactPhone) && (
            <p className="mt-0.5 line-clamp-1 text-xs wrap-anywhere text-[#50676b]" dir="auto">
              {row.original.contactEmail ?? row.original.contactPhone}
            </p>
          )}
          <p className="mt-0.5 line-clamp-1 text-xs wrap-anywhere text-[#50676b]" dir="auto">{row.original.message}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#50676b] md:hidden">
            <LeadDate locale={locale} value={row.original.createdAt} />
            <span aria-hidden="true">·</span>
            <span>{t(leadSourceLabelKey(row.original.source) as never)}</span>
          </p>
        </div>
      ),
    }),
    column.accessor("status", {
      header: t("statusLabel"),
      cell: ({ getValue }) => <LeadStatusBadge status={getValue()} />,
    }),
    column.accessor("source", {
      header: t("sourceLabel"),
      cell: ({ getValue }) => <span className="text-[#50676b]">{t(leadSourceLabelKey(getValue()) as never)}</span>,
    }),
    column.accessor("createdAt", {
      header: t("received"),
      cell: ({ getValue }) => <span className="text-[#50676b]"><LeadDate locale={locale} value={getValue()} /></span>,
    }),
    column.display({
      id: "actions",
      header: () => <span className="sr-only">{t("openRequest")}</span>,
      cell: ({ row }) => (
        <Link
          aria-describedby={`lead-contact-${row.id}`}
          className={workspaceTableActionClass}
          href={buildDetailHref(row.id)}
          prefetch={false}
        >
          <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">{t("openRequest")}</span>
          <ChevronRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
        </Link>
      ),
    }),
  ], [buildDetailHref, locale, t]);

  // Convex supplies the ordered and filtered pages.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: leads,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (lead) => lead.id,
  });

  return (
    <div className="grid w-full min-w-0 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DashboardHeading title={t("heading")} type={providerName} />
        <Link className={cn(secondaryButtonClassName, "rounded-lg px-3.5 text-[#09645f]")} href={backHref}>
          <ArrowLeft aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
          {t("back")}
        </Link>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-start gap-3 border-b border-[#dce9e3] bg-linear-to-br from-[#eaf5ef] to-[#f8fbf9] p-4 sm:px-6 sm:py-5">
          <span className={cn(overviewIconClass, "size-10 bg-[#dbeee5]")}><Inbox aria-hidden="true" size={20} /></span>
          <div>
            <CardTitle className="text-lg">{t("inboxTitle")}</CardTitle>
            <CardDescription className="mt-1">{t("subtitle")}</CardDescription>
          </div>
        </div>

        <nav aria-label={t("filterLabel")} className="flex flex-wrap gap-1.5 border-b border-[#dce6e3] px-3 py-3 sm:px-5">
          {LEAD_STATUS_FILTERS.map((filter) => (
            <Link
              aria-current={filter === statusFilter ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#09645f]",
                filter === statusFilter ? "bg-[#e2f1eb] text-[#09645f]" : "text-[#345459] hover:bg-[#f4f8f7] hover:text-[#09645f]",
              )}
              href={buildFilterHref(filter)}
              key={filter}
              prefetch={false}
              scroll={false}
            >
              {filter === "all" ? t("filterAll") : t(`status.${filter}`)}
            </Link>
          ))}
        </nav>

        <WorkspaceDataTable
          columnClasses={columnClasses}
          empty={loading ? (
            <output className="block text-center text-sm text-[#50676b]">{t("loading")}</output>
          ) : (
            <div className="grid justify-items-center gap-1.5 text-center">
              <span className={cn(overviewIconClass, "mb-1")}><Inbox aria-hidden="true" size={18} /></span>
              <p className="text-base font-semibold">{t(filtered ? "emptyFilteredTitle" : "emptyTitle")}</p>
              <p className="max-w-sm text-sm leading-relaxed text-[#50676b]">{t(filtered ? "emptyFilteredDescription" : "emptyDescription")}</p>
            </div>
          )}
          label={t("inboxTitle")}
          table={table}
        />

        {(paginationStatus === "CanLoadMore" || loadingMore) && (
          <CardFooter className="justify-center border-t border-[#dce6e3] px-3 py-3 sm:px-5 sm:py-4">
            <button
              aria-busy={loadingMore || undefined}
              className={cn(secondaryButtonClassName, "rounded-lg")}
              disabled={loadingMore}
              onClick={onLoadMore}
              type="button"
            >
              {t(loadingMore ? "loadingMore" : "loadMore")}
            </button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
