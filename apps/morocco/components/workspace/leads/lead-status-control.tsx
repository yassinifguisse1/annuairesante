"use client";

import { useMutation } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { SelectField } from "@/components/ui/select";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LEAD_STATUS_KEYS, leadStatusLabelKey } from "@/domain/lead-display";
import { isLeadStaleError } from "@/lib/lead-errors";

export type LeadStatusTarget =
  | { type: "professional"; professionalId: Id<"professionals"> }
  | { type: "company"; companyId: Id<"companies"> };

type ControlState = "idle" | "submitting" | "updated" | "conflict" | "error";

/**
 * Accessible, keyboard-first status control shared by the Lead detail view and
 * the Pipeline cards. A Select chooses the destination status; an explicit
 * Move button applies it (no accidental auto-submit). The last-seen `updatedAt`
 * is sent as the optimistic-concurrency token; a stale write surfaces a conflict
 * message and the reactive Lead data refreshes the current status.
 */
export function LeadStatusControl({
  target,
  leadId,
  currentStatus,
  expectedUpdatedAt,
  compact = false,
}: {
  target: LeadStatusTarget;
  leadId: Id<"leads">;
  currentStatus: string;
  expectedUpdatedAt: number;
  compact?: boolean;
}) {
  const t = useTranslations("leadsInbox");
  const updateProfessional = useMutation(
    api.leads.mutations.updateProfessionalLeadStatus,
  );
  const updateCompany = useMutation(
    api.leads.mutations.updateCompanyLeadStatus,
  );
  const [selected, setSelected] = useState(currentStatus);
  const [syncedStatus, setSyncedStatus] = useState(currentStatus);
  const [state, setState] = useState<ControlState>("idle");
  const selectId = useId();
  const feedbackId = `${selectId}-feedback`;

  // Follow server truth without an effect (React's documented render-phase
  // sync): whenever the reactive Lead status actually changes — after a
  // successful move or a conflict refresh — snap the select back to it while
  // preserving the feedback message.
  if (currentStatus !== syncedStatus) {
    setSyncedStatus(currentStatus);
    setSelected(currentStatus);
  }

  async function apply() {
    if (state === "submitting") return;
    const next = selected;
    if (next === currentStatus) return;
    setState("submitting");
    try {
      if (target.type === "professional") {
        await updateProfessional({
          professionalId: target.professionalId,
          leadId,
          newStatus: next as never,
          expectedUpdatedAt,
        });
      } else {
        await updateCompany({
          companyId: target.companyId,
          leadId,
          newStatus: next as never,
          expectedUpdatedAt,
        });
      }
      setState("updated");
    } catch (caught) {
      setState(isLeadStaleError(caught) ? "conflict" : "error");
    }
  }

  const submitting = state === "submitting";
  const feedback =
    state === "updated"
      ? t("updated")
      : state === "conflict"
        ? t("conflict")
        : state === "error"
          ? t("updateError")
          : "";

  return (
    <div className={compact ? "grid gap-2" : "grid gap-2"}>
      <label
        className="text-[0.72rem] font-[740] tracking-[0.04em] text-[#567176] uppercase"
        htmlFor={selectId}
      >
        {t("changeStatus")}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          className={`${fieldClassName} min-h-11 w-auto min-w-[10rem] flex-1`}
          disabled={submitting}
          id={selectId}
          onValueChange={setSelected}
          options={LEAD_STATUS_KEYS.map((status) => ({
            value: status,
            label: t(leadStatusLabelKey(status) as never),
          }))}
          value={selected}
          {...(feedback ? { "aria-describedby": feedbackId } : {})}
        />
        <button
          aria-busy={submitting || undefined}
          className={`${primaryButtonClassName} min-h-11`}
          disabled={submitting || selected === currentStatus}
          onClick={() => void apply()}
          type="button"
        >
          {submitting ? (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
              size={16}
              strokeWidth={2}
            />
          ) : null}
          {submitting ? t("updating") : t("moveButton")}
        </button>
      </div>
      <p
        aria-live="polite"
        className={
          state === "conflict" || state === "error"
            ? "text-sm font-semibold text-[#9b2c2c]"
            : "text-sm font-semibold text-[#0f6b54]"
        }
        id={feedbackId}
        role="status"
      >
        {feedback}
      </p>
    </div>
  );
}
