"use client";

import { useMutation, useQuery } from "convex/react";
import { ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { LeadDto, LeadProviderRef } from "@/convex/leads/validators";
import { formatDate } from "@/i18n/format";
import { MAXIMUM_SPAM_REASON_LENGTH } from "@/lib/lead-spam";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

export function LeadSpamBadge({ spam }: { spam: LeadDto["spam"] }) {
  const t = useTranslations("leadsInbox");
  if (spam.state !== "suspected" && spam.state !== "spam") return null;
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
      spam.state === "spam" ? "bg-[#fbe9e9] text-[#8a2323]" : "bg-[#fff4dc] text-[#7a4a00]",
    )}>
      <ShieldAlert aria-hidden="true" size={12} />{t(`spam.states.${spam.state}`)}
    </span>
  );
}

const errorKeys = {
  INVALID_SPAM_REASON: "spam.reasonTooLong",
  LEAD_NOT_FOUND: "notFoundDescription",
  FORBIDDEN: "accessDeniedDescription",
  COUNTRY_USER_INACTIVE: "accessDeniedDescription",
} as const;

/** Provider-side spam decision for one Lead, with an optional reason and the decision history. */
export function LeadSpamControl({ lead, provider }: { lead: LeadDto; provider: LeadProviderRef }) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const reasonId = useId();
  const setSpamState = useMutation(api.leads.spam.setLeadSpamState);
  const history = useQuery(api.leads.spam.getLeadSpamHistory, { provider, leadId: lead.id });
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const { state, signals } = lead.spam;

  async function decide(spam: boolean) {
    setPending(true);
    setError(null);
    setSaved(null);
    try {
      const trimmed = reason.trim();
      await setSpamState({ provider, leadId: lead.id, spam, ...(trimmed ? { reason: trimmed } : {}) });
      setReason("");
      setSaved(t(spam ? "spam.markedSpam" : "spam.markedNotSpam"));
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const key = code && Object.hasOwn(errorKeys, code) ? errorKeys[code as keyof typeof errorKeys] : "spam.error";
      setError(key === "spam.reasonTooLong" ? t(key, { max: MAXIMUM_SPAM_REASON_LENGTH }) : t(key));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card aria-labelledby={`${reasonId}-title`} role="region">
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><ShieldAlert aria-hidden="true" size={18} /></span>
        <div className="grid gap-1">
          <CardTitle><h2 id={`${reasonId}-title`}>{t("spam.title")}</h2></CardTitle>
          <CardDescription>{t(`spam.stateHelp.${state ?? "none"}`)}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3">
        {signals.length > 0 && (
          <ul aria-label={t("spam.signalsLabel")} className="flex flex-wrap gap-1.5">
            {signals.map((signal) => (
              <li className="rounded-full bg-[#fff4dc] px-2 py-0.5 text-xs font-semibold text-[#7a4a00]" key={signal}>{t(`spam.signals.${signal}`)}</li>
            ))}
          </ul>
        )}
        <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]" htmlFor={reasonId}>
          {t("spam.reason")}
          <textarea
            className={cn(fieldClassName, "min-h-16 py-2")}
            dir="auto"
            id={reasonId}
            maxLength={MAXIMUM_SPAM_REASON_LENGTH}
            onChange={(event) => setReason(event.currentTarget.value)}
            value={reason}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {state !== "spam" && (
            <Button className="bg-[#9b2c2c] hover:bg-[#7f2222]" disabled={pending} onClick={() => void decide(true)}>{t("spam.markSpam")}</Button>
          )}
          {(state === "spam" || state === "suspected") && (
            <Button disabled={pending} onClick={() => void decide(false)} variant="outline">{t("spam.markNotSpam")}</Button>
          )}
        </div>
        {saved && <p className="text-sm font-semibold text-[#09645f]" role="status">{saved}</p>}
        {error && <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">{error}</p>}
        {history !== undefined && history.length > 0 && (
          <ol aria-label={t("spam.historyLabel")} className="divide-y divide-[#dce6e3] border-t border-[#e1eae5]">
            {history.map(({ action, reason: note, actorDisplayName, createdAt }, index) => (
              <li className="grid gap-0.5 py-2.5 text-sm" key={`${createdAt}-${index}`}>
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{t(`spam.actions.${action}`)}{actorDisplayName ? ` · ${actorDisplayName}` : ""}</span>
                  <time className="text-[#50676b]" dateTime={new Date(createdAt).toISOString()}>
                    <bdi>{formatDate(createdAt, locale, { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone })}</bdi>
                  </time>
                </span>
                {note && <span className="break-words text-[#50676b]" dir="auto">{note}</span>}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
