"use client";

import { CalendarPlus, Check, LoaderCircle, Pencil, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import type { LeadCrmActions } from "@/components/workspace/leads/lead-crm-types";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import type { LeadFollowUpDto } from "@/convex/leads/crmValidators";
import {
  followUpDisplayState,
  moroccoDateTimeLocalToTimestamp,
  timestampToMoroccoDateTimeLocal,
} from "@/domain/lead-crm-display";
import { formatDate, formatTime } from "@/i18n/format";
import { isCrmStaleError } from "@/lib/lead-errors";

type MutationState = "idle" | "submitting" | "success" | "conflict" | "invalid" | "error";

export function LeadFollowUpsPanel({
  actions,
  followUps,
  onLoadMore,
  paginationStatus,
}: {
  actions: LeadCrmActions;
  followUps: LeadFollowUpDto[];
  onLoadMore(): void;
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
}) {
  const t = useTranslations("leadCrm");
  const [open, setOpen] = useState(false);
  const upcoming = followUps.filter((followUp) => followUp.status === "scheduled");
  const history = followUps.filter((followUp) => followUp.status !== "scheduled");

  return (
    <section className="rounded-xl border border-[#142d3214] bg-white p-4 min-[640px]:p-5" aria-labelledby="lead-follow-ups-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-follow-ups-heading">{t("followUps.title")}</h2>
          <p className="mt-1 text-sm text-[#567176]">{t("followUps.description")}</p>
        </div>
        <button
          aria-controls="lead-follow-up-composer"
          aria-expanded={open}
          className={primaryButtonClassName}
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          <CalendarPlus aria-hidden="true" size={16} />
          {t("followUps.schedule")}
        </button>
      </div>

      {open ? <FollowUpForm actions={actions} id="lead-follow-up-composer" onClose={() => setOpen(false)} /> : null}

      <div className="mt-5 grid gap-5">
        {paginationStatus === "LoadingFirstPage" ? <p className="text-sm text-[#567176]">{t("common.loading")}</p> : null}
        {paginationStatus !== "LoadingFirstPage" && followUps.length === 0 ? <p className="text-sm text-[#567176]">{t("followUps.empty")}</p> : null}
        {upcoming.length > 0 ? (
          <div>
            <h3 className="text-sm font-[740] text-[#29464b]">{t("followUps.upcoming")}</h3>
            <div className="mt-2 grid gap-2">
              {upcoming.map((followUp) => <FollowUpCard actions={actions} followUp={followUp} key={followUp.id} />)}
            </div>
          </div>
        ) : null}
        {history.length > 0 ? (
          <div>
            <h3 className="text-sm font-[740] text-[#29464b]">{t("followUps.existing")}</h3>
            <div className="mt-2 grid gap-2">
              {history.map((followUp) => <FollowUpCard actions={actions} followUp={followUp} key={followUp.id} />)}
            </div>
          </div>
        ) : null}
      </div>
      {paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore" ? (
        <button className={`${secondaryButtonClassName} mt-4`} disabled={paginationStatus === "LoadingMore"} onClick={onLoadMore} type="button">{paginationStatus === "LoadingMore" ? t("common.loading") : t("common.loadMore")}</button>
      ) : null}
    </section>
  );
}

