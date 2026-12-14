"use client";

import { ArrowLeft, ArrowUpRight, CalendarDays, Mail, MessageCircle, MessageSquare, Phone, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ComponentType, ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadAssigneeName, LeadAssignment } from "@/components/workspace/leads/lead-assignment";
import { LeadActivityTimeline } from "@/components/workspace/leads/lead-activity-timeline";
import { LeadEquipmentCard } from "@/components/workspace/leads/lead-equipment";
import { LeadFollowUps } from "@/components/workspace/leads/lead-follow-ups";
import { LeadNotes } from "@/components/workspace/leads/lead-notes";
import { LeadQuickReplies } from "@/components/workspace/leads/lead-quick-replies";
import { LeadSpamBadge, LeadSpamControl } from "@/components/workspace/leads/lead-spam-control";
import { LeadStatusControl } from "@/components/workspace/leads/lead-status-control";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { countryConfig } from "@/config/country";
import type { LeadDto, LeadProviderRef } from "@/convex/leads/validators";
import { leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { whatsappLink } from "@/lib/phone";

export function LeadDetailView({
  backHref,
  canAssign,
  lead,
  provider,
}: {
  backHref: string;
  canAssign: boolean;
  lead: LeadDto;
  provider: LeadProviderRef;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const context = [
    lead.context.service
      ? { label: t("service"), value: lead.context.service.name }
      : null,
    lead.context.city
      ? { label: t("city"), value: lead.context.city.name }
      : null,
  ].filter((item): item is { label: string; value: string } =>
    Boolean(item?.value),
  );
  const emailHref = lead.contactEmail
    ? `mailto:${encodeURIComponent(lead.contactEmail).replace("%40", "@")}`
    : undefined;
  const phoneHref = lead.contactPhone && /^\+?[\d\s().-]+$/.test(lead.contactPhone) && /\d/.test(lead.contactPhone)
    ? `tel:${lead.contactPhone.replace(/[^\d+]/g, "")}`
    : undefined;
  // Phones are stored in E.164, so a WhatsApp reply needs no reformatting (S10).
  const whatsappHref = lead.contactPhone ? whatsappLink(lead.contactPhone) ?? undefined : undefined;

  return (
    <div className="@container/lead grid w-full min-w-0 gap-5 pb-10">
      <Link
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md px-2 text-sm font-semibold text-[#09645f] transition-colors hover:bg-[#e6f0ec] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
        href={backHref}
      >
        <ArrowLeft aria-hidden="true" className="size-4 shrink-0 rtl:-scale-x-100" />
        {t("backToLeads")}
      </Link>

      <Card className="border-[#d1e2da] bg-linear-to-br from-[#e8f3ed] via-[#f5faf7] to-white">
        <header className="flex flex-col gap-5 p-5 @2xl/lead:flex-row @2xl/lead:items-center @2xl/lead:justify-between @2xl/lead:px-7 @2xl/lead:py-6">
          <div className="flex min-w-0 items-start gap-3.5 @2xl/lead:gap-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#173d39] text-[#e1f5eb] @2xl/lead:size-14">
              <UserRound aria-hidden="true" className="size-5 @2xl/lead:size-6" />
            </span>
            <div className="grid min-w-0 gap-2">
              <bdi className="text-sm font-semibold wrap-anywhere text-[#35645b]">{lead.provider.displayName}</bdi>
              <h1 className="text-3xl leading-tight font-semibold wrap-anywhere text-[#142d32] @2xl/lead:text-[2.65rem]">
                <bdi>{lead.contactName}</bdi>
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#42625e]">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                  <span className="sr-only">{t("received")}</span>
                  <time dateTime={new Date(lead.createdAt).toISOString()}>
                    <bdi>{formatDate(lead.createdAt, locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: countryConfig.timeZone,
                    })}</bdi>
                  </time>
                </span>
                <Badge className="border-[#cde0d6] bg-white/85 px-2.5 py-1.5 text-[#365e55]">
                  {t(leadSourceLabelKey(lead.source) as never)}
                </Badge>
                <LeadSpamBadge spam={lead.spam} />
              </div>
            </div>
          </div>
          <div className="min-w-0 @2xl/lead:w-52 @2xl/lead:shrink-0">
            <LeadStatusControl key={lead.id} lead={lead} provider={provider} />
          </div>
        </header>
      </Card>

      <div className="grid min-w-0 items-start gap-5 @4xl/lead:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)]">
        <div className="grid min-w-0 gap-5">
          <LeadDetailCard icon={MessageSquare} title={t("request")}>
            <div className="rounded-xl border-s-2 border-[#85b5a7] bg-[#f3f8f5] px-4 py-4 @2xl/lead:px-5">
              <p className="max-w-prose text-base leading-7 whitespace-pre-wrap wrap-anywhere text-[#29464b]" dir="auto">
                {lead.message}
              </p>
            </div>
          </LeadDetailCard>
          <LeadEquipmentCard lead={lead} />
          <LeadQuickReplies key={`quick-replies-${lead.id}`} lead={lead} />
          <LeadSpamControl key={`spam-${lead.id}`} lead={lead} provider={provider} />
          <LeadFollowUps key={`follow-ups-${lead.id}`} leadId={lead.id} nextFollowUpId={lead.nextFollowUp?.id} provider={provider} />
          <LeadNotes key={`notes-${lead.id}`} leadId={lead.id} provider={provider} />
        </div>
        <div className="grid min-w-0 gap-5">
          <LeadDetailCard icon={UserRound} title={t("contact")}>
            <dl className="grid gap-4">
              <DetailRow href={emailHref} icon={Mail} label={t("email")} value={lead.contactEmail} />
              <DetailRow href={phoneHref} icon={Phone} label={t("phone")} value={lead.contactPhone} />
              {whatsappHref && (
                <DetailRow external href={whatsappHref} icon={MessageCircle} label={t("whatsapp")} value={lead.contactPhone} />
              )}
            </dl>
            {context.length > 0 && (
              <div className="mt-5 border-t border-[#e1eae5] pt-4">
                <h3 className="mb-3 text-sm font-semibold text-[#29464b]">{t("attribution")}</h3>
                <dl className="grid gap-3">
                  {context.map((item) => <DetailRow key={item.label} label={item.label} value={item.value} />)}
                </dl>
              </div>
            )}
          </LeadDetailCard>
          {canAssign ? (
            <LeadAssignment
              assignment={lead.assignment}
              key={`assignment-${lead.id}`}
              leadId={lead.id}
              provider={provider}
            />
          ) : (provider.kind === "company" || lead.assignment?.assignee) && (
            // Company Sales members, or a Professional whose team has shrunk, see the assignee read-only.
            <LeadDetailCard icon={UserRound} title={t("assignment.title")}>
              <dl>
                <dt className="text-xs font-semibold text-[#50676b]">{t("assignment.assignee")}</dt>
                <dd className="mt-1 text-sm text-[#142d32]"><LeadAssigneeName assignment={lead.assignment} /></dd>
              </dl>
            </LeadDetailCard>
          )}
          <LeadActivityTimeline key={`activity-${lead.id}`} leadCreatedAt={lead.createdAt} leadId={lead.id} provider={provider} />
        </div>
      </div>
    </div>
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

function DetailRow({ external = false, href, icon: Icon, label, value }: {
  external?: boolean;
  href?: string | undefined;
  icon?: ComponentType<{ className: string; "aria-hidden": true }>;
  label: string;
  value: string | null;
}) {
  const t = useTranslations("leadsInbox");
  return (
    <div className={Icon ? "relative min-h-9 min-w-0 ps-12" : "min-w-0"}>
      <dt className="text-xs font-semibold text-[#50676b]">
        {Icon && (
          <span className="absolute start-0 top-0 grid size-9 place-items-center rounded-lg bg-[#eff6f2] text-[#34675d]">
            <Icon aria-hidden={true} className="size-4" />
          </span>
        )}
        {label}
      </dt>
      <dd className="mt-1 text-sm wrap-anywhere text-[#142d32]">
        {href ? (
          <a className="rounded-sm font-semibold text-[#09645f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]" href={href} {...(external ? { rel: "noopener noreferrer", target: "_blank" } : {})}>
            <bdi>{value}</bdi> <ArrowUpRight aria-hidden="true" className="inline size-3.5 align-text-bottom rtl:-scale-x-100" />
          </a>
        ) : <bdi>{value ?? t("noContactValue")}</bdi>}
      </dd>
    </div>
  );
}
