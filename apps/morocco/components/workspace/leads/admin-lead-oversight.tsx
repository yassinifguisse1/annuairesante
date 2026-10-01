"use client";

import type { FunctionReturnType } from "convex/server";
import { usePaginatedQuery } from "convex/react";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { SelectField } from "@/components/ui/select";
import {
  AdminDataField,
  AdminEmptyState,
  AdminFilterBar,
  AdminOperationsHeader,
  AdminQueueLoading,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { fieldClassName, primaryButtonClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { LeadStatus, LeadTargetType } from "@/convex/leads/validators";
import { formatDate, formatTime } from "@/i18n/format";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { useSlicedPagination } from "@/components/workspace/use-sliced-pagination";

type AdminLeadRow = FunctionReturnType<typeof api.leads.adminQueries.listAdminLeadOversight>["page"][number];
type PaginationStatus = "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
type AdminLeadOversightProps = {
  targetType?: LeadTargetType | undefined;
  status?: LeadStatus | undefined;
};

const TARGET_TYPES: readonly LeadTargetType[] = ["professional", "company"];
const STATUSES: readonly LeadStatus[] = ["new", "contacted", "qualified", "in_progress", "won", "lost"];
export const ADMIN_LEAD_ACTIVITY_PAGE_SIZE = 10;

function resolveLocale(value: string): AppLocale {
  return isSupportedLocale(value) ? value : "fr";
}

export function AdminLeadOversight(props: AdminLeadOversightProps) {
  const page = usePaginatedQuery(
    api.leads.adminQueries.listAdminLeadOversight,
    {
      ...(props.targetType === undefined ? {} : { targetType: props.targetType }),
      ...(props.status === undefined ? {} : { status: props.status }),
    },
    { initialNumItems: ADMIN_LEAD_ACTIVITY_PAGE_SIZE },
  );
  return (
    <AdminLeadOversightView
      {...props}
      loadMore={() => page.loadMore(ADMIN_LEAD_ACTIVITY_PAGE_SIZE)}
      paginationStatus={page.status}
      rows={page.results}
    />
  );
}

export function AdminLeadOversightView({
  targetType,
  status,
  rows,
  paginationStatus,
  loadMore,
}: AdminLeadOversightProps & {
  rows: readonly AdminLeadRow[];
  paginationStatus: PaginationStatus;
  loadMore: () => void;
}) {
  const t = useTranslations("adminLeads");
  const locale = resolveLocale(useLocale());
  const pagination = useSlicedPagination(
    `${targetType ?? ""}|${status ?? ""}`,
    rows.length,
    ADMIN_LEAD_ACTIVITY_PAGE_SIZE,
    paginationStatus,
    loadMore,
  );
  const start = pagination.start;
  const pageRows = rows.slice(start, start + ADMIN_LEAD_ACTIVITY_PAGE_SIZE);
  const isLoadingMore = pagination.isLoadingMore;
  const hasPrevious = pagination.hasPrevious;
  const hasNext = pagination.hasNext;
  const goPrevious = pagination.goPrevious;
  const goNext = pagination.goNext;

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-5">
      <AdminOperationsHeader description={t("lead")} eyebrow={t("eyebrow")} title={t("title")} />
      <p className="flex max-w-[58rem] items-start gap-2 text-xs leading-5 text-[#60777b]">
        <ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0 text-[#087f78]" size={15} strokeWidth={1.8} />
        {t("privacyNotice")}
      </p>
      <form aria-label={t("filters.label")} method="get">
        <AdminFilterBar label={t("filters.label")}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(13rem,1fr)_minmax(13rem,1fr)_auto_auto] xl:items-end">
            <label className="grid gap-1.5 text-xs font-[740] text-[#526b6f]">
              {t("filters.targetType")}
              <SelectField className={fieldClassName} defaultValue={targetType ?? ""} name="targetType" options={[{ value: "", label: t("filters.allTargets") }, ...TARGET_TYPES.map((value) => ({ value, label: t(`targetType.${value}`) }))]} />
            </label>
            <label className="grid gap-1.5 text-xs font-[740] text-[#526b6f]">
              {t("filters.status")}
              <SelectField className={fieldClassName} defaultValue={status ?? ""} name="status" options={[{ value: "", label: t("filters.allStatuses") }, ...STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))]} />
            </label>
            <button className={`${primaryButtonClassName} active:scale-[0.96]`} type="submit">{t("filters.apply")}</button>
            <Link className={`${secondaryButtonClassName} active:scale-[0.96]`} href={pathnames.workspaceAdminLeads}>{t("filters.reset")}</Link>
          </div>
        </AdminFilterBar>
      </form>
      <section aria-labelledby="admin-lead-list" className="grid gap-3">
        <div>
          <h2 className="text-lg font-[740] tracking-[-0.025em] text-[#1b3034]" id="admin-lead-list">{t("listTitle")}</h2>
          <p className="mt-1 text-xs leading-5 text-[#60777b]">{t("listHelp")}</p>
        </div>
        {paginationStatus === "LoadingFirstPage" ? (
          <AdminQueueLoading label={t("loading")} />
        ) : rows.length === 0 ? (
          <AdminEmptyState description={t("emptyDescription")} title={t("emptyTitle")} />
        ) : (
          <>
            <div className={`${adminOperationsSurface} hidden overflow-hidden xl:block`}>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-start text-[0.76rem]">
                  <caption className="sr-only">{t("listHelp")}</caption>
                  <thead>
                    <tr className="border-b border-[#142d3212] text-[0.61rem] font-[760] tracking-[0.075em] text-[#60777b] uppercase">
                      <th className="px-4 py-3 text-start" scope="col">{t("fields.provider")}</th>
                      <th className="px-3 py-3 text-start" scope="col">{t("fields.targetType")}</th>
                      <th className="px-3 py-3 text-start" scope="col">{t("fields.status")}</th>
                      <th className="px-3 py-3 text-start" scope="col">{t("fields.source")}</th>
                      <th className="px-3 py-3 text-start" scope="col">{t("fields.requesterType")}</th>
                      <th className="px-3 py-3 text-start" scope="col">{t("fields.contactChannels")}</th>
                      <th className="px-3 py-3 text-start" scope="col">{t("fields.assignment")}</th>
                      <th className="px-4 py-3 text-start" scope="col">{t("fields.receivedAt")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => (
                      <LeadTableRow key={row.id} locale={locale} row={row} />
                    ))}
                  </tbody>
                </table>
              </div>
              <LeadActivityPagination
                from={start + 1}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                isLoadingMore={isLoadingMore}
                onNext={goNext}
                onPrevious={goPrevious}
                to={start + pageRows.length}
                withDivider
              />
            </div>
            <ul className="grid gap-3 xl:hidden">
              {pageRows.map((row) => (
                <LeadMobileCard key={row.id} locale={locale} row={row} />
              ))}
            </ul>
            <div className={`${adminOperationsSurface} xl:hidden`}>
              <LeadActivityPagination
                from={start + 1}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                isLoadingMore={isLoadingMore}
                onNext={goNext}
                onPrevious={goPrevious}
                to={start + pageRows.length}
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function LeadActivityPagination({
  from,
  to,
  hasPrevious,
  hasNext,
  isLoadingMore,
  onPrevious,
  onNext,
  withDivider = false,
}: {
  from: number;
  to: number;
  hasPrevious: boolean;
  hasNext: boolean;
  isLoadingMore: boolean;
  onPrevious: () => void;
  onNext: () => void;
  withDivider?: boolean;
}) {
  const t = useTranslations("adminLeads");
  return (
    <nav
      aria-label={t("pagination.label")}
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${withDivider ? "border-t border-[#142d3212]" : ""}`}
    >
      <p className="text-xs font-[700] tabular-nums text-[#60777b]">{t("pagination.showing", { from, to })}</p>
      <div className="flex gap-2">
        <button
          aria-label={t("pagination.previousAria")}
          className={`${secondaryButtonClassName} min-h-10 px-3 active:scale-[0.96]`}
          disabled={!hasPrevious}
          onClick={onPrevious}
          type="button"
        >
          <ChevronLeft aria-hidden="true" className="rtl:rotate-180" size={16} strokeWidth={2} />
          {t("pagination.previous")}
        </button>
        <button
          aria-busy={isLoadingMore || undefined}
          aria-label={t("pagination.nextAria")}
          className={`${secondaryButtonClassName} min-h-10 px-3 active:scale-[0.96]`}
          disabled={!hasNext || isLoadingMore}
          onClick={onNext}
          type="button"
        >
          {isLoadingMore ? t("loadingMore") : t("pagination.next")}
          <ChevronRight aria-hidden="true" className="rtl:rotate-180" size={16} strokeWidth={2} />
        </button>
      </div>
    </nav>
  );
}

function receivedLabel(row: AdminLeadRow, locale: AppLocale) {
  return `${formatDate(row.createdAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} · ${formatTime(row.createdAt, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}`;
}

function contactLabel(row: AdminLeadRow, t: ReturnType<typeof useTranslations<"adminLeads">>) {
  return t("contactChannels.summary", { email: t(row.contactChannels.hasEmail ? "presence.available" : "presence.unavailable"), phone: t(row.contactChannels.hasPhone ? "presence.available" : "presence.unavailable") });
}

function LeadTableRow({ row, locale }: { row: AdminLeadRow; locale: AppLocale }) {
  const t = useTranslations("adminLeads");
  return (
    <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f8fbfa]">
      <th className="max-w-56 px-4 py-3 text-start" scope="row">
        <span className="block truncate font-[720] text-[#1b3034]">{row.provider.displayName}</span>
        <span className="mt-0.5 block truncate font-mono text-[0.64rem] font-normal text-[#7a8d90]" dir="ltr" translate="no">{row.provider.slug}</span>
      </th>
      <td className="px-3 py-3 text-[#526b6f]">{t(`targetType.${row.targetType}`)}</td>
      <td className="px-3 py-3"><AdminStatusBadge status={row.status}>{t(`status.${row.status}`)}</AdminStatusBadge></td>
      <td className="px-3 py-3 text-[#526b6f]">{t(`source.${row.source}`)}</td>
      <td className="px-3 py-3 text-[#526b6f]">{t(`requesterType.${row.requesterType}`)}</td>
      <td className="max-w-52 px-3 py-3 text-[#526b6f]">{contactLabel(row, t)}</td>
      <td className="px-3 py-3 text-[#526b6f]">{t(`assignment.${row.assignmentState}`)}</td>
      <td className="whitespace-nowrap px-4 py-3 text-[#526b6f]">
        <time dateTime={new Date(row.createdAt).toISOString()}>{receivedLabel(row, locale)}</time>
      </td>
    </tr>
  );
}

function LeadMobileCard({ row, locale }: { row: AdminLeadRow; locale: AppLocale }) {
  const t = useTranslations("adminLeads");
  return (
    <li className={`${adminOperationsSurface} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-[740] text-[#1b3034]">{row.provider.displayName}</h3>
          <p className="mt-1 truncate font-mono text-[0.64rem] text-[#7a8d90]" dir="ltr" translate="no">{row.provider.slug}</p>
        </div>
        <AdminStatusBadge status={row.status}>{t(`status.${row.status}`)}</AdminStatusBadge>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        <AdminDataField label={t("fields.targetType")}>{t(`targetType.${row.targetType}`)}</AdminDataField>
        <AdminDataField label={t("fields.source")}>{t(`source.${row.source}`)}</AdminDataField>
        <AdminDataField label={t("fields.requesterType")}>{t(`requesterType.${row.requesterType}`)}</AdminDataField>
        <AdminDataField label={t("fields.assignment")}>{t(`assignment.${row.assignmentState}`)}</AdminDataField>
        <div className="col-span-2"><AdminDataField label={t("fields.contactChannels")}>{contactLabel(row, t)}</AdminDataField></div>
        <div className="col-span-2">
          <AdminDataField label={t("fields.receivedAt")}>
            <time dateTime={new Date(row.createdAt).toISOString()}>{receivedLabel(row, locale)}</time>
          </AdminDataField>
        </div>
      </dl>
    </li>
  );
}
