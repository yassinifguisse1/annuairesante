import { flexRender, type Table as DataTable } from "@tanstack/react-table";
import { Fragment, type ReactNode } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const workspaceTableActionClass = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-[#09645f] hover:bg-[#e9f4ef] focus-visible:outline-2 focus-visible:outline-[#09645f] sm:px-3";

export function WorkspaceDataTable<TData>({
  table,
  label,
  empty,
  columnClasses,
  tableClassName,
  rowClassName,
  renderRowActions,
  renderRowDetails,
}: {
  table: DataTable<TData>;
  label: string;
  empty: ReactNode;
  columnClasses?: Record<string, string>;
  tableClassName?: string | undefined;
  rowClassName?: string | undefined;
  renderRowActions?: (row: TData) => ReactNode;
  renderRowDetails?: (row: TData) => ReactNode;
}) {
  const rows = table.getRowModel().rows;

  return (
    <Table aria-label={label} className={tableClassName} scrollLabel={label}>
      <TableHeader className="bg-[#f4f8f7]">
        {table.getHeaderGroups().map((group) => (
          <TableRow className="hover:bg-transparent" key={group.id}>
            {group.headers.map((header) => (
              <TableHead className={cn("h-10 px-3 text-xs sm:px-5", columnClasses?.[header.column.id])} key={header.id} scope="col">
                {flexRender(header.column.columnDef.header, header.getContext())}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell className="px-4 py-9 sm:px-6 sm:py-12" colSpan={table.getVisibleLeafColumns().length}>
              {empty}
            </TableCell>
          </TableRow>
        ) : rows.map((row) => {
          const details = renderRowDetails?.(row.original);
          const cells = row.getVisibleCells();

          return (
            <Fragment key={row.id}>
              <TableRow className={cn("focus-within:bg-[#f4f8f7]", details && "bg-[#f4f8f7]", rowClassName)}>
                {cells.map((cell) => (
                  <TableCell className={cn("px-3 sm:px-5", columnClasses?.[cell.column.id])} key={cell.id}>
                    {cell.column.id === "actions" && renderRowActions
                      ? renderRowActions(row.original)
                      : flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
              {details && (
                <TableRow className="bg-[#f4f8f7]">
                  <TableCell className="px-3 sm:px-5" colSpan={cells.length}>{details}</TableCell>
                </TableRow>
              )}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}
