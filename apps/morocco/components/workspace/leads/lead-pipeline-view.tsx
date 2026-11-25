"use client";

import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LeadAssigneeName } from "@/components/workspace/leads/company-lead-assignment";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { LeadStatusControl } from "@/components/workspace/leads/lead-status-control";
import { useProviderLeadPage } from "@/components/workspace/leads/use-provider-lead-page";
import { countryConfig } from "@/config/country";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import { LEAD_STATUS_KEYS, type LeadStatusFilter } from "@/domain/lead-display";
import { formatDate, formatNumber } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const PIPELINE_PAGE_SIZE = 6;
type StageCount = { count: number; capped: boolean };

export function LeadPipelineView({
  buildDetailHref,
  counts,
  provider,
  search,
  statusFilter,
}: {
  buildDetailHref: (leadId: string) => string;
  counts: Readonly<Record<LeadStatus, StageCount>> | undefined;
  provider: LeadProviderRef;
  search: string | undefined;
  statusFilter: LeadStatusFilter;
}) {
  const t = useTranslations("leadsInbox");
  const [announcement, setAnnouncement] = useState("");
  const allStages = statusFilter === "all";
  const stages = allStages ? LEAD_STATUS_KEYS : [statusFilter];

  return (
    <div className="min-w-0">
      <output className="sr-only">{announcement}</output>
      <section
        aria-label={t("pipelineLabel")}
        className={cn(
          "grid min-w-0 gap-3 rounded-lg pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09645f]",
          allStages && "sm:snap-x sm:grid-flow-col sm:auto-cols-[minmax(12.75rem,1fr)] sm:overflow-x-auto sm:overscroll-x-contain",
        )}
        tabIndex={allStages ? 0 : undefined}
      >
        {stages.map((stage) => (
          <LeadPipelineStage
            buildDetailHref={buildDetailHref}
            count={counts?.[stage]}
            expanded={!allStages}
            key={stage}
            onMove={(name, status) => setAnnouncement(t("statusMoved", { name, status: t(`status.${status}`) }))}
            provider={provider}
            search={search}
            stage={stage}
          />
        ))}
      </section>
    </div>
  );
}

function LeadPipelineStage({
  buildDetailHref,
  count,
  expanded,
  onMove,
  provider,
  search,
  stage,
}: {
  buildDetailHref: (leadId: string) => string;
  count: StageCount | undefined;
  expanded: boolean;
  onMove: (name: string, status: LeadStatus) => void;
  provider: LeadProviderRef;
  search: string | undefined;
  stage: LeadStatus;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const { leads, onLoadMore, paginationStatus } = useProviderLeadPage(provider, stage, search, PIPELINE_PAGE_SIZE);
  const loading = paginationStatus === "LoadingFirstPage";
  const loadingMore = paginationStatus === "LoadingMore";
  const countLabel = count === undefined ? undefined : formatNumber(count.count, locale);

  function handleMove(name: string, status: LeadStatus) {
    onMove(name, status);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    });
  }

  return (
    <section
      aria-labelledby={headingId}
      className="grid min-w-0 snap-start content-start rounded-xl border border-[#dce6e3] bg-[#f2f7f4]"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#dce6e3] px-3 py-3">
        <h2
          className="rounded-full focus:outline-2 focus:outline-offset-2 focus:outline-[#09645f]"
          id={headingId}
          ref={heading}
          tabIndex={-1}
        >
          <LeadStatusBadge status={stage} />
        </h2>
        {countLabel !== undefined && (
          <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold tabular-nums text-[#345459]">
            <bdi>{count?.capped ? t("cappedCount", { count: countLabel }) : countLabel}</bdi>
          </span>
        )}
      </div>

      <div className="grid min-w-0 gap-2 p-2.5" aria-busy={loading || undefined}>
        {loading ? (
          <output className="px-2 py-4 text-center text-sm text-[#50676b]">{t("loading")}</output>
        ) : leads.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#bed1c8] px-3 py-5 text-center text-sm text-[#50676b]">
            {t("emptyStage")}
          </p>
        ) : (
          <ul className={cn("grid min-w-0 gap-2", expanded && "md:grid-cols-2 lg:grid-cols-3")}>
            {leads.map((lead) => (
              <li key={lead.id} className="min-w-0">
                <PipelineLeadCard
                  href={buildDetailHref(lead.id)}
                  lead={lead}
                  onUpdated={(status) => handleMove(lead.contactName, status)}
                  provider={provider}
                />
              </li>
            ))}
          </ul>
        )}

        {(paginationStatus === "CanLoadMore" || loadingMore) && (
          <Button
            className="w-full"
            disabled={loadingMore}
            onClick={onLoadMore}
            variant="outline"
          >
            {t(loadingMore ? "loadingMore" : "loadMore")}
          </Button>
        )}
      </div>
    </section>
  );
}

function PipelineLeadCard({
  href,
  lead,
  onUpdated,
  provider,
}: {
  href: string;
  lead: LeadDto;
  onUpdated: (status: LeadStatus) => void;
  provider: LeadProviderRef;
}) {
  const locale = useLocale();
  const t = useTranslations("leadsInbox");

  return (
    <Card className="h-full rounded-lg">
      <CardContent className="grid min-w-0 gap-2 px-3 py-2">
        <Link
          className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-md font-semibold text-[#174940] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
          href={href}
          prefetch={false}
        >
          <bdi className="line-clamp-2 min-w-0 wrap-anywhere">{lead.contactName}</bdi>
          <ChevronRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
        </Link>
        <p className="line-clamp-2 min-w-0 text-sm leading-relaxed wrap-anywhere text-[#50676b]" dir="auto">{lead.message}</p>
        <time
          className="text-xs tabular-nums text-[#50676b]"
          dateTime={new Date(lead.createdAt).toISOString()}
          title={t("received")}
        >
          <bdi>{formatDate(lead.createdAt, locale, { dateStyle: "medium", timeZone: countryConfig.timeZone })}</bdi>
        </time>
        {provider.kind === "company" && (
          <p className="text-xs leading-relaxed text-[#50676b]">
            <span className="font-semibold">{t("assignment.assignee")}</span>{" · "}
            <LeadAssigneeName assignment={lead.assignment} />
          </p>
        )}
        <div className="border-t border-[#e4ede8] pt-2">
          <LeadStatusControl compact lead={lead} onUpdated={onUpdated} provider={provider} />
        </div>
      </CardContent>
    </Card>
  );
}
