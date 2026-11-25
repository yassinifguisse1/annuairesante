"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { CalendarClock, Check, LoaderCircle, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadFollowUpDto, LeadProviderRef } from "@/convex/leads/validators";
import { formatDate } from "@/i18n/format";
import { isLeadCalendarDate, leadCalendarDate } from "@/lib/lead-calendar";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

type LeadScope = { leadId: Id<"leads">; provider: LeadProviderRef };

const PAGE_SIZE = 10;
const timingClasses = {
  overdue: "border-[#edc2c0] bg-[#fdf1ef] text-[#8c2d2d]",
  dueToday: "border-[#ead0a7] bg-[#fff5e5] text-[#81500c]",
  scheduled: "border-[#d4e6dc] bg-[#edf5f2] text-[#345459]",
};

const errorKeys = {
  INVALID_LEAD_FOLLOW_UP_DATE: "invalidDate",
  LEAD_FOLLOW_UP_CHANGED: "changed",
  LEAD_FOLLOW_UP_COMPLETED: "alreadyCompleted",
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

export function LeadFollowUps({ leadId, provider }: LeadScope) {
  const t = useTranslations("leadsInbox.followUps");
  const [today, setToday] = useState(() => leadCalendarDate(Date.now()));
  const [announcement, setAnnouncement] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const scheduleButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const refreshDate = () => setToday(leadCalendarDate(Date.now()));
    const timer = window.setInterval(refreshDate, 30_000);
    document.addEventListener("visibilitychange", refreshDate);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshDate);
    };
  }, []);

  const open = usePaginatedQuery(
    api.leads.followUps.listLeadFollowUps,
    { leadId, provider, completed: false },
    { initialNumItems: PAGE_SIZE },
  );
  const completed = usePaginatedQuery(
    api.leads.followUps.listLeadFollowUps,
    { leadId, provider, completed: true },
    { initialNumItems: PAGE_SIZE },
  );
  const schedule = useMutation(api.leads.followUps.scheduleLeadFollowUp);

  function closeScheduler() {
    setScheduling(false);
    requestAnimationFrame(() => scheduleButton.current?.focus({ preventScroll: true }));
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className={overviewIconClass}><CalendarClock aria-hidden="true" size={18} /></span>
          <CardTitle ref={heading} tabIndex={-1}>{t("title")}</CardTitle>
        </div>
        {!scheduling && (
          <Button ref={scheduleButton} onClick={() => setScheduling(true)}>
            <Plus aria-hidden="true" /> {t("schedule")}
          </Button>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        {scheduling && (
          <div className="rounded-xl border border-[#deebe3] bg-[#f6faf8] p-3.5">
            <DueDateForm onCancel={closeScheduler} onSave={async (dueDate) => {
              await schedule({ leadId, provider, dueDate });
              setAnnouncement(t("added"));
              closeScheduler();
            }} />
          </div>
        )}
        <output className="sr-only">{announcement}</output>

        {open.status === "LoadingFirstPage" && (
          <output className="text-sm text-[#50676b]">{t("loading")}</output>
        )}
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
                onCompleted={() => {
                  setAnnouncement(t("markedComplete"));
                  requestAnimationFrame(() => {
                    if (document.activeElement === document.body) heading.current?.focus();
                  });
                }}
                onRescheduled={() => setAnnouncement(t("rescheduled"))}
                provider={provider}
                today={today}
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

function ScheduledFollowUp({ leadId, provider, followUp, today, onCompleted, onRescheduled }: LeadScope & {
  followUp: LeadFollowUpDto;
  today: string;
  onCompleted: () => void;
  onRescheduled: () => void;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const [editing, setEditing] = useState<LeadFollowUpDto | null>(null);
  const [completing, setCompleting] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const savingCompletion = useRef(false);
  const rescheduleButton = useRef<HTMLButtonElement>(null);
  const dueDateId = useId();
  const reschedule = useMutation(api.leads.followUps.rescheduleLeadFollowUp);
  const complete = useMutation(api.leads.followUps.completeLeadFollowUp);
  const timing = followUp.dueDate < today ? "overdue" : followUp.dueDate === today ? "dueToday" : "scheduled";

  function closeEditor() {
    setEditing(null);
    requestAnimationFrame(() => rescheduleButton.current?.focus({ preventScroll: true }));
  }

  async function markComplete() {
    if (savingCompletion.current) return;
    savingCompletion.current = true;
    setCompleting(true);
    setCompletionError(null);
    try {
      await complete({
        leadId, provider, followUpId: followUp.id, expectedRevision: followUp.revision,
      });
      onCompleted();
    } catch (error) {
      setCompletionError(t(followUpErrorKey(error)));
    } finally {
      savingCompletion.current = false;
      setCompleting(false);
    }
  }

  return (
    <li className={cn("grid min-w-0 gap-2.5 rounded-xl border border-[#dce6e3] bg-[#fcfdfc] px-3.5 py-3", timing === "overdue" && "border-[#ebd6d1] bg-[#fdf8f6]")}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-[#29464b]" id={dueDateId}><FollowUpDate date={followUp.dueDate} /></span>
          <Badge className={timingClasses[timing]}>{t(timing)}</Badge>
        </div>
        {!editing && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              aria-describedby={dueDateId}
              disabled={completing}
              onClick={() => {
                setCompletionError(null);
                setEditing(followUp);
              }}
              ref={rescheduleButton}
              variant="ghost"
            >
              {t("reschedule")}
            </Button>
            <Button
              aria-busy={completing || undefined}
              aria-describedby={dueDateId}
              disabled={completing}
              onClick={() => void markComplete()}
              variant="outline"
            >
              {completing ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Check aria-hidden="true" />}
              {t(completing ? "completing" : "markComplete")}
            </Button>
          </div>
        )}
      </div>
      {followUp.description && (
        <p className="text-sm whitespace-pre-wrap wrap-anywhere text-[#50676b]" dir="auto">{followUp.description}</p>
      )}
      {editing && (
        <DueDateForm
          initialDate={editing.dueDate}
          onCancel={closeEditor}
          onSave={async (dueDate) => {
            await reschedule({
              leadId, provider, followUpId: editing.id, expectedRevision: editing.revision, dueDate,
            });
            closeEditor();
            onRescheduled();
          }}
        />
      )}
      {completionError && <p className="text-sm text-[#942529]" role="alert">{completionError}</p>}
    </li>
  );
}

function FollowUpDate({ date }: { date: string }) {
  const locale = useLocale();
  return (
    <time dateTime={date}>
      {formatDate(date + "T00:00:00Z", locale, { dateStyle: "medium", timeZone: "UTC" })}
    </time>
  );
}

function CompletedFollowUp({ followUp }: { followUp: LeadFollowUpDto }) {
  const locale = useLocale();
  const t = useTranslations("leadsInbox.followUps");
  const completedAt = followUp.completedAt;
  if (completedAt === null) return null;

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm text-[#50676b]">
      <span className="font-semibold text-[#29464b]">{t("dueDate")} <FollowUpDate date={followUp.dueDate} /></span>
      <span className="inline-flex flex-wrap items-center gap-x-1.5">
        <Check aria-hidden="true" className="text-[#09645f]" size={16} />
        {t("completedOn")}{" "}
        <time dateTime={new Date(completedAt).toISOString()}>
          {formatDate(completedAt, locale, { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone })}
        </time>
      </span>
      {followUp.description && (
        <p className="basis-full whitespace-pre-wrap wrap-anywhere" dir="auto">{followUp.description}</p>
      )}
    </li>
  );
}

function DueDateForm({ initialDate, onCancel, onSave }: {
  initialDate?: string;
  onCancel: () => void;
  onSave: (date: string) => Promise<void>;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const [date, setDate] = useState(initialDate ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const editing = initialDate !== undefined;
  const canSave = date !== initialDate && isLeadCalendarDate(date);

  useEffect(() => {
    input.current?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave(date);
    } catch (failure) {
      setError(t(followUpErrorKey(failure)));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <form aria-busy={saving || undefined} className="grid gap-2" onSubmit={submit}>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div className="grid min-w-0 gap-1.5">
          <label className="text-sm font-semibold text-[#29464b]" htmlFor={fieldId}>
            {t(editing ? "newDueDate" : "dueDate")}
          </label>
          <input
            aria-describedby={error ? fieldId + "-error" : undefined}
            className={cn(fieldClassName, "min-h-11 min-w-0 rounded-lg bg-white px-3")}
            id={fieldId}
            max="9999-12-31"
            min="0001-01-01"
            onChange={(event) => setDate(event.currentTarget.value)}
            readOnly={saving}
            ref={input}
            required
            type="date"
            value={date}
          />
        </div>
        <Button disabled={!canSave || saving} type="submit">
          {saving && <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          {t(saving ? "saving" : editing ? "saveDate" : "schedule")}
        </Button>
        <Button disabled={saving} onClick={onCancel} variant="ghost">{t("cancel")}</Button>
      </div>
      {error && <p className="text-sm text-[#942529]" id={fieldId + "-error"} role="alert">{error}</p>}
    </form>
  );
}
