"use client";

import { ArrowLeft, ArrowUpRight, Inbox } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { CompanyLeadDto, LeadDto } from "@/convex/leads/validators";
import {
  LEAD_STATUS_FILTERS,
  type LeadStatusFilter,
  leadSourceLabelKey,
} from "@/domain/lead-display";
import { formatDate, formatTime } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type InboxLead = LeadDto | CompanyLeadDto;

export type LeadInboxViewProps = {
  providerName: string;
  viewNav?: ReactNode;
  statusFilter: LeadStatusFilter;
  buildFilterHref: (filter: LeadStatusFilter) => string;
  buildDetailHref: (leadId: string) => string;
  backHref: string;
  leads: readonly InboxLead[];
  showAssignment?: boolean;
  heading?: string;
  subtitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  paginationStatus:
    | "LoadingFirstPage"
    | "CanLoadMore"
    | "LoadingMore"
    | "Exhausted";
  onLoadMore: () => void;
};

function contactSummary(lead: InboxLead): string {
  return lead.contactEmail ?? lead.contactPhone ?? "";
}

export function LeadInboxView({
  providerName,
  viewNav,
  statusFilter,
  buildFilterHref,
  buildDetailHref,
  backHref,
  leads,
  showAssignment = false,
  heading,
  subtitle,
  emptyTitle,
  emptyDescription,
  paginationStatus,
  onLoadMore,
}: LeadInboxViewProps) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const loadingFirst = paginationStatus === "LoadingFirstPage";

  return (
    <div className="mx-auto grid w-full min-w-0 gap-5">
      <header className="min-w-0">
        <Link
          className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-lg text-sm font-bold text-[#09645f] no-underline hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={backHref}
        >
          <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100" size={16} />
          {t("back")}
        </Link>
        <div className="mt-3 flex min-w-0 flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[0.64rem] font-[760] tracking-[0.12em] text-[#087f78] uppercase">
              {providerName}
            </p>
            <h1 className="mt-1 text-balance font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.65rem,4vw,2.2rem)] font-[650] tracking-[-0.04em] text-[#171d1f]">
              {heading ?? t("heading")}
            </h1>
            <p className="mt-1 max-w-[44rem] text-sm leading-6 text-[#60777b]">
              {subtitle ?? t("subtitle")}
            </p>
          </div>
          {viewNav}
        </div>
      </header>

      <nav
        aria-label={t("filterLabel")}
        className="-mx-3 flex snap-x gap-1.5 overflow-x-auto px-3 pb-1 min-[640px]:mx-0 min-[640px]:flex-wrap min-[640px]:overflow-visible min-[640px]:px-0"
      >
        {LEAD_STATUS_FILTERS.map((filter) => {
          const active = filter === statusFilter;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 snap-start touch-manipulation items-center rounded-lg border px-3 text-[0.78rem] font-[720] no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none min-[640px]:min-h-9",
                active
                  ? "border-[#087f78] bg-[#eaf8f4] text-[#09645f]"
                  : "border-[#142d321c] bg-white text-[#4c6468] hover:border-[#087f7859] hover:bg-[#f1faf7] hover:text-[#09645f]",
              )}
              href={buildFilterHref(filter)}
              key={filter}
            >
              {filter === "all" ? t("filterAll") : t(`status.${filter}` as never)}
            </Link>
          );
        })}
      </nav>

      {loadingFirst ? (
        <InboxLoading />
      ) : leads.length === 0 ? (
        <InboxEmpty
          description={emptyDescription ?? t("emptyDescription")}
          title={emptyTitle ?? t("emptyTitle")}
        />
      ) : (
        <>
          <LeadDesktopTable
            buildDetailHref={buildDetailHref}
            leads={leads}
            locale={locale}
            showAssignment={showAssignment}
          />
          <LeadMobileList
            buildDetailHref={buildDetailHref}
            leads={leads}
            locale={locale}
            showAssignment={showAssignment}
          />
        </>
      )}

      {paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore" ? (
        <div className="flex justify-center border-t border-[#142d3214] pt-4">
          <button
            aria-busy={paginationStatus === "LoadingMore" || undefined}
            className={secondaryButtonClassName}
            disabled={paginationStatus === "LoadingMore"}
            onClick={onLoadMore}
            type="button"
          >
            {paginationStatus === "LoadingMore" ? t("loadingMore") : t("loadMore")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function LeadDesktopTable({
  leads,
  locale,
  showAssignment,
  buildDetailHref,
}: {
  leads: readonly InboxLead[];
  locale: string;
  showAssignment: boolean;
  buildDetailHref: (leadId: string) => string;
}) {
  const t = useTranslations("leadsInbox");
  return (
    <div
      className="hidden min-w-0 overflow-hidden rounded-xl border border-[#142d3214] bg-white min-[760px]:block"
      data-lead-layout="desktop-table"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] table-fixed border-collapse text-start">
          <caption className="sr-only">{t("tableCaption")}</caption>
          <thead className="bg-[#f8faf9] text-[0.65rem] font-[760] tracking-[0.1em] text-[#60777b] uppercase">
            <tr>
              <th className="w-[19%] px-4 py-3 text-start" scope="col">{t("contact")}</th>
              <th className="w-[25%] px-3 py-3 text-start" scope="col">{t("request")}</th>
              <th className="w-[13%] px-3 py-3 text-start" scope="col">{t("statusLabel")}</th>
              {showAssignment ? (
                <th className="w-[17%] px-3 py-3 text-start" scope="col">{t("assignedToLabel")}</th>
              ) : null}
              <th className="w-[14%] px-3 py-3 text-start" scope="col">{t("sourceLabel")}</th>
              <th className="w-[12%] px-3 py-3 text-start" scope="col">{t("received")}</th>
              <th className="w-12 px-2 py-3" scope="col"><span className="sr-only">{t("openRequest")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#142d3214]">
            {leads.map((lead) => {
              const href = buildDetailHref(lead.id);
              return (
                <tr className="group h-14 transition-colors hover:bg-[#f4fbf9] motion-reduce:transition-none" key={lead.id}>
                  <td className="min-w-0 px-4 py-2 align-middle">
                    <Link
                      className="block min-w-0 rounded-sm no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                      href={href}
                    >
                      <span className="block truncate text-sm font-[720] text-[#1b3034] group-hover:text-[#087f78]">
                        {lead.contactName}
                      </span>
                      <span className="mt-0.5 block truncate text-[0.72rem] text-[#60777b]" dir="auto">
                        {contactSummary(lead)}
                      </span>
                    </Link>
                  </td>
                  <td className="min-w-0 px-3 py-2 align-middle">
                    <p className="truncate text-sm text-[#405b60]" dir="auto" title={lead.message}>
                      {lead.message}
                    </p>
                  </td>
                  <td className="px-3 py-2 align-middle"><LeadStatusBadge status={lead.status} /></td>
                  {showAssignment ? (
                    <td className="min-w-0 px-3 py-2 align-middle">
                      <AssignmentValue lead={lead} />
                    </td>
                  ) : null}
                  <td className="min-w-0 px-3 py-2 align-middle">
                    <span className="block truncate text-xs font-[620] text-[#567176]">
                      {t(leadSourceLabelKey(lead.source) as never)}
                    </span>
                  </td>
                  <td className="px-3 py-2 align-middle">
                    <LeadDate createdAt={lead.createdAt} locale={locale} />
                  </td>
                  <td className="px-2 py-2 text-end align-middle">
                    <Link
                      aria-label={`${t("openRequest")}: ${lead.contactName}`}
                      className="inline-grid size-9 touch-manipulation place-items-center rounded-lg text-[#60777b] no-underline transition-colors hover:bg-[#eaf8f4] hover:text-[#087f78] focus-visible:outline-3 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
                      href={href}
                    >
                      <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LeadMobileList({
  leads,
  locale,
  showAssignment,
  buildDetailHref,
}: {
  leads: readonly InboxLead[];
  locale: string;
  showAssignment: boolean;
  buildDetailHref: (leadId: string) => string;
}) {
  const t = useTranslations("leadsInbox");
  return (
    <ul className="grid list-none gap-2 p-0 min-[760px]:hidden" data-lead-layout="mobile-cards">
      {leads.map((lead) => (
        <li key={lead.id}>
          <article className="min-w-0 rounded-xl border border-[#142d3214] bg-white p-3.5">
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  className="block truncate rounded-sm text-sm font-[720] text-[#1b3034] no-underline hover:text-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={buildDetailHref(lead.id)}
                >
                  {lead.contactName}
                </Link>
                <p className="mt-0.5 truncate text-xs text-[#60777b]" dir="auto">
                  {contactSummary(lead)}
                </p>
              </div>
              <LeadStatusBadge status={lead.status} />
            </div>
            <p className="mt-3 line-clamp-2 text-sm leading-5 text-[#405b60]" dir="auto">
              {lead.message}
            </p>
            {showAssignment ? (
              <div className="mt-3 border-t border-[#142d3214] pt-2.5">
                <p className="text-[0.65rem] font-[740] tracking-[0.08em] text-[#60777b] uppercase">
                  {t("assignedToLabel")}
                </p>
                <AssignmentValue lead={lead} />
              </div>
            ) : null}
            <div className="mt-3 flex min-w-0 items-end justify-between gap-3">
              <p className="min-w-0 text-[0.72rem] leading-5 text-[#60777b]">
                <span className="block truncate">{t(leadSourceLabelKey(lead.source) as never)}</span>
                <LeadDate createdAt={lead.createdAt} locale={locale} mobile />
              </p>
              <Link
                className="inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-1.5 rounded-lg border border-[#087f7830] bg-[#f1faf7] px-3 text-xs font-[740] text-[#09645f] no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                href={buildDetailHref(lead.id)}
              >
                {t("openRequest")}
                <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={15} />
              </Link>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

function AssignmentValue({ lead }: { lead: InboxLead }) {
  const t = useTranslations("leadsInbox");
  const provider = useTranslations("provider");
  if (!("assignment" in lead) || lead.assignment === null) {
    return <span className="block truncate text-xs font-[650] text-[#60777b]">{t("unassigned")}</span>;
  }
  return (
    <span className="block truncate text-xs font-[650] text-[#405b60]">
      {lead.assignment.assignee.displayName}
      <span className="font-normal text-[#60777b]"> · {provider(`role.${lead.assignment.assignee.role}`)}</span>
    </span>
  );
}

function LeadDate({
  createdAt,
  locale,
  mobile = false,
}: {
  createdAt: number;
  locale: string;
  mobile?: boolean;
}) {
  return (
    <time
      className="block whitespace-nowrap text-[0.72rem] leading-5 text-[#60777b] tabular-nums"
      dateTime={new Date(createdAt).toISOString()}
    >
      <span className="block">
        {formatDate(createdAt, locale, {
          day: "numeric",
          month: "short",
          ...(mobile ? {} : { year: "numeric" as const }),
          timeZone: "Africa/Casablanca",
        })}
      </span>
      <span>{formatTime(createdAt, locale, {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Casablanca",
      })}</span>
    </time>
  );
}

function InboxLoading() {
  const t = useTranslations("leadsInbox");
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="overflow-hidden rounded-xl border border-[#142d3214] bg-white"
      role="status"
    >
      <span className="sr-only">{t("loading")}</span>
      {Array.from({ length: 5 }, (_, index) => (
        <div className="flex h-14 items-center gap-4 border-b border-[#142d3214] px-4 last:border-b-0" key={index}>
          <span className="h-3 w-28 animate-pulse rounded bg-[#e8eeec] motion-reduce:animate-none" />
          <span className="h-3 flex-1 animate-pulse rounded bg-[#eef2f1] motion-reduce:animate-none" />
          <span className="h-6 w-20 animate-pulse rounded-lg bg-[#e8eeec] motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

function InboxEmpty({ title, description }: { title: string; description: string }) {
  return (
    <section className="grid min-h-52 place-items-center rounded-xl border border-dashed border-[#142d3229] bg-white px-5 py-10 text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-10 place-items-center rounded-lg bg-[#eef6f3] text-[#087f78]">
          <Inbox aria-hidden="true" size={19} />
        </span>
        <h2 className="mt-3 text-base font-[740] text-[#1b3034]">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-[#60777b]">{description}</p>
      </div>
    </section>
  );
}
