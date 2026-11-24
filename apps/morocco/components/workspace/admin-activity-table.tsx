"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronRight, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { activityDateOptions, activityKindColors, activityLabel, type AdminActivity, type AdminActivityEvent } from "@/components/workspace/admin-activity-display";
import { fieldClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

const column = createColumnHelper<AdminActivityEvent>();

export function AdminActivityTable({ events, kinds }: Pick<AdminActivity, "events" | "kinds">) {
  const t = useTranslations("workspace.admin.activity");
  const locale = useLocale();
  const columns = useMemo(() => [
    column.accessor((event) => t(activityLabel(event)), {
      id: "event",
      header: t("columns.event"),
      cell: ({ getValue, row }) => (
        <Link
          className="inline-flex min-h-11 items-center gap-1 rounded-md font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
          href={pathnames.workspaceAdminActivityDetail(row.original.id)}
          prefetch={false}
        >
          {getValue()}
          <ChevronRight aria-hidden="true" className="shrink-0 rtl:rotate-180" size={15} />
        </Link>
      ),
      enableSorting: false,
    }),
    column.accessor("kind", {
      header: t("columns.kind"),
      cell: ({ getValue }) => {
        const kind = getValue();
        return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${activityKindColors[kind]}`}>{t(`kinds.${kind}`)}</span>;
      },
      filterFn: "equalsString",
      enableSorting: false,
      enableGlobalFilter: false,
    }),
    column.accessor((event) => ("targetName" in event ? event.targetName : null) ?? "", {
      id: "target",
      header: t("columns.target"),
      cell: ({ getValue }) => <bdi className="wrap-anywhere">{getValue() || t("noTarget")}</bdi>,
      enableSorting: false,
    }),
    column.accessor("occurredAt", {
      header: t("columns.date"),
      cell: ({ getValue }) => (
        <time className="whitespace-nowrap tabular-nums" dateTime={new Date(getValue()).toISOString()}>
          <bdi>{formatDate(getValue(), locale, activityDateOptions)}</bdi>
        </time>
      ),
      enableGlobalFilter: false,
      sortDescFirst: true,
    }),
  ], [locale, t]);

  // TanStack's stable table instance owns the filter, sorting, and pagination state.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: events,
    columns,
    getRowId: (event) => event.id,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    globalFilterFn: "includesString",
    // A subject may be blank on the first (authorization) event.
    getColumnCanGlobalFilter: (entry) => entry.id === "event" || entry.id === "target",
    enableSortingRemoval: false,
    initialState: { sorting: [{ id: "occurredAt", desc: true }], pagination: { pageIndex: 0, pageSize: 10 } },
  });
  const kindColumn = table.getColumn("kind");
  const rows = table.getRowModel().rows;
  const count = table.getFilteredRowModel().rows.length;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,24rem)_minmax(0,13rem)]">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          {t("search")}
          <span className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#50676b]" size={17} />
            <input
              className={`${fieldClassName} ps-10`}
              onChange={(event) => table.setGlobalFilter(event.target.value)}
              placeholder={t("searchPlaceholder")}
              type="search"
              value={table.getState().globalFilter ?? ""}
            />
          </span>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          {t("category")}
          <select className={fieldClassName} onChange={(event) => kindColumn?.setFilterValue(event.target.value)} value={(kindColumn?.getFilterValue() as string | undefined) ?? ""}>
            <option value="">{t("allCategories")}</option>
            {kinds.map((kind) => <option key={kind} value={kind}>{t(`kinds.${kind}`)}</option>)}
          </select>
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#dce6e3] bg-white">
        <Table className="min-w-[34rem]" scrollLabel={t("title")}>
          <TableHeader className="bg-[#f4f8f7]">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const label = flexRender(header.column.columnDef.header, header.getContext());
                  return (
                    <TableHead aria-sort={sorted === "desc" ? "descending" : sorted === "asc" ? "ascending" : undefined} key={header.id} scope="col">
                      {header.column.getCanSort() ? (
                        <button className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]" onClick={header.column.getToggleSortingHandler()} type="button">
                          {label}
                          {sorted === "asc" ? <ArrowUp aria-hidden="true" size={15} /> : <ArrowDown aria-hidden="true" size={15} />}
                        </button>
                      ) : label}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length > 0 ? rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}
              </TableRow>
            )) : (
              <TableRow>
                <TableCell className="h-24 text-start text-[#50676b]" colSpan={columns.length}>
                  {t(events.length ? "noMatches" : "empty")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#50676b]">
        <p role="status">{t("results", { count })}</p>
        {table.getPageCount() > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="me-1">{t("page", { current: table.getState().pagination.pageIndex + 1, total: table.getPageCount() })}</span>
            <button className={secondaryButtonClassName} disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} type="button">{t("previous")}</button>
            <button className={secondaryButtonClassName} disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} type="button">{t("next")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
