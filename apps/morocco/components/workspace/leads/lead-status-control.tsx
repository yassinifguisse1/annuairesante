"use client";

import { useMutation } from "convex/react";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import { LEAD_STATUS_KEYS } from "@/domain/lead-display";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const statusErrorKeys = {
  LEAD_STATUS_CHANGED: "statusChangedElsewhere",
  LEAD_NOT_FOUND: "notFoundDescription",
  FORBIDDEN: "accessDeniedDescription",
  COUNTRY_USER_INACTIVE: "accessDeniedDescription",
} as const;

export function LeadStatusControl({
  provider,
  lead,
  compact = false,
  onUpdated,
}: {
  provider: LeadProviderRef;
  lead: Pick<LeadDto, "id" | "status" | "contactName">;
  compact?: boolean;
  onUpdated?: (status: LeadStatus) => void;
}) {
  const t = useTranslations("leadsInbox");
  const updateStatus = useMutation(api.leads.mutations.updateLeadStatus);
  const [pending, setPending] = useState<LeadStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);
  const select = useRef<HTMLSelectElement>(null);
  const inputId = useId();
  const errorId = `${inputId}-error`;

  async function changeStatus(status: LeadStatus) {
    if (saving.current || status === lead.status) return;
    saving.current = true;
    const restoreFocus = document.activeElement === select.current;
    setError(null);
    setSaved(false);
    setPending(status);

    try {
      await updateStatus({ provider, leadId: lead.id, status, expectedStatus: lead.status });
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const key = code && Object.hasOwn(statusErrorKeys, code)
        ? statusErrorKeys[code as keyof typeof statusErrorKeys]
        : "statusSaveError";
      setError(t(key));
      return;
    } finally {
      saving.current = false;
      setPending(null);
      if (restoreFocus) {
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) {
            select.current?.focus({ preventScroll: true });
          }
        });
      }
    }

    setSaved(true);
    onUpdated?.(status);
  }

  const Indicator = pending === null ? ChevronDown : LoaderCircle;

  return (
    <div className={cn("grid min-w-0 gap-1.5", !compact && "sm:w-60")}>
      <label className={compact ? "sr-only" : "text-sm font-semibold text-[#345459]"} htmlFor={inputId}>
        {compact ? t("changeStatusFor", { name: lead.contactName }) : t("changeStatus")}
      </label>
      <div className="relative">
        <select
          aria-describedby={error ? errorId : undefined}
          className={cn(
            fieldClassName,
            "appearance-none rounded-lg pe-9 focus-visible:ring-2 disabled:cursor-wait",
            compact && "min-h-11 bg-white px-3 pe-9 text-sm",
          )}
          disabled={pending !== null}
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
      </div>
      {error && (
        <p className="text-sm leading-snug text-[#942529]" id={errorId} role="alert">{error}</p>
      )}
      <output className={cn("text-sm text-[#09645f]", (compact || (!saved && pending === null)) && "sr-only")}>
        {pending ? t("savingStatus") : saved && !onUpdated ? t("statusSaved") : ""}
      </output>
    </div>
  );
}
