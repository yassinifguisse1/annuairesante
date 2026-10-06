"use client";

import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { cardClassName } from "@/components/workspace/workspace-styles";
import type { LeadDto } from "@/convex/leads/validators";
import { leadSourceLabelKey } from "@/domain/lead-display";
import { formatDate, formatTime } from "@/i18n/format";
import { Link } from "@/i18n/navigation";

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
    <div className="mx-auto grid w-full max-w-[64rem] gap-6">
      <div>
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-bold text-[#09645f] no-underline hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={backHref}
        >
          <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100" size={16} />
          {t("backToLeads")}
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className="break-words font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.8rem,4vw,2.4rem)] font-medium tracking-[-0.04em] text-[#171d1f]"
              dir="auto"
            >
              {lead.contactName}
            </h1>
            <p className="mt-1 text-sm text-[#567176]">{lead.provider.displayName}</p>
          </div>
          <LeadStatusBadge status={lead.status} />
        </div>
      </div>

      <div className="grid gap-5 min-[760px]:grid-cols-[minmax(0,1fr)_19rem]">
        <section className={cardClassName} aria-labelledby="lead-request-heading">
          <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-request-heading">
            {t("request")}
          </h2>
          <p
            className="mt-4 whitespace-pre-wrap break-words text-[0.95rem] leading-7 text-[#29464b]"
            dir="auto"
          >
            {lead.message}
          </p>
        </section>

        <div className="grid content-start gap-5">
          <section className={cardClassName} aria-labelledby="lead-contact-heading">
            <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-contact-heading">
              {t("contact")}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm">
              <DetailRow label={t("email")} value={lead.contactEmail} />
              <DetailRow label={t("phone")} value={lead.contactPhone} />
            </dl>
          </section>

          <section className={cardClassName} aria-labelledby="lead-info-heading">
            <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-info-heading">
              {t("lead")}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm">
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
          </section>

          {context.length > 0 ? (
            <section className={cardClassName} aria-labelledby="lead-context-heading">
              <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-context-heading">
                {t("attribution")}
              </h2>
              <dl className="mt-4 grid gap-4 text-sm">
                {context.map((item) => (
                  <DetailRow key={item.label} label={item.label} value={item.value} />
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  const t = useTranslations("leadsInbox");
  return (
    <div>
      <dt className="font-semibold text-[#567176]">{label}</dt>
      <dd className="mt-1 break-all text-[#171d1f]" dir="auto">
        {value ?? t("noContactValue")}
      </dd>
    </div>
  );
}
