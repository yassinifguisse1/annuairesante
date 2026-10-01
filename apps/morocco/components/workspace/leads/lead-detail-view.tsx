"use client";

import { useQuery } from "convex/react";
import { ArrowLeft, CalendarClock, Mail, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import {
  LeadStatusControl,
  type LeadStatusTarget,
} from "@/components/workspace/leads/lead-status-control";
import { cardClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { LeadFollowUpDto } from "@/convex/leads/crmValidators";
import type { LeadDto } from "@/convex/leads/validators";
import { leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate, formatTime } from "@/i18n/format";
import { Link } from "@/i18n/navigation";

export function LeadDetailView({
  assignmentPanel,
  backHref,
  crmSections,
  lead,
  target,
}: {
  assignmentPanel?: ReactNode;
  backHref: string;
  crmSections?: ReactNode;
  lead: LeadDto;
  target: LeadStatusTarget;
}) {
  const t = useTranslations("leadsInbox");
  const crm = useTranslations("leadCrm");
  const locale = useLocale();
  const professionalNextFollowUp = useQuery(
    api.leads.crmQueries.getProfessionalNextLeadFollowUp,
    target.type === "professional"
      ? { professionalId: target.professionalId, leadId: lead.id }
      : "skip",
  );
  const companyNextFollowUp = useQuery(
    api.leads.crmQueries.getCompanyNextLeadFollowUp,
    target.type === "company"
      ? { companyId: target.companyId, leadId: lead.id }
      : "skip",
  );
  const nextFollowUp =
    target.type === "professional"
      ? professionalNextFollowUp
      : companyNextFollowUp;
  const source = t(leadSourceLabelKey(lead.source) as never);
  const received = formatLeadDateTime(lead.createdAt, locale);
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
    <div className="mx-auto w-full " data-lead-detail-layout="responsive">
      <Link
        className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-lg text-sm font-bold text-[#09645f] no-underline transition-colors hover:text-[#064e4a] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
        href={backHref}
      >
        <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100" size={16} />
        {t("backToLeads")}
      </Link>

      <header className="mt-3 border-b border-[#142d3214] pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0">
            <h1
              className="text-pretty break-words font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.8rem,4vw,2.55rem)] font-medium tracking-[-0.04em] text-[#171d1f]"
              dir="auto"
            >
              {lead.contactName}
            </h1>
          </div>
          <LeadStatusBadge status={lead.status} />
        </div>
        <p className="mt-1 text-sm font-medium text-[#567176]">
          {t("fromSource", { source })}
        </p>

        <address
          aria-label={t("contactSummary")}
          className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm not-italic"
        >
          {lead.contactEmail ? (
            <a
              className="inline-flex min-h-11 touch-manipulation items-center gap-2 break-all font-semibold text-[#29464b] underline decoration-[#087f7859] underline-offset-4 transition-colors hover:text-[#087f78] focus-visible:rounded-md focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
              dir="ltr"
              href={`mailto:${lead.contactEmail}`}
            >
              <Mail aria-hidden="true" className="shrink-0 text-[#087f78]" size={17} />
              {lead.contactEmail}
            </a>
          ) : null}
          {lead.contactPhone ? (
            <a
              className="inline-flex min-h-11 touch-manipulation items-center gap-2 font-semibold text-[#29464b] underline decoration-[#087f7859] underline-offset-4 transition-colors hover:text-[#087f78] focus-visible:rounded-md focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
              dir="ltr"
              href={`tel:${lead.contactPhone}`}
            >
              <Phone aria-hidden="true" className="shrink-0 text-[#087f78]" size={17} />
              {lead.contactPhone}
            </a>
          ) : null}
          {!lead.contactEmail && !lead.contactPhone ? (
            <span className="inline-flex min-h-11 items-center text-[#567176]">
              {t("noContactValue")}
            </span>
          ) : null}
        </address>

        <p className="mt-1 text-xs font-medium text-[#567176]">
          {t("receivedContext", { date: received })}
        </p>
      </header>

      <main className="mt-5 grid min-w-0 gap-5 min-[1024px]:grid-cols-[minmax(0,1.9fr)_minmax(18rem,0.82fr)] min-[1024px]:items-start">
          <section className={`${cardClassName} min-[1024px]:col-start-1`} aria-labelledby="lead-request-heading">
            <h2 className={sectionLabelClassName} id="lead-request-heading">
              {t("request")}
            </h2>
            <p
              className="mt-3 max-w-[75ch] whitespace-pre-wrap break-words text-[0.95rem] leading-7 text-[#29464b]"
              dir="auto"
            >
              {lead.message}
            </p>
          </section>

        <aside
          aria-label={t("crmSidebar")}
          className="min-w-0 min-[1024px]:sticky min-[1024px]:top-24 min-[1024px]:col-start-2 min-[1024px]:row-start-1 min-[1024px]:row-span-[20]"
        >
          <div className="overflow-hidden rounded-xl border border-[#142d3214] bg-white shadow-[0_12px_30px_rgba(35,65,67,0.06)]">
            <section className="p-4 min-[640px]:p-5" aria-labelledby="lead-crm-heading">
              <div className="flex items-center justify-between gap-3">
                <h2 className={sectionLabelClassName} id="lead-crm-heading">
                  {t("statusLabel")}
                </h2>
                <LeadStatusBadge status={lead.status} />
              </div>
              <div className="mt-3">
                <LeadStatusControl
                  compact
                  currentStatus={lead.status}
                  expectedUpdatedAt={lead.updatedAt}
                  leadId={lead.id}
                  target={target}
                />
              </div>
            </section>

            {assignmentPanel}

            <section
              className="border-t border-[#142d3214] p-4 min-[640px]:p-5"
              aria-labelledby="next-follow-up-heading"
            >
              <h2 className={sectionLabelClassName} id="next-follow-up-heading">
                {crm("followUps.next")}
              </h2>
              <NextFollowUpSummary followUp={nextFollowUp} />
            </section>

            <section
              className="border-t border-[#142d3214] p-4 min-[640px]:p-5"
              aria-labelledby="lead-details-heading"
            >
              <h2 className={sectionLabelClassName} id="lead-details-heading">
                {t("detailTitle")}
              </h2>
              <dl className="mt-3 grid gap-4 text-sm">
                <DetailRow label={t("sourceLabel")} value={source} />
                <div>
                  <dt className="font-semibold text-[#567176]">{t("received")}</dt>
                  <dd className="mt-1 font-medium text-[#29464b]">
                    <time dateTime={new Date(lead.createdAt).toISOString()}>
                      {received}
                    </time>
                  </dd>
                </div>
                {context.map((item) => (
                  <DetailRow key={item.label} label={item.label} value={item.value} />
                ))}
              </dl>
            </section>
          </div>
        </aside>

        <div className="grid min-w-0 gap-5 min-[1024px]:col-start-1">
          {crmSections}
        </div>
      </main>
    </div>
  );
}

function NextFollowUpSummary({
  followUp,
}: {
  followUp: LeadFollowUpDto | null | undefined;
}) {
  const crm = useTranslations("leadCrm");
  const locale = useLocale();

  if (followUp === undefined) {
    return (
      <div aria-busy="true" className="mt-3 grid gap-2" role="status">
        <span className="h-4 w-32 animate-pulse rounded bg-[#e8efed] motion-reduce:animate-none" />
        <span className="h-3 w-24 animate-pulse rounded bg-[#edf2f0] motion-reduce:animate-none" />
        <span className="sr-only">{crm("common.loading")}</span>
      </div>
    );
  }

  if (followUp === null) {
    return (
      <div className="mt-3">
        <p className="text-sm text-[#567176]">{crm("followUps.noNext")}</p>
        <a
          className="mt-2 inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-lg text-sm font-bold text-[#087f78] underline decoration-[#087f7859] underline-offset-4 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href="#lead-follow-ups-heading"
        >
          <CalendarClock aria-hidden="true" size={16} />
          {crm("followUps.schedule")}
        </a>
      </div>
    );
  }

  return (
    <div className="mt-3">
      <p className="text-base font-[740] text-[#171d1f]">
        <time dateTime={new Date(followUp.dueAt).toISOString()}>
          {formatDate(followUp.dueAt, locale, {
            day: "numeric",
            month: "short",
            timeZone: "Africa/Casablanca",
          })}
          <span className="mx-1.5 text-[#9aacab]">·</span>
          {formatTime(followUp.dueAt, locale, {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Africa/Casablanca",
          })}
        </time>
      </p>
      {followUp.description ? (
        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#567176]" dir="auto">
          {followUp.description}
        </p>
      ) : null}
      <a
        className="mt-2 inline-flex min-h-11 touch-manipulation items-center text-sm font-bold text-[#087f78] underline decoration-[#087f7859] underline-offset-4 hover:text-[#09645f] focus-visible:rounded-md focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href="#lead-follow-ups-heading"
      >
        {crm("followUps.manage")}
      </a>
    </div>
  );
}

const sectionLabelClassName =
  "text-[0.7rem] font-[760] tracking-[0.09em] text-[#567176] uppercase";

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-semibold text-[#567176]">{label}</dt>
      <dd className="mt-1 break-words font-medium text-[#29464b]" dir="auto">
        {value}
      </dd>
    </div>
  );
}

function formatLeadDateTime(timestamp: number, locale: string) {
  return `${formatDate(timestamp, locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Casablanca",
  })} · ${formatTime(timestamp, locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Casablanca",
  })}`;
}
