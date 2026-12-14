"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { CalendarClock, Check, LoaderCircle, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { LeadFollowUpsSkeleton } from "@/components/loading/lead-skeletons";
import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FollowUpDue, FollowUpTiming, useLeadFollowUpClock } from "@/components/workspace/leads/lead-follow-up-summary";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH, LEAD_FOLLOW_UP_TITLE_MAX_LENGTH, type LeadFollowUpDto, type LeadProviderRef } from "@/convex/leads/validators";
import { formatDate } from "@/i18n/format";
import { leadFollowUpTiming, leadLocalDateTime, parseLeadLocalDateTime } from "@/lib/lead-calendar";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

type LeadScope = { leadId: Id<"leads">; provider: LeadProviderRef };
type FollowUpDetails = { title: string; description: string; dueDate: string; dueAt?: number };
const PAGE_SIZE = 10;

const errorKeys = {
  INVALID_LEAD_FOLLOW_UP_DATE: "invalidDate",
  INVALID_LEAD_FOLLOW_UP_DETAILS: "invalidDetails",
  LEAD_FOLLOW_UP_CHANGED: "changed",
  LEAD_FOLLOW_UP_COMPLETED: "alreadyCompleted",
  LEAD_FOLLOW_UP_CANCELLED: "alreadyCancelled",
  LEAD_FOLLOW_UP_NOT_FOUND: "unavailable",
  LEAD_NOT_FOUND: "unavailable",
  FORBIDDEN: "unavailable",
  COUNTRY_USER_INACTIVE: "unavailable",
} as const;

function followUpErrorKey(error: unknown) {
  const code = getConvexErrorCode(error);
  return code && Object.hasOwn(errorKeys, code)
    ? errorKeys[code as keyof typeof errorKeys]
    : "saveError";
}

