"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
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
  DEFAULT_STALE_DAYS,
  STALE_DAY_OPTIONS,
  listingQualityViews,
  type ListingQualityKind,
  type ListingQualityView,
} from "@/domain/listing-quality";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

type Row = FunctionReturnType<typeof api.listingQuality.queries.listStaleListings>["page"][number];
const column = createColumnHelper<Row>();

/** The admin editor section that fixes each problem. */
const editSection: Record<ListingQualityKind, Record<ListingQualityView, string | null>> = {
  professional: {
    missing_primary_taxonomy: "profession",
    missing_location: "coverage",
    no_contact: "contacts",
    missing_description: "profile",
    possible_duplicate: null,
    published_incomplete: null,
    missing_profile_image: "practical",
    missing_opening_hours: "practical",
    stale: "profile",
  },
  company: {
    missing_primary_taxonomy: "categories",
    missing_location: "coverage",
    no_contact: "contacts",
    missing_description: "profile",
    possible_duplicate: null,
    published_incomplete: null,
    missing_profile_image: "practical",
    missing_opening_hours: "practical",
    stale: "profile",
  },
};

export function listingQualityEditHref(kind: ListingQualityKind, view: ListingQualityView, slug: string) {
  const pathname = kind === "professional"
    ? pathnames.workspaceAdminProfessionalDetail(slug)
    : pathnames.workspaceAdminCompanyDetail(slug);
  const section = editSection[kind][view];
  return section === null ? pathname : `${pathname}?section=${section}`;
}

function useQualityRows(view: ListingQualityView, kind: ListingQualityKind, days: number) {
  const issues = usePaginatedQuery(
    api.listingQuality.queries.listListingQualityIssues,
    view === "stale" ? "skip" : { issue: view, kind },
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const stale = usePaginatedQuery(
    api.listingQuality.queries.listStaleListings,
    view === "stale" ? { kind, days } : "skip",
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  return view === "stale" ? stale : issues;
}

export function AdminListingQuality({ view, kind, days }: Readonly<{
  view: ListingQualityView;
  kind: ListingQualityKind;
  days: number;
}>) {
  const t = useTranslations("adminQuality");
  const statusT = useTranslations("provider.status");
  const locale = useLocale();
  const overview = useQuery(api.listingQuality.queries.getListingQualityOverview, {});
  const query = useQualityRows(view, kind, days);
  const pages = useAdminTablePages(query);
  const filterQuery: Record<string, string> = {
    view,
    kind,
    ...(view === "stale" && days !== DEFAULT_STALE_DAYS ? { days: String(days) } : {}),
  };
  const counts = new Map(overview?.counts.map((row) => [row.view, row]));

  const columns = useMemo(() => [
    column.accessor("displayName", {
      header: t("table.listing"),
      cell: ({ row, getValue }) => (
        <span>
          <bdi className="font-semibold text-[#172e32]">{getValue()}</bdi>
          <code className="block text-xs text-[#50676b]" dir="ltr">{row.original.slug}</code>
        </span>
      ),
    }),
    column.accessor("profileStatus", {
      header: t("table.status"),
      cell: ({ getValue }) => <span className="whitespace-nowrap">{statusT(getValue())}</span>,
    }),
    column.accessor("updatedAt", {
      header: t("table.updated"),
      cell: ({ getValue }) => (
        <time className="whitespace-nowrap tabular-nums text-[#50676b]" dateTime={new Date(getValue()).toISOString()}>
          <bdi>{formatDate(getValue(), locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}</bdi>
        </time>
      ),
    }),
    column.display({
      id: "edit",
      header: () => <span className="sr-only">{t("table.actions")}</span>,
      cell: ({ row }) => (
        <Link
          className="font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:underline"
          href={listingQualityEditHref(kind, view, row.original.slug) as never}
          prefetch={false}
        >
          {t("table.edit")}
          <span className="sr-only"> <bdi>{row.original.displayName}</bdi></span>
        </Link>
      ),
    }),
  ], [kind, locale, statusT, t, view]);
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ columns, data: pages.rows, getCoreRowModel: getCoreRowModel(), getRowId: (row) => row.id });

  const viewLabel = (option: ListingQualityView) => {
    const count = counts.get(option);
    return count === undefined ? t(`views.${option}`) : t("viewWithCount", { view: t(`views.${option}`), count: count.count, capped: String(count.capped) });
  };

  return (
    <div className="grid gap-5">
      <AdminPageHeading description={t("description")} title={t("title")} />
      <div className="flex flex-wrap items-end gap-3">
        <AdminFilterSelect
          defaultValue="published_incomplete"
          label={t("filters.view")}
          name="view"
          options={listingQualityViews.map((option) => ({ value: option, label: viewLabel(option) }))}
          pathname={pathnames.workspaceAdminQuality}
          query={filterQuery}
          value={view}
        />
        {overview?.access.professional && overview.access.company && (
          <AdminFilterSelect
            defaultValue="professional"
            label={t("filters.kind")}
            name="kind"
            options={(["professional", "company"] as const).map((option) => ({ value: option, label: t(`kinds.${option}`) }))}
            pathname={pathnames.workspaceAdminQuality}
            query={filterQuery}
            value={kind}
          />
        )}
        {view === "stale" && (
          <AdminFilterSelect
            defaultValue={String(DEFAULT_STALE_DAYS)}
            label={t("filters.days")}
            name="days"
            options={STALE_DAY_OPTIONS.map((option) => ({ value: String(option), label: t("filters.daysOption", { days: option }) }))}
            pathname={pathnames.workspaceAdminQuality}
            query={filterQuery}
            value={String(days)}
          />
        )}
      </div>
      <p className="max-w-3xl text-sm text-[#456267]">{t(`help.${view}`, { days })}</p>
      {query.status === "LoadingFirstPage" ? (
        <AdminListingRowsSkeleton published={false} />
      ) : query.status === "Exhausted" && query.results.length === 0 ? (
        <AdminQueueEmpty description={t("emptyDescription")} title={t("empty")} />
      ) : (
        <div className="grid min-w-0 gap-3">
          <div className={`${adminReviewPanelClass} overflow-hidden`}>
            <WorkspaceDataTable
              empty={<p className="text-center text-[#50676b]">{t("empty")}</p>}
              label={t(`views.${view}`)}
              table={table}
              tableClassName="min-w-[36rem]"
            />
          </div>
          <AdminTablePagination {...pages.pagination} />
        </div>
      )}
    </div>
  );
}
