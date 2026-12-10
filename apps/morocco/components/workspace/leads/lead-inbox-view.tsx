"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ChevronRight, Inbox, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";

import { LeadInboxRowsSkeleton } from "@/components/loading/lead-skeletons";
import { Card, CardFooter, CardTitle } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { LeadAssigneeName } from "@/components/workspace/leads/company-lead-assignment";
import { LeadFollowUpSummary } from "@/components/workspace/leads/lead-follow-up-summary";
import { LeadSpamBadge } from "@/components/workspace/leads/lead-spam-control";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { useProviderLeadPage } from "@/components/workspace/leads/use-provider-lead-page";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { useWorkspaceTablePages } from "@/components/workspace/use-workspace-table-pages";
import { WorkspaceDataTable, workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import { countryConfig } from "@/config/country";
import type { LeadDto, LeadProviderRef } from "@/convex/leads/validators";
import { type LeadAssignmentScope, type LeadStatusFilter, leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate, formatNumber } from "@/i18n/format";
import { getLocaleDirection } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const column = createColumnHelper<LeadDto>();
const columnClasses = {
  contactName: "w-full md:w-[45%] xl:w-[32%]",
  status: "whitespace-nowrap md:w-[13%]",
  assignment: "hidden min-w-28 md:table-cell",
  nextFollowUp: "hidden min-w-36 xl:table-cell",
  source: "hidden whitespace-nowrap md:table-cell md:w-[17%]",
  createdAt: "hidden whitespace-nowrap md:table-cell md:w-[17%]",
  actions: "w-px text-end",
};

const INBOX_FETCH_SIZE = 20;
const INBOX_PAGE_SIZES = [5, 10, INBOX_FETCH_SIZE];

type LeadInboxViewProps = {
  assignmentScope: LeadAssignmentScope | undefined;
  buildDetailHref: (leadId: string) => string;
  provider: LeadProviderRef;
  search: string | undefined;
  statusFilter: LeadStatusFilter;
};

function LeadDate({ value, locale }: { value: number; locale: string }) {
  return (
    <time className="tabular-nums" dateTime={new Date(value).toISOString()}>
      <bdi>{formatDate(value, locale, { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone })}</bdi>
    </time>
  );
}

export function LeadInboxView({
  assignmentScope,
  buildDetailHref,
  provider,
  search,
  statusFilter,
}: LeadInboxViewProps) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const pageSizeId = useId();
  const [pageSize, setPageSize] = useState(10);
  const spamView = statusFilter === "spam";
  const selectedStatus = statusFilter === "all" || spamView ? undefined : statusFilter;
  const { leads, onLoadMore, paginationStatus } = useProviderLeadPage(provider, selectedStatus, search, INBOX_FETCH_SIZE, assignmentScope, spamView);
  const { rows, pagination } = useWorkspaceTablePages(
    { results: leads, status: paginationStatus, loadMore: onLoadMore },
    pageSize,
    JSON.stringify([provider.kind, provider.id, locale, statusFilter, search, pageSize, assignmentScope]),
  );
  const isCompany = provider.kind === "company";
  const loading = paginationStatus === "LoadingFirstPage";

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
          {isCompany && (
            <div className="mt-1.5 text-xs text-[#50676b] md:hidden">
              <span className="font-semibold">{t("assignment.assignee")}</span>{" · "}
              <LeadAssigneeName assignment={row.original.assignment} />
            </div>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#50676b] md:hidden">
            <LeadDate locale={locale} value={row.original.createdAt} />
            <span aria-hidden="true">·</span>
            <span>{t(leadSourceLabelKey(row.original.source) as never)}</span>
          </p>
          {row.original.nextFollowUp && <LeadFollowUpSummary className="mt-2 xl:hidden" followUp={row.original.nextFollowUp} />}
        </div>
      ),
    }),
    column.accessor("status", {
      header: t("statusLabel"),
      cell: ({ row, getValue }) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <LeadStatusBadge status={getValue()} />
          <LeadSpamBadge spam={row.original.spam} />
        </span>
      ),
    }),
    ...(isCompany ? [column.accessor("assignment", {
      header: t("assignment.assignee"),
      cell: ({ getValue }) => <LeadAssigneeName assignment={getValue()} />,
    })] : []),
    column.accessor("nextFollowUp", {
      header: t("followUps.next"),
      cell: ({ getValue }) => {
        const followUp = getValue();
        return followUp ? <LeadFollowUpSummary followUp={followUp} /> : <span className="text-[#50676b]">{t("noContactValue")}</span>;
      },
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
  ], [buildDetailHref, isCompany, locale, t]);

  // Convex supplies the ordered and filtered pages.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    autoResetPageIndex: false,
    columns,
    data: rows,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (lead) => lead.id,
  });

  if (loading) return <LeadInboxRowsSkeleton company={isCompany} />;

  const EmptyIcon = search ? Search : Inbox;
  const emptyTitle = search ? "emptySearchTitle" : spamView ? "spam.emptyTitle" : selectedStatus ? "emptyFilteredTitle" : "emptyTitle";
  const emptyDescription = search ? "emptySearchDescription" : spamView ? "spam.emptyDescription" : selectedStatus ? "emptyFilteredDescription" : "emptyDescription";

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-[#dce6e3] px-3 py-3 sm:px-5">
        <span className={cn(overviewIconClass, "size-8")}><Inbox aria-hidden="true" size={16} /></span>
        <CardTitle>{t("inboxTitle")}</CardTitle>
      </div>

      <WorkspaceDataTable
        columnClasses={columnClasses}
        empty={(
          <div className="grid justify-items-center gap-1.5 text-center">
            <span className={cn(overviewIconClass, "mb-1")}><EmptyIcon aria-hidden="true" size={18} /></span>
            <p className="text-base font-semibold">{t(emptyTitle)}</p>
            <p className="max-w-sm text-sm leading-relaxed text-[#50676b]">{t(emptyDescription)}</p>
          </div>
        )}
        label={t("inboxTitle")}
        table={table}
      />

      {(leads.length > 0 || pagination.next) && (
        <CardFooter className="flex-wrap justify-between gap-x-4 gap-y-3 border-t border-[#dce6e3] px-3 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <label className="text-sm text-[#50676b]" htmlFor={pageSizeId}>{t("rowsPerPage")}</label>
            <SelectField
              className="min-h-11 w-20 rounded-lg border border-[#142d3220] px-3 tabular-nums focus-visible:ring-2 focus-visible:ring-[#087f78]"
              contentClassName="min-w-20"
              dir={getLocaleDirection(locale)}
              id={pageSizeId}
              onValueChange={(value) => setPageSize(Number(value))}
              options={INBOX_PAGE_SIZES.map((size) => ({ value: String(size), label: formatNumber(size, locale) }))}
              value={String(pageSize)}
            />
          </div>
          <AdminTablePagination {...pagination} />
        </CardFooter>
      )}
    </Card>
  );
}