export function LeadFollowUps({ leadId, provider, nextFollowUpId }: LeadScope & {
  nextFollowUpId?: Id<"leadFollowUps"> | undefined;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const now = useLeadFollowUpClock();
  const [announcement, setAnnouncement] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const scheduleButton = useRef<HTMLButtonElement>(null);
  const open = usePaginatedQuery(api.leads.followUps.listLeadFollowUps, { leadId, provider, completed: false }, { initialNumItems: PAGE_SIZE });
  const completed = usePaginatedQuery(api.leads.followUps.listLeadFollowUps, { leadId, provider, completed: true }, { initialNumItems: PAGE_SIZE });
  const schedule = useMutation(api.leads.followUps.scheduleLeadFollowUp);

  function closeScheduler() {
    setScheduling(false);
    requestAnimationFrame(() => scheduleButton.current?.focus({ preventScroll: true }));
  }

  function announceClosed(message: string) {
    setAnnouncement(message);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) heading.current?.focus();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span className={overviewIconClass}><CalendarClock aria-hidden="true" size={18} /></span>
            <CardTitle ref={heading} tabIndex={-1}>{t("title")}</CardTitle>
          </div>
          {!scheduling && (
            <Button ref={scheduleButton} onClick={() => setScheduling(true)}>
              <Plus aria-hidden="true" /> {t("schedule")}
            </Button>
          )}
        </div>
        <CardDescription className="mt-1.5">{t("help")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {scheduling && (
          <FollowUpEditor onCancel={closeScheduler} onSave={async (details) => {
            await schedule({ leadId, provider, ...details });
            setAnnouncement(t("added"));
            closeScheduler();
          }} />
        )}
        <output className="sr-only">{announcement}</output>
        {open.status === "LoadingFirstPage" && <LeadFollowUpsSkeleton />}
        {open.status === "Exhausted" && open.results.length === 0 && (
          <p className="rounded-lg bg-[#f3f7f5] px-4 py-3.5 text-sm text-[#50676b]">{t("empty")}</p>
        )}
        {open.results.length > 0 && (
          <ul className="grid gap-2.5" aria-label={t("open")}>
            {open.results.map((followUp) => (
              <ScheduledFollowUp
                followUp={followUp}
                key={followUp.id}
                leadId={leadId}
                next={followUp.id === nextFollowUpId}
                now={now}
                onClosed={announceClosed}
                onSaved={() => setAnnouncement(t("saved"))}
                provider={provider}
              />
            ))}
          </ul>
        )}
        <FollowUpLoadMore loadMore={open.loadMore} status={open.status} />
        {completed.results.length > 0 && (
          <div className="grid gap-2 border-t border-[#dce6e3] pt-4">
            <h3 className="text-sm font-semibold text-[#29464b]">{t("completedTitle")}</h3>
            <ul className="divide-y divide-[#dce6e3]" aria-label={t("completedTitle")}>
              {completed.results.map((followUp) => <CompletedFollowUp followUp={followUp} key={followUp.id} />)}
            </ul>
            <FollowUpLoadMore loadMore={completed.loadMore} status={completed.status} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FollowUpLoadMore({ status, loadMore }: {
  status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore: (count: number) => void;
}) {
  const t = useTranslations("leadsInbox.followUps");
  if (status !== "CanLoadMore" && status !== "LoadingMore") return null;
  return (
    <Button className="justify-self-start" disabled={status === "LoadingMore"} onClick={() => loadMore(PAGE_SIZE)} variant="outline">
      {t(status === "LoadingMore" ? "loading" : "loadMore")}
    </Button>
  );
}

function ScheduledFollowUp({ leadId, provider, followUp, now, next, onClosed, onSaved }: LeadScope & {
  followUp: LeadFollowUpDto;
  now: number;
  next: boolean;
  onClosed: (message: string) => void;
  onSaved: () => void;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const [editing, setEditing] = useState<LeadFollowUpDto | null>(null);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingCompletion = useRef(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const update = useMutation(api.leads.followUps.updateLeadFollowUp);
  const complete = useMutation(api.leads.followUps.completeLeadFollowUp);
  const cancel = useMutation(api.leads.followUps.cancelLeadFollowUp);
  const scope = { leadId, provider, followUpId: followUp.id, expectedRevision: followUp.revision };
  const overdue = now !== 0 && leadFollowUpTiming(followUp.dueDate, followUp.dueAt, now) === "overdue";

  function closeEditor() {
    setEditing(null);
    requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));
  }

  async function markComplete() {
    if (savingCompletion.current) return;
    savingCompletion.current = true;
    setCompleting(true);
    setError(null);
    try {
      await complete(scope);
      onClosed(t("markedComplete"));
    } catch (failure) {
      setError(t(followUpErrorKey(failure)));
    } finally {
      savingCompletion.current = false;
      setCompleting(false);
    }
  }

  return (
    <li className={cn("grid min-w-0 gap-2.5 rounded-xl border border-[#dce6e3] bg-[#fcfdfc] px-3.5 py-3", overdue && "border-[#ebd6d1] bg-[#fdf8f6]")}>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="grid min-w-0 gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span id={titleId} className="text-sm font-semibold wrap-anywhere text-[#29464b]"><bdi>{followUp.title ?? t("untitled")}</bdi></span>
            {next && <span className="rounded bg-[#e6f1eb] px-2 py-0.5 text-xs font-semibold text-[#235b4f]">{t("next")}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#50676b]">
            <FollowUpDue {...followUp} />
            <FollowUpTiming followUp={followUp} now={now} />
          </div>
        </div>
        {!editing && (
          <div className="flex flex-wrap items-center gap-1">
            <Button aria-describedby={titleId} disabled={completing} onClick={() => setEditing(followUp)} ref={editButton} variant="ghost">{t("edit")}</Button>
            <Button aria-busy={completing || undefined} aria-describedby={titleId} disabled={completing} onClick={() => void markComplete()} variant="outline">
              {completing ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Check aria-hidden="true" />}
              {t(completing ? "completing" : "markComplete")}
            </Button>
            <ApprovalDialog
              key={followUp.revision}
              cancelLabel={t("keep")}
              confirmLabel={t("cancelFollowUp")}
              description={t("cancelDescription")}
              destructive
              disabled={completing}
              getErrorMessage={(failure) => t(followUpErrorKey(failure))}
              onConfirm={async () => {
                await cancel(scope);
                onClosed(t("cancelled"));
              }}
              title={t("cancelTitle")}
              triggerLabel={t("cancelFollowUp")}
            />
          </div>
        )}
      </div>
      {editing ? (
        <FollowUpEditor initial={editing} onCancel={closeEditor} onSave={async (details) => {
          await update({ ...scope, expectedRevision: editing.revision, ...details });
          closeEditor();
          onSaved();
        }} />
      ) : followUp.description && (
        <p className="text-sm whitespace-pre-wrap wrap-anywhere text-[#50676b]" dir="auto">{followUp.description}</p>
      )}
      {error && <p className="text-sm text-[#942529]" role="alert">{error}</p>}
    </li>
  );
}

function CompletedFollowUp({ followUp }: { followUp: LeadFollowUpDto }) {
  const locale = useLocale();
  const t = useTranslations("leadsInbox.followUps");
  const completedAt = followUp.completedAt;
  if (completedAt === null) return null;
  return (
    <li className="grid gap-1.5 py-3 text-sm text-[#50676b]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="font-semibold wrap-anywhere text-[#29464b]"><bdi>{followUp.title ?? t("untitled")}</bdi></span>
        <span className="inline-flex flex-wrap items-center gap-x-1.5">
          <Check aria-hidden="true" className="text-[#09645f]" size={16} />
          {t("completedOn")}{" "}
          <time dateTime={new Date(completedAt).toISOString()}>
            <bdi>{formatDate(completedAt, locale, { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone })}</bdi>
          </time>
        </span>
      </div>
      <p>{t("dueDate")}{" "}<FollowUpDue {...followUp} /></p>
      {followUp.description && <p className="whitespace-pre-wrap wrap-anywhere" dir="auto">{followUp.description}</p>}
    </li>
  );
}

function FollowUpEditor({ initial, onCancel, onSave }: {
  initial?: LeadFollowUpDto;
  onCancel: () => void;
  onSave: (details: FollowUpDetails) => Promise<void>;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const initialLocalTime = initial?.dueAt !== undefined ? leadLocalDateTime(initial.dueAt) : initial ? initial.dueDate + "T23:59" : "";
  const [title, setTitle] = useState(initial?.title ?? (initial ? t("untitled") : ""));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [localTime, setLocalTime] = useState(initialLocalTime);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const fieldId = useId();

  useEffect(() => { input.current?.focus(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !title.trim()) return;
    const dueAt = initial && localTime === initialLocalTime ? initial.dueAt : parseLeadLocalDateTime(localTime);
    if (dueAt === null || !localTime) {
      setError(t("invalidDate"));
      return;
    }

    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title, description, dueDate: localTime.slice(0, 10),
        ...(dueAt === undefined ? {} : { dueAt }),
      });
    } catch (failure) {
      setError(t(followUpErrorKey(failure)));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const field = cn(fieldClassName, "min-h-11 min-w-0 rounded-lg bg-white px-3");
  return (
    <form aria-busy={saving || undefined} className="grid gap-3 rounded-xl border border-[#deebe3] bg-[#f6faf8] p-3.5" onSubmit={submit}>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          {t("titleField")}
          <input className={field} dir="auto" maxLength={LEAD_FOLLOW_UP_TITLE_MAX_LENGTH} onChange={(event) => setTitle(event.currentTarget.value)} readOnly={saving} ref={input} required value={title} />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          {t("dueDateTime")}
          <input aria-describedby={error ? fieldId : undefined} className={field} max="9999-12-31T23:59" min="0001-01-01T00:00" onChange={(event) => setLocalTime(event.currentTarget.value)} readOnly={saving} required type="datetime-local" value={localTime} />
        </label>
      </div>
      <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
        {t("descriptionField")}
        <textarea className={cn(field, "resize-y py-2")} dir="auto" maxLength={LEAD_FOLLOW_UP_DESCRIPTION_MAX_LENGTH} onChange={(event) => setDescription(event.currentTarget.value)} readOnly={saving} rows={2} value={description} />
      </label>
      {error && <p className="text-sm text-[#942529]" id={fieldId} role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={saving || !title.trim() || !localTime} type="submit">
          {saving && <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          {t(saving ? "saving" : initial ? "save" : "schedule")}
        </Button>
        <Button disabled={saving} onClick={onCancel} variant="ghost">{t("cancel")}</Button>
      </div>
    </form>
  );
}
