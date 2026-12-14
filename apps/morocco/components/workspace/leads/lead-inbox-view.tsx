"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMutation } from "convex/react";
import { ChevronRight, Inbox, LoaderCircle, Search, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useId, useMemo, useRef, useState } from "react";

import { LeadInboxRowsSkeleton } from "@/components/loading/lead-skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardFooter, CardTitle } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { LeadAssigneeName } from "@/components/workspace/leads/lead-assignment";
import { LeadEquipmentBadge } from "@/components/workspace/leads/lead-equipment";
import { LeadFollowUpSummary } from "@/components/workspace/leads/lead-follow-up-summary";
import { LeadSpamBadge } from "@/components/workspace/leads/lead-spam-control";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { useProviderLeadPage } from "@/components/workspace/leads/use-provider-lead-page";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { useWorkspaceTablePages } from "@/components/workspace/use-workspace-table-pages";
import { WorkspaceDataTable, workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import {
  LEAD_STATUS_KEYS,
  type LeadAssignmentScope,
  type LeadStatusFilter,
  type LeadSubject,
  leadSourceLabelKey,
} from "@/domain/lead-display";
import { formatDate, formatNumber } from "@/i18n/format";
import { getLocaleDirection } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const column = createColumnHelper<LeadDto>();
const columnClasses = {
  select: "w-11 px-2 sm:px-3",
  contactName: "w-full md:w-[42%] xl:w-[30%]",
  status: "whitespace-nowrap md:w-[13%]",
  assignment: "hidden min-w-28 md:table-cell",
  nextFollowUp: "hidden min-w-36 xl:table-cell",
  source: "hidden whitespace-nowrap md:table-cell md:w-[16%]",
  createdAt: "hidden whitespace-nowrap md:table-cell md:w-[16%]",
  actions: "w-px text-end",
};

const INBOX_FETCH_SIZE = 20;
const INBOX_PAGE_SIZES = [5, 10, INBOX_FETCH_SIZE];
const MAX_BULK_LEADS = 24;

type LeadInboxViewProps = {
  assignmentScope: LeadAssignmentScope | undefined;
  buildDetailHref: (leadId: string) => string;
  provider: LeadProviderRef;
  search: string | undefined;
  statusFilter: LeadStatusFilter;
  subject: LeadSubject | undefined;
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
  subject,
}: LeadInboxViewProps) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const pageSizeId = useId();
  const bulkStatusId = useId();
  const [pageSize, setPageSize] = useState(10);
  const spamView = statusFilter === "spam";
  const selectedStatus = statusFilter === "all" || spamView ? undefined : statusFilter;
  const { leads, onLoadMore, paginationStatus } = useProviderLeadPage(provider, selectedStatus, search, INBOX_FETCH_SIZE, assignmentScope, subject, spamView);
  const tableScope = JSON.stringify([provider.kind, provider.id, locale, statusFilter, search, pageSize, assignmentScope, subject]);
  const { rows, pagination } = useWorkspaceTablePages(
    { results: leads, status: paginationStatus, loadMore: onLoadMore },
    pageSize,
    tableScope,
  );
  // Assignment applies to Companies and to Professionals with a team.
  const showAssignee = assignmentScope !== undefined;
  const loading = paginationStatus === "LoadingFirstPage";

  const selectionScope = `${tableScope}:${pagination.page}`;
  const [selectionState, setSelectionState] = useState<{
    scope: string;
    ids: Set<Id<"leads">>;
  }>(() => ({ scope: selectionScope, ids: new Set() }));
  const [bulkStatus, setBulkStatus] = useState<LeadStatus>("contacted");
  const [bulkPending, setBulkPending] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{
    scope: string;
    kind: "status" | "error";
    message: string;
  } | null>(null);
  const bulkSaving = useRef(false);

  const bulkUpdateStatus = useMutation(api.leads.bulk.bulkUpdateLeadStatus);
  const bulkSetSpam = useMutation(api.leads.bulk.bulkSetLeadSpamState);

  const visibleRowIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows]);
  const selectedIds = useMemo(() => {
    if (selectionState.scope !== selectionScope) return new Set<Id<"leads">>();
    const next = new Set<Id<"leads">>();
    for (const id of selectionState.ids) {
      if (visibleRowIds.has(id)) next.add(id);
    }
    return next;
  }, [selectionState, selectionScope, visibleRowIds]);

  const selectedCount = selectedIds.size;
  const allOnPageSelected = rows.length > 0 && selectedCount === rows.length;
  const someOnPageSelected = selectedCount > 0 && !allOnPageSelected;
  const activeFeedback = bulkFeedback?.scope === selectionScope ? bulkFeedback : null;
  const hasSelectedFlagged = rows.some(
    (row) => selectedIds.has(row.id) && (row.spam.state === "suspected" || row.spam.state === "spam"),
  );

  const clearSelection = useCallback(() => {
    setSelectionState({ scope: selectionScope, ids: new Set() });
  }, [selectionScope]);

  const toggleRow = useCallback(
    (leadId: Id<"leads">) => {
      setSelectionState((current) => {
        const next = current.scope === selectionScope ? new Set(current.ids) : new Set<Id<"leads">>();
        if (next.has(leadId)) {
          next.delete(leadId);
        } else {
          next.add(leadId);
        }
        return { scope: selectionScope, ids: next };
      });
    },
    [selectionScope],
  );

  const toggleSelectAll = useCallback(() => {
    setSelectionState(() => {
      if (allOnPageSelected) {
        return { scope: selectionScope, ids: new Set() };
      }
      return {
        scope: selectionScope,
        ids: new Set(rows.slice(0, MAX_BULK_LEADS).map((row) => row.id)),
      };
    });
  }, [allOnPageSelected, rows, selectionScope]);

  function resolveBulkError(error: unknown): string {
    const code = getConvexErrorCode(error);
    if (code === "INVALID_BULK_LEAD_SELECTION") {
      return t("bulk.limitExceeded", { max: MAX_BULK_LEADS });
    }
    if (code === "FORBIDDEN" || code === "COUNTRY_USER_INACTIVE") {
      return t("accessDeniedDescription");
    }
    if (code === "LEAD_NOT_FOUND") {
      return t("notFoundDescription");
    }
    return t("bulk.error");
  }

  async function handleBulkStatusApply() {
    if (bulkSaving.current || selectedIds.size === 0) return;
    bulkSaving.current = true;
    setBulkPending(true);
    setBulkFeedback(null);
    try {
      const { updated } = await bulkUpdateStatus({
        provider,
        leadIds: [...selectedIds],
        status: bulkStatus,
      });
      clearSelection();
      setBulkFeedback({
        scope: selectionScope,
        kind: "status",
        message:
          updated === 0
            ? t("bulk.noChanges")
            : t("bulk.statusUpdated", { count: formatNumber(updated, locale) }),
      });
    } catch (caught: unknown) {
      setBulkFeedback({
        scope: selectionScope,
        kind: "error",
        message: resolveBulkError(caught),
      });
    } finally {
      bulkSaving.current = false;
      setBulkPending(false);
    }
  }

  async function handleBulkSpam(spam: boolean) {
    if (bulkSaving.current || selectedIds.size === 0) return;
    bulkSaving.current = true;
    setBulkPending(true);
    setBulkFeedback(null);
    try {
      const { updated } = await bulkSetSpam({
        provider,
        leadIds: [...selectedIds],
        spam,
      });
      clearSelection();
      setBulkFeedback({
        scope: selectionScope,
        kind: "status",
        message:
          updated === 0
            ? t("bulk.noChanges")
            : t(spam ? "bulk.markedSpam" : "bulk.markedNotSpam", {
                count: formatNumber(updated, locale),
              }),
      });
    } catch (caught: unknown) {
      setBulkFeedback({
        scope: selectionScope,
        kind: "error",
        message: resolveBulkError(caught),
      });
    } finally {
      bulkSaving.current = false;
      setBulkPending(false);
    }
  }

  const columns = useMemo(() => [
    column.display({
      id: "select",
      header: () => (
        <label className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center">
          <input
            aria-label={t("bulk.selectAll")}
            checked={allOnPageSelected}
            className="size-4 rounded border-[#8da6a1] accent-[#086d64] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={rows.length === 0 || bulkPending}
            onChange={toggleSelectAll}
            ref={(node) => {
              if (node) node.indeterminate = someOnPageSelected;
            }}
            type="checkbox"
          />
        </label>
      ),
      cell: ({ row }) => (
        <label className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center">
          <input
            aria-label={t("bulk.selectLead", { name: row.original.contactName })}
            checked={selectedIds.has(row.original.id)}
            className="size-4 rounded border-[#8da6a1] accent-[#086d64] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={bulkPending}
            onChange={() => toggleRow(row.original.id)}
            type="checkbox"
          />
        </label>
      ),
    }),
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
          <LeadEquipmentBadge className="mt-1.5" lead={row.original} />
          {showAssignee && (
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
    ...(showAssignee ? [column.accessor("assignment", {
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
  ], [
    allOnPageSelected,
    buildDetailHref,
    bulkPending,
    showAssignee,
    locale,
    rows.length,
    selectedIds,
    someOnPageSelected,
    t,
    toggleRow,
    toggleSelectAll,
  ]);

  // Convex supplies the ordered and filtered pages.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    autoResetPageIndex: false,
    columns,
    data: rows,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (lead) => lead.id,
  });

  if (loading) return <LeadInboxRowsSkeleton company={showAssignee} />;

  const EmptyIcon = search ? Search : Inbox;
  const emptyTitle = search ? "emptySearchTitle" : spamView ? "spam.emptyTitle" : subject ? "subject.emptyTitle" : selectedStatus ? "emptyFilteredTitle" : "emptyTitle";
  const emptyDescription = search ? "emptySearchDescription" : spamView ? "spam.emptyDescription" : subject ? "subject.emptyDescription" : selectedStatus ? "emptyFilteredDescription" : "emptyDescription";

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-[#dce6e3] px-3 py-3 sm:px-5">
        <span className={cn(overviewIconClass, "size-8")}><Inbox aria-hidden="true" size={16} /></span>
        <CardTitle>{t("inboxTitle")}</CardTitle>
      </div>

      {selectedCount > 0 && (
        <div
          aria-busy={bulkPending || undefined}
          aria-label={t("bulk.toolbarLabel")}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#cbe0d7] bg-[#edf6f2] px-3 py-2.5 sm:px-5"
          role="region"
        >
          <span className="inline-flex items-center rounded-full bg-[#086d64] px-2.5 py-1 text-xs font-semibold tabular-nums text-white">
            {t("bulk.selectedCount", { count: formatNumber(selectedCount, locale) })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={bulkStatusId}>
              {t("bulk.statusLabel")}
            </label>
            <select
              className={cn(fieldClassName, "min-h-11 w-auto min-w-36 rounded-lg bg-white px-3 text-sm")}
              disabled={bulkPending}
              id={bulkStatusId}
              onChange={(event) => setBulkStatus(event.currentTarget.value as LeadStatus)}
              value={bulkStatus}
            >
              {LEAD_STATUS_KEYS.map((status) => (
                <option key={status} value={status}>
                  {t(`status.${status}`)}
                </option>
              ))}
            </select>
            <Button disabled={bulkPending} onClick={() => void handleBulkStatusApply()}>
              {bulkPending && (
                <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              )}
              {t(bulkPending ? "bulk.applying" : "bulk.applyStatus")}
            </Button>
            {!spamView && (
              <Button
                className="border-[#e3b8b8] text-[#8a2323] hover:bg-[#fbe9e9]"
                disabled={bulkPending}
                onClick={() => void handleBulkSpam(true)}
                variant="outline"
              >
                <ShieldAlert aria-hidden="true" />
                {t("bulk.markSpam")}
              </Button>
            )}
            {(spamView || hasSelectedFlagged) && (
              <Button
                disabled={bulkPending}
                onClick={() => void handleBulkSpam(false)}
                variant="outline"
              >
                <ShieldCheck aria-hidden="true" />
                {t("bulk.markNotSpam")}
              </Button>
            )}
            <Button disabled={bulkPending} onClick={clearSelection} variant="ghost">
              <X aria-hidden="true" />
              {t("bulk.clearSelection")}
            </Button>
          </div>
        </div>
      )}

      {activeFeedback && (
        <div className="border-b border-[#dce6e3] bg-[#f7fbf9] px-3 py-2.5 sm:px-5">
          <p
            className={cn(
              "text-sm font-semibold",
              activeFeedback.kind === "error" ? "text-[#9b2c2c]" : "text-[#09645f]",
            )}
            role={activeFeedback.kind === "error" ? "alert" : "status"}
          >
            {activeFeedback.message}
          </p>
        </div>
      )}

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
