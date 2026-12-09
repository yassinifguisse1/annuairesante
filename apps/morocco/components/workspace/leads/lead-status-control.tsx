"use client";

import { ChevronDown, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { useLeadStatusUpdate } from "@/components/workspace/leads/use-lead-status-update";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import { LEAD_STATUS_KEYS } from "@/domain/lead-display";
import { getLocaleDirection } from "@/i18n/locales";
import { cn } from "@/lib/utils";

export function LeadStatusControl({
  provider,
  lead,
  compact = false,
  disabled = false,
  onUpdated,
}: {
  provider: LeadProviderRef;
  lead: Pick<LeadDto, "id" | "status" | "contactName">;
  compact?: boolean;
  disabled?: boolean;
  onUpdated?: (status: LeadStatus) => void;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const updateStatus = useLeadStatusUpdate(provider);
  const [pending, setPending] = useState<LeadStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);
  const select = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const errorId = `${inputId}-error`;

  async function changeStatus(status: LeadStatus) {
    if (disabled || saving.current || status === lead.status) return;
    saving.current = true;
    const control = compact ? select.current : trigger.current;
    const restoreFocus = !compact || document.activeElement === control;
    setError(null);
    setSaved(false);
    setPending(status);

    const failure = await updateStatus(lead, status);
    saving.current = false;
    setPending(null);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          control?.focus({ preventScroll: true });
        }
      });
    }

    if (failure) {
      setError(failure);
      return;
    }
    setSaved(true);
    onUpdated?.(status);
  }

  const Indicator = pending === null ? ChevronDown : LoaderCircle;

  return (
    <div aria-busy={pending !== null || undefined} className="grid min-w-0 gap-1.5">
      <label className={compact ? "sr-only" : "text-sm font-semibold text-[#345459]"} htmlFor={inputId} id={`${inputId}-label`}>
        {compact ? t("changeStatusFor", { name: lead.contactName }) : t("changeStatus")}
      </label>
      {compact ? <div className="relative">
        <select
          aria-describedby={error ? errorId : undefined}
          className={cn(fieldClassName, "min-h-11 appearance-none rounded-lg bg-white px-3 pe-9 text-sm focus-visible:ring-2 disabled:cursor-wait")}
          disabled={disabled || pending !== null}
          id={inputId}
          onChange={(event) => void changeStatus(event.currentTarget.value as LeadStatus)}
          ref={select}
          value={pending ?? lead.status}
        >
          {LEAD_STATUS_KEYS.map((status) => (
            <option key={status} value={status}>{t(`status.${status}`)}</option>
          ))}
        </select>
        <Indicator
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-e-3 top-1/2 -translate-y-1/2 text-[#09645f]", pending && "animate-spin motion-reduce:animate-none")}
          size={16}
        />
      </div> : (
        <Select
          dir={getLocaleDirection(locale)}
          disabled={disabled || pending !== null}
          onValueChange={(value) => void changeStatus(value as LeadStatus)}
          value={pending ?? lead.status}
        >
          <SelectTrigger
            aria-describedby={error ? errorId : undefined}
            aria-labelledby={`${inputId}-label ${inputId}-value`}
            className="group/select min-h-11 rounded-lg border border-[#bfd5cb] bg-white px-2.5 focus-visible:ring-2 focus-visible:ring-[#087f78]"
            id={inputId}
            ref={trigger}
          >
            <SelectValue id={`${inputId}-value`}>
              <span className="flex min-w-0 items-center gap-2">
                <LeadStatusBadge status={pending ?? lead.status} />
                {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-[#09645f] motion-reduce:animate-none" />}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="min-w-[var(--radix-select-trigger-width)]">
            {LEAD_STATUS_KEYS.map((status) => <SelectItem key={status} value={status}>{t(`status.${status}`)}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      {error && (
        <p className="text-sm leading-snug text-[#942529]" id={errorId} role="alert">{error}</p>
      )}
      <output className={cn("text-sm text-[#09645f]", (compact || (!saved && pending === null)) && "sr-only")}>
        {pending ? t("savingStatus") : saved && !onUpdated ? t("statusSaved") : ""}
      </output>
    </div>
  );
}
