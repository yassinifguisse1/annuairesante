"use client";

import { ArrowLeft, ClipboardList, Info, MessageSquare, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ComponentType, ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { LeadDto } from "@/convex/leads/validators";
import { leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate, formatTime } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function LeadDetailView({
  backHref,
  lead,
}: {
  backHref: string;
  lead: LeadDto;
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
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <DashboardHeading title={lead.contactName} type={lead.provider.displayName} />
          <LeadStatusBadge status={lead.status} />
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
                      timeZone: "Africa/Casablanca",
                    })} ·{" "}
                    {formatTime(lead.createdAt, locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Casablanca",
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
