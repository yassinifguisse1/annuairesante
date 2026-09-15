"use client";

import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import {
  cardClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import type { LeadDto } from "@/convex/leads/validators";
import {
  LEAD_STATUS_FILTERS,
  type LeadStatusFilter,
  leadSourceLabelKey,
} from "@/domain/lead-display";
import { formatDate, formatTime } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type LeadInboxViewProps = {
  providerName: string;
  statusFilter: LeadStatusFilter;
  buildFilterHref: (filter: LeadStatusFilter) => string;
  buildDetailHref: (leadId: string) => string;
  backHref: string;
  leads: readonly LeadDto[];
  paginationStatus:
    | "LoadingFirstPage"
    | "CanLoadMore"
    | "LoadingMore"
    | "Exhausted";
  onLoadMore: () => void;
};

function contactSummary(lead: LeadDto): string {
  return lead.contactEmail ?? lead.contactPhone ?? "";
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
  const loadingFirst = paginationStatus === "LoadingFirstPage";

  return (
    <div className="mx-auto grid w-full max-w-[64rem] gap-6">
      <div>
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-bold text-[#09645f] no-underline hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={backHref}
        >
          <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100" size={16} />
          {t("back")}
        </Link>
        <h1 className="mt-4 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.8rem,4vw,2.4rem)] font-medium tracking-[-0.04em] text-[#171d1f]">
          {t("heading")}
        </h1>
        <p className="mt-1 text-sm text-[#567176]">{providerName}</p>
        <p className="mt-1 text-sm text-[#567176]">{t("subtitle")}</p>
      </div>

      <nav aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
        {LEAD_STATUS_FILTERS.map((filter) => {
          const active = filter === statusFilter;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-3.5 text-[0.8rem] font-bold no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]",
                active
                  ? "border-[#087f78] bg-[#eefaf7] text-[#09645f]"
                  : "border-[#142d321c] text-[#29464b] hover:bg-[#eefaf7] hover:text-[#09645f]",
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
        <p className="text-sm text-[#567176]" role="status">
          {t("loading")}
        </p>
      ) : leads.length === 0 ? (
        <div className={`${cardClassName} text-center`}>
          <h2 className="text-lg font-[740] text-[#171d1f]">{t("emptyTitle")}</h2>
          <p className="mt-2 text-sm leading-6 text-[#567176]">
            {t("emptyDescription")}
          </p>
        </div>
      ) : (
        <ul className="grid list-none gap-3 p-0">
          {leads.map((lead) => (
            <li key={lead.id}>
              <Link
                className={`${cardClassName} block no-underline transition-colors hover:border-[#087f7859] hover:bg-[#f4fbf9] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]`}
                href={buildDetailHref(lead.id)}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#171d1f]">
                      {lead.contactName}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-[#567176]" dir="auto">
                      {contactSummary(lead)}
                    </p>
                  </div>
                  <LeadStatusBadge status={lead.status} />
                </div>
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#29464b]">
                  {lead.message}
                </p>
                <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[0.78rem] text-[#6b8185]">
                  <span>{t(leadSourceLabelKey(lead.source) as never)}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={new Date(lead.createdAt).toISOString()}>
                    {formatDate(lead.createdAt, locale, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "Africa/Casablanca",
                    })} ·{" "}
                    {formatTime(lead.createdAt, locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Casablanca",
                    })}
                  </time>
                  <span className="sr-only">{t("openRequest")}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore" ? (
        <button
          className={secondaryButtonClassName}
          aria-busy={paginationStatus === "LoadingMore" || undefined}
          disabled={paginationStatus === "LoadingMore"}
          onClick={onLoadMore}
          type="button"
        >
          {paginationStatus === "LoadingMore" ? t("loadingMore") : t("loadMore")}
        </button>
      ) : null}
    </div>
  );
}
