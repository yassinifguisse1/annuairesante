"use client";

import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ComponentProps, type ReactNode } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";

type Listing = {
  _id: string;
  slug: string;
  displayName: string;
  updatedAt: number;
  publishedAt?: number;
  verificationStatus: "unverified" | "identity_verified" | "professional_verified" | "company_verified";
};

const column = createColumnHelper<Listing>();

function ListingDate({ value, locale }: Readonly<{ value: number; locale: string }>) {
  return (
    <time className="whitespace-nowrap tabular-nums text-[#50676b]" dateTime={new Date(value).toISOString()}>
      <bdi>{formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}</bdi>
    </time>
  );
}

export function AdminListingsTable({ listings, label, renderAction, getDetailsHref, showPublishedDate, pagination }: Readonly<{
  listings: Listing[];
  label: string;
  renderAction: (listing: Listing) => ReactNode;
  getDetailsHref?: (listing: Listing) => ComponentProps<typeof Link>["href"];
  showPublishedDate: boolean;
  pagination: ComponentProps<typeof AdminTablePagination>;
}>) {
  const t = useTranslations("adminListingsTable");
  const verification = useTranslations("verification.listingStatus");
  const locale = useLocale();
  const columns = useMemo(() => [
    column.accessor("displayName", {
      header: t("listing"),
      cell: ({ row, getValue }) => getDetailsHref ? (
        <Link
          className="font-semibold text-[#09645f] wrap-anywhere underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline"
          href={getDetailsHref(row.original)}
          prefetch={false}
        >
          <bdi>{getValue()}</bdi>
        </Link>
      ) : <bdi className="font-semibold wrap-anywhere">{getValue()}</bdi>,
    }),
    column.accessor("slug", {
      header: t("slug"),
      cell: ({ getValue }) => <bdi className="text-[#50676b] wrap-anywhere">{getValue()}</bdi>,
    }),
    column.accessor("verificationStatus", {
      header: t("verification"),
      cell: ({ getValue }) => (
        <span className="inline-flex w-max rounded-full bg-[#edf3f1] px-2.5 py-1 text-xs font-semibold text-[#345459]">
          {verification(getValue())}
        </span>
      ),
    }),
    ...(showPublishedDate ? [column.accessor("publishedAt", {
      header: t("publishedAt"),
      cell: ({ getValue }) => {
        const value = getValue();
        return value === undefined ? t("notRecorded") : <ListingDate locale={locale} value={value} />;
      },
    })] : []),
    column.accessor("updatedAt", {
      header: t("updated"),
      cell: ({ getValue }) => <ListingDate locale={locale} value={getValue()} />,
    }),
    column.display({
      id: "actions",
      header: t("actions"),
      cell: ({ row }) => renderAction(row.original),
    }),
  ], [getDetailsHref, locale, renderAction, showPublishedDate, t, verification]);
  // The Convex query supplies the ordered, paginated rows.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: listings,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (listing) => listing._id,
  });

  return (
    <div className="grid min-w-0 gap-3">
      <div className={`${adminReviewPanelClass} overflow-hidden`}>
        <Table aria-label={label} className="min-w-[40rem]" scrollLabel={label}>
          <TableHeader className="bg-[#f4f8f7]">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead className={header.column.id === "actions" ? "w-px text-end" : undefined} key={header.id} scope="col">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow className={getDetailsHref ? "relative cursor-pointer focus-within:bg-[#f4f8f7]" : undefined} key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell className={cell.column.id === "actions" ? "text-end [&_a]:relative [&_a]:z-10" : undefined} key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <AdminTablePagination {...pagination} />
    </div>
  );
}