function FollowUpForm({
  actions,
  followUp,
  id,
  onClose,
}: {
  actions: LeadCrmActions;
  followUp?: LeadFollowUpDto;
  id?: string;
  onClose(): void;
}) {
  const t = useTranslations("leadCrm");
  const dateId = useId();
  const descriptionId = useId();
  const [dateValue, setDateValue] = useState(followUp ? timestampToMoroccoDateTimeLocal(followUp.dueAt) : "");
  const [description, setDescription] = useState(followUp?.description ?? "");
  const [state, setState] = useState<MutationState>("idle");

  async function submit() {
    const dueAt = moroccoDateTimeLocalToTimestamp(dateValue);
    if (dueAt === null || dueAt <= Date.now()) {
      setState("invalid");
      return;
    }
    setState("submitting");
    try {
      if (followUp) await actions.updateFollowUp(followUp, dueAt, description.trim() || undefined);
      else await actions.createFollowUp(dueAt, description.trim() || undefined);
      setState("success");
      onClose();
    } catch (error) {
      setState(isCrmStaleError(error) ? "conflict" : "error");
    }
  }

  const feedback = state === "invalid" ? t("errors.invalidDate") : state === "conflict" ? t("errors.conflict") : state === "error" ? t("errors.generic") : "";
  return (
    <div className="mt-5 grid gap-4 rounded-lg border border-[#142d3214] bg-[#fcfcfa] p-4" id={id}>
      <div className="grid gap-2">
        <label className="text-sm font-bold text-[#29464b]" htmlFor={dateId}>{t("followUps.dateLabel")}</label>
        <input autoComplete="off" className={fieldClassName} id={dateId} name="follow-up-due-at" onChange={(event) => setDateValue(event.target.value)} type="datetime-local" value={dateValue} />
        <p className="text-xs text-[#567176]">{t("followUps.timeZone")}</p>
      </div>
      <div className="grid gap-2">
        <label className="text-sm font-bold text-[#29464b]" htmlFor={descriptionId}>{t("followUps.descriptionLabel")}</label>
        <input autoComplete="off" className={fieldClassName} id={descriptionId} maxLength={500} name="follow-up-description" onChange={(event) => setDescription(event.target.value)} placeholder={t("followUps.descriptionPlaceholder")} type="text" value={description} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button aria-busy={state === "submitting" || undefined} className={primaryButtonClassName} disabled={state === "submitting" || dateValue.length === 0} onClick={() => void submit()} type="button">
          {state === "submitting" ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={16} /> : null}
          {followUp ? t("common.save") : t("followUps.schedule")}
        </button>
        <button className={secondaryButtonClassName} disabled={state === "submitting"} onClick={onClose} type="button">{t("common.cancel")}</button>
      </div>
      <p aria-live="polite" className="text-sm font-semibold text-[#9b2c2c]" role="status">{feedback}</p>
    </div>
  );
}

function FollowUpCard({ actions, followUp }: { actions: LeadCrmActions; followUp: LeadFollowUpDto }) {
  const t = useTranslations("leadCrm");
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<MutationState>("idle");

  async function transition(kind: "complete" | "cancel") {
    setState("submitting");
    try {
      if (kind === "complete") await actions.completeFollowUp(followUp);
      else await actions.cancelFollowUp(followUp);
      setState("success");
    } catch (error) {
      setState(isCrmStaleError(error) ? "conflict" : "error");
    }
  }

  const feedback = state === "success" ? t("followUps.updated") : state === "conflict" ? t("errors.conflict") : state === "error" ? t("errors.generic") : "";
  return (
    <article className="rounded-xl border border-[#142d3214] bg-[#fcfcfa] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <FollowUpDate followUp={followUp} />
          {followUp.description ? <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#29464b]" dir="auto">{followUp.description}</p> : null}
          <p className="mt-2 text-xs text-[#567176]">{t(`actor.${followUp.actor}`)}</p>
        </div>
        {followUp.status === "scheduled" ? (
          <div className="flex flex-wrap gap-2">
            <button className={`${secondaryButtonClassName} px-4`} disabled={state === "submitting"} onClick={() => setEditing((value) => !value)} type="button"><Pencil aria-hidden="true" size={15} />{t("followUps.reschedule")}</button>
            <button className={`${secondaryButtonClassName} px-4`} disabled={state === "submitting"} onClick={() => void transition("complete")} type="button"><Check aria-hidden="true" size={15} />{t("followUps.complete")}</button>
            <button className={`${secondaryButtonClassName} px-4 text-[#7a1f1f]`} disabled={state === "submitting"} onClick={() => void transition("cancel")} type="button"><X aria-hidden="true" size={15} />{t("followUps.cancel")}</button>
          </div>
        ) : null}
      </div>
      {editing ? <FollowUpForm actions={actions} followUp={followUp} key={followUp.updatedAt} onClose={() => setEditing(false)} /> : null}
      <p aria-live="polite" className={state === "error" || state === "conflict" ? "mt-2 text-sm font-semibold text-[#9b2c2c]" : "mt-2 text-sm font-semibold text-[#0f6b54]"} role="status">{feedback}</p>
    </article>
  );
}

function FollowUpDate({ followUp }: { followUp: LeadFollowUpDto }) {
  const t = useTranslations("leadCrm");
  const locale = useLocale();
  const displayState = followUpDisplayState(followUp);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-[#e6f3ef] px-2.5 py-1 text-xs font-bold text-[#09645f]">{t(`followUps.state.${displayState}`)}</span>
      <time className="text-sm font-bold text-[#29464b]" dateTime={new Date(followUp.dueAt).toISOString()}>{formatDate(followUp.dueAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} · {formatTime(followUp.dueAt, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}</time>
    </div>
  );
}
