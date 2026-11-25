"use client";

import { usePaginatedQuery } from "convex/react";
import { ArrowLeft, ArrowRight, ClipboardList, History, Info, MessageSquare, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ComponentType, ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { CompanyLeadAssignment } from "@/components/workspace/leads/company-lead-assignment";
import { LeadFollowUps } from "@/components/workspace/leads/lead-follow-ups";
import { LeadNotes } from "@/components/workspace/leads/lead-notes";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { LeadStatusControl } from "@/components/workspace/leads/lead-status-control";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadDto, LeadProviderRef } from "@/convex/leads/validators";
import { leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate, formatTime } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function LeadDetailView({
  backHref,
  lead,
  provider,
}: {
  backHref: string;
  lead: LeadDto;
  provider: LeadProviderRef;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const context = [
    lead.context.service
      ? { label: t("service"), value: lead.context.service.name }
      : null,
    lead.context.equipmentType
      ? { label: t("equipment"), value: lead.context.equipmentType.name }
      : null,
    lead.context.city
      ? { label: t("city"), value: lead.context.city.name }
      : null,
  ].filter((item): item is { label: string; value: string } =>
    Boolean(item?.value),
  );

  return (
    <div className="grid w-full min-w-0 gap-5">
      <div className="grid justify-items-start gap-3">
        <Link
          className={cn(secondaryButtonClassName, "rounded-lg px-3.5 text-[#09645f]")}
          href={backHref}
        >
          <ArrowLeft aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
          {t("backToLeads")}
        </Link>
        <div className="grid w-full items-start justify-between gap-4 sm:flex">
          <DashboardHeading title={lead.contactName} type={lead.provider.displayName} />
          <LeadStatusControl lead={lead} provider={provider} />
        </div>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <LeadDetailCard icon={MessageSquare} title={t("request")}>
          <p
            className="max-w-prose text-[0.95rem] leading-7 whitespace-pre-wrap wrap-anywhere text-[#29464b]"
            dir="auto"
          >
            {lead.message}
          </p>
        </LeadDetailCard>

        <div className="grid content-start gap-5">
          {provider.kind === "company" && (
            <CompanyLeadAssignment
              assignment={lead.assignment}
              companyId={provider.id}
              key={lead.id}
              leadId={lead.id}
            />
          )}

          <LeadDetailCard icon={UserRound} title={t("contact")}>
            <dl className="grid gap-4 text-sm">
              <DetailRow label={t("email")} value={lead.contactEmail} />
              <DetailRow label={t("phone")} value={lead.contactPhone} />
            </dl>
          </LeadDetailCard>

          <LeadDetailCard icon={Info} title={t("lead")}>
            <dl className="grid gap-4 text-sm">
              <div>
                <dt className="font-semibold text-[#567176]">{t("received")}</dt>
                <dd className="mt-1 text-[#171d1f]">
                  <time dateTime={new Date(lead.createdAt).toISOString()}>
                    {formatDate(lead.createdAt, locale, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: countryConfig.timeZone,
                    })} ·{" "}
                    {formatTime(lead.createdAt, locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: countryConfig.timeZone,
                    })}
                  </time>
                </dd>
              </div>
              <DetailRow
                label={t("sourceLabel")}
                value={t(leadSourceLabelKey(lead.source) as never)}
              />
            </dl>
          </LeadDetailCard>

          {context.length > 0 ? (
            <LeadDetailCard icon={ClipboardList} title={t("attribution")}>
              <dl className="grid gap-4 text-sm">
                {context.map((item) => (
                  <DetailRow key={item.label} label={item.label} value={item.value} />
                ))}
              </dl>
            </LeadDetailCard>
          ) : null}
        </div>
      </div>
      <LeadFollowUps key={`follow-ups-${lead.id}`} leadId={lead.id} provider={provider} />
      <LeadNotes key={lead.id} leadId={lead.id} provider={provider} />
      <LeadStatusHistory leadId={lead.id} provider={provider} />
    </div>
  );
}

function LeadStatusHistory({ leadId, provider }: { leadId: Id<"leads">; provider: LeadProviderRef }) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const historyPageSize = 10;
  const history = usePaginatedQuery(
    api.leads.queries.getLeadStatusHistory,
    { leadId, provider },
    { initialNumItems: historyPageSize },
  );
  const loading = history.status === "LoadingFirstPage" || history.status === "LoadingMore";

  return (
    <LeadDetailCard icon={History} title={t("statusHistory")}>
      {history.status === "LoadingFirstPage" && (
        <output className="text-sm text-[#50676b]">{t("loadingHistory")}</output>
      )}
      {history.status === "Exhausted" && history.results.length === 0 && (
        <p className="text-sm text-[#50676b]">{t("emptyHistory")}</p>
      )}
      {history.results.length > 0 && (
        <ol className="divide-y divide-[#dce6e3]">
          {history.results.map((entry) => (
            <li className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3 first:pt-0" key={entry.id}>
              <div className="flex flex-wrap items-center gap-2">
                <span aria-hidden="true" className="flex flex-wrap items-center gap-2">
                  <LeadStatusBadge status={entry.previousStatus} />
                  <ArrowRight className="text-[#567176] rtl:rotate-180" size={14} />
                  <LeadStatusBadge status={entry.status} />
                </span>
                <span className="sr-only">
                  {t("statusTransition", {
                    before: t(`status.${entry.previousStatus}`),
                    after: t(`status.${entry.status}`),
                  })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#50676b]">
                <span>
                  {t.rich("statusChangedBy", {
                    actor: (name) => <bdi className="font-semibold text-[#29464b]">{name}</bdi>,
                    name: entry.actorDisplayName,
                  })}
                </span>
                <time dateTime={new Date(entry.createdAt).toISOString()}>
                  {formatDate(entry.createdAt, locale, {
                    dateStyle: "medium",
                    timeStyle: "medium",
                    timeZone: countryConfig.timeZone,
                  })}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
      {(history.status === "CanLoadMore" || history.status === "LoadingMore") && (
        <button
          className={cn(secondaryButtonClassName, "mt-2 rounded-lg")}
          disabled={loading}
          onClick={() => history.loadMore(historyPageSize)}
          type="button"
        >
          {t(loading ? "loadingMore" : "loadMore")}
        </button>
      )}
    </LeadDetailCard>
  );
}

function LeadDetailCard({ icon: Icon, title, children }: {
  icon: ComponentType<{ size: number; "aria-hidden": true }>;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><Icon aria-hidden={true} size={18} /></span>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  const t = useTranslations("leadsInbox");
  return (
    <div>
      <dt className="font-semibold text-[#567176]">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-[#171d1f]" dir="auto">
        {value ?? t("noContactValue")}
      </dd>
    </div>
  );
}
