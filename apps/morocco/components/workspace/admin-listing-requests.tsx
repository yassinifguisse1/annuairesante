"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Paperclip } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { AdminListingRowsSkeleton } from "@/components/loading/admin-skeletons";
import { AdminFilterSelect } from "@/components/workspace/admin-filter-select";
import { AdminPageHeading, AdminQueueEmpty, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import { WorkspaceDataTable } from "@/components/workspace/workspace-data-table";
import { api } from "@/convex/_generated/api";
import {
  listingRequestStatuses,
  listingRequestTypes,
  type ListingRequestStatusFilter,
  type ListingRequestTypeFilter,
} from "@/domain/listing-requests";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

type Row = FunctionReturnType<typeof api.listingRequests.queries.listListingRequests>["page"][number];
const column = createColumnHelper<Row>();

export const listingRequestStatusBadgeClass: Record<Row["status"], string> = {
  new: "bg-[#fff1dc] text-[#805020]",
  in_progress: "bg-[#eaf0fb] text-[#334e7a]",
  resolved: "bg-[#e8f4f0] text-[#155e57]",
  rejected: "bg-[#f3eded] text-[#7a3434]",
};

export function AdminListingRequests({ status, type }: Readonly<{
  status: ListingRequestStatusFilter;
  type: ListingRequestTypeFilter;
}>) {
  const t = useTranslations("adminRequests");
  const locale = useLocale();
  const query = usePaginatedQuery(
    api.listingRequests.queries.listListingRequests,
    { ...(status === "all" ? {} : { status }), ...(type === "all" ? {} : { requestType: type }) },
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const pages = useAdminTablePages(query);
  const filterQuery = { ...(status === "all" ? {} : { status }), ...(type === "all" ? {} : { type }) };

  const columns = useMemo(() => [
    column.accessor("target", {
      header: t("table.listing"),
      cell: ({ row, getValue }) => {
        const target = getValue();
        return (
          <Link
            className="font-semibold text-[#09645f] wrap-anywhere underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline"
            href={pathnames.workspaceAdminRequestDetail(row.original._id)}
            prefetch={false}
          >
            {target ? <bdi>{target.displayName}</bdi> : t("listingUnavailable")}
            <span className="block text-xs font-normal text-[#50676b]">{t(`targetKinds.${row.original.targetKind}`)}</span>
          </Link>
        );
      },
    }),
    column.accessor("requestType", {
      header: t("table.type"),
      cell: ({ getValue }) => <span className="whitespace-nowrap">{t(`types.${getValue()}`)}</span>,
    }),
    column.accessor("status", {
      header: t("table.status"),
      cell: ({ getValue }) => (
        <span className={`inline-flex w-max rounded-full px-2.5 py-1 text-xs font-semibold ${listingRequestStatusBadgeClass[getValue()]}`}>
          {t(`statuses.${getValue()}`)}
        </span>
      ),
    }),
    column.accessor("hasAttachment", {
      header: t("table.attachment"),
      cell: ({ getValue }) => getValue()
        ? <Paperclip aria-label={t("table.hasAttachment")} className="text-[#50676b]" size={16} />
        : <span className="sr-only">{t("table.noAttachment")}</span>,
    }),
    column.accessor("createdAt", {
      header: t("table.received"),
      cell: ({ getValue }) => (
        <time className="whitespace-nowrap tabular-nums text-[#50676b]" dateTime={new Date(getValue()).toISOString()}>
          <bdi>{formatDate(getValue(), locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}</bdi>
        </time>
      ),
    }),
  ], [locale, t]);
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ columns, data: pages.rows, getCoreRowModel: getCoreRowModel(), getRowId: (row) => row._id });

  return (
    <div className="grid gap-5">
      <AdminPageHeading description={t("description")} title={t("title")} />
      <div className="flex flex-wrap items-end gap-3">
        <AdminFilterSelect
          defaultValue="all"
          label={t("filters.status")}
          name="status"
          options={[{ value: "all", label: t("filters.allStatuses") }, ...listingRequestStatuses.map((value) => ({ value, label: t(`statuses.${value}`) }))]}
          pathname={pathnames.workspaceAdminRequests}
          query={filterQuery}
          value={status}
        />
        <AdminFilterSelect
          defaultValue="all"
          label={t("filters.type")}
          name="type"
          options={[{ value: "all", label: t("filters.allTypes") }, ...listingRequestTypes.map((value) => ({ value, label: t(`types.${value}`) }))]}
          pathname={pathnames.workspaceAdminRequests}
          query={filterQuery}
          value={type}
        />
      </div>
      {query.status === "LoadingFirstPage" ? (
        <AdminListingRowsSkeleton published={false} />
      ) : query.status === "Exhausted" && query.results.length === 0 ? (
        <AdminQueueEmpty description={t("emptyDescription")} title={t("empty")} />
      ) : (
        <div className="grid min-w-0 gap-3">
          <div className={`${adminReviewPanelClass} overflow-hidden`}>
            <WorkspaceDataTable
              empty={<p className="text-center text-[#50676b]">{t("empty")}</p>}
              label={t("title")}
              rowClassName="relative cursor-pointer"
              table={table}
              tableClassName="min-w-[40rem]"
            />
          </div>
          <AdminTablePagination {...pages.pagination} />
        </div>
      )}
    </div>
  );
}
