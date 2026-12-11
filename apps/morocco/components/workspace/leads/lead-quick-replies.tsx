"use client";

import { ArrowUpRight, Check, Copy, Mail, MessageCircle, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import type { LeadDto } from "@/convex/leads/validators";
import { isSupportedLocale } from "@/i18n/locales";
import {
  buildMailtoTemplateUrl,
  buildWhatsAppTemplateUrl,
  LEAD_REPLY_TEMPLATE_IDS,
  renderLeadReplyTemplate,
  type LeadReplyTemplateId,
} from "@/lib/lead-templates";
import { cn } from "@/lib/utils";

const actionLinkClassName =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#becfc9] bg-white px-4 py-2 text-sm font-semibold text-[#174940] transition-colors hover:bg-[#edf6f1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]";

export function LeadQuickReplies({
  lead,
}: {
  lead: Pick<LeadDto, "contactName" | "contactEmail" | "contactPhone" | "provider">;
}) {
  const t = useTranslations("leadsInbox.quickReplies");
  const rawLocale = useLocale();
  const locale = isSupportedLocale(rawLocale) ? rawLocale : "fr";

  const params = {
    contactName: lead.contactName,
    providerName: lead.provider.displayName,
  };

  const [selectedId, setSelectedId] = useState<LeadReplyTemplateId>(
    LEAD_REPLY_TEMPLATE_IDS[0],
  );
  const initialTemplate = renderLeadReplyTemplate(
    LEAD_REPLY_TEMPLATE_IDS[0],
    locale,
    params,
  );
  const [subject, setSubject] = useState(initialTemplate.subject);
  const [body, setBody] = useState(initialTemplate.body);
  const [copyFeedback, setCopyFeedback] = useState<{
    kind: "status" | "error";
    message: string;
  } | null>(null);

  const headingId = useId();
  const subjectId = useId();
  const bodyId = useId();

  function selectTemplate(id: LeadReplyTemplateId) {
    const rendered = renderLeadReplyTemplate(id, locale, params);
    setSelectedId(id);
    setSubject(rendered.subject);
    setBody(rendered.body);
    setCopyFeedback(null);
  }

  async function handleCopy() {
    setCopyFeedback(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(body);
      setCopyFeedback({ kind: "status", message: t("copied") });
    } catch {
      setCopyFeedback({ kind: "error", message: t("copyError") });
    }
  }

  const whatsappHref = lead.contactPhone
    ? buildWhatsAppTemplateUrl(lead.contactPhone, body)
    : null;
  const mailtoHref = lead.contactEmail
    ? buildMailtoTemplateUrl(lead.contactEmail, subject, body)
    : null;

  const inputClass = cn(fieldClassName, "min-h-11 rounded-lg bg-white px-3");

  return (
    <Card aria-labelledby={headingId} role="region">
      <CardHeader className="flex items-start gap-3">
        <span className={overviewIconClass}>
          <Send aria-hidden="true" size={18} />
        </span>
        <div className="grid gap-1">
          <CardTitle>
            <h2 id={headingId}>{t("title")}</h2>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div
          aria-label={t("templatesLabel")}
          className="flex flex-wrap gap-2"
          role="group"
        >
          {LEAD_REPLY_TEMPLATE_IDS.map((id) => {
            const active = selectedId === id;
            return (
              <button
                aria-pressed={active}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]",
                  active
                    ? "border-[#086d64] bg-[#e2f1eb] text-[#09645f]"
                    : "border-[#d4e2dc] bg-[#f7faf8] text-[#345459] hover:bg-[#edf5f1]",
                )}
                key={id}
                onClick={() => selectTemplate(id)}
                type="button"
              >
                {t(`templates.${id}`)}
              </button>
            );
          })}
        </div>

        {lead.contactEmail && (
          <div className="grid gap-1.5">
            <label
              className="text-sm font-semibold text-[#29464b]"
              htmlFor={subjectId}
            >
              {t("subjectLabel")}
            </label>
            <input
              className={inputClass}
              dir="auto"
              id={subjectId}
              onChange={(event) => {
                setSubject(event.currentTarget.value);
                setCopyFeedback(null);
              }}
              type="text"
              value={subject}
            />
          </div>
        )}

        <div className="grid gap-1.5">
          <label
            className="text-sm font-semibold text-[#29464b]"
            htmlFor={bodyId}
          >
            {t("bodyLabel")}
          </label>
          <textarea
            className={cn(inputClass, "min-h-32 resize-y py-2.5 leading-6")}
            dir="auto"
            id={bodyId}
            onChange={(event) => {
              setBody(event.currentTarget.value);
              setCopyFeedback(null);
            }}
            rows={5}
            value={body}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void handleCopy()} variant="outline">
            {copyFeedback?.kind === "status" ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {t("copy")}
          </Button>
          {whatsappHref && (
            <a
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#086d64] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#075c55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
              href={whatsappHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
              {t("openWhatsApp")}
              <ArrowUpRight
                aria-hidden="true"
                className="size-3.5 shrink-0 rtl:-scale-x-100"
              />
            </a>
          )}
          {mailtoHref && (
            <a className={actionLinkClassName} href={mailtoHref}>
              <Mail aria-hidden="true" className="size-4 shrink-0" />
              {t("openEmail")}
              <ArrowUpRight
                aria-hidden="true"
                className="size-3.5 shrink-0 rtl:-scale-x-100"
              />
            </a>
          )}
        </div>

        {copyFeedback && (
          <p
            className={cn(
              "text-sm font-semibold",
              copyFeedback.kind === "error"
                ? "text-[#9b2c2c]"
                : "text-[#09645f]",
            )}
            role={copyFeedback.kind === "error" ? "alert" : "status"}
          >
            {copyFeedback.message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
