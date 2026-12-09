"use client";

import { CalendarClock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { Badge } from "@/components/ui/badge";
import { countryConfig } from "@/config/country";
import type { NextLeadFollowUp } from "@/convex/leads/validators";
import { formatDate } from "@/i18n/format";
import { leadFollowUpTiming } from "@/lib/lead-calendar";
import { cn } from "@/lib/utils";

const timingClasses = {
  overdue: "border-[#edc2c0] bg-[#fdf1ef] text-[#8c2d2d]",
  dueToday: "border-[#ead0a7] bg-[#fff5e5] text-[#81500c]",
  scheduled: "border-[#d4e6dc] bg-[#edf5f2] text-[#345459]",
};

let now = 0;
let clock: number | undefined;
const listeners = new Set<() => void>();

function refreshClock() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (clock === undefined) {
    refreshClock();
    clock = window.setInterval(refreshClock, 30_000);
    document.addEventListener("visibilitychange", refreshClock);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(clock);
      clock = undefined;
      now = 0;
      document.removeEventListener("visibilitychange", refreshClock);
    }
  };
}

export function useLeadFollowUpClock() {
  return useSyncExternalStore(subscribe, () => now, () => 0);
}

export function FollowUpDue({ dueDate, dueAt }: Pick<NextLeadFollowUp, "dueDate" | "dueAt">) {
  const locale = useLocale();
  return dueAt === undefined ? (
    <time dateTime={dueDate}>
      <bdi>{formatDate(dueDate + "T00:00:00Z", locale, { dateStyle: "medium", timeZone: "UTC" })}</bdi>
    </time>
  ) : (
    <time dateTime={new Date(dueAt).toISOString()}>
      <bdi>{formatDate(dueAt, locale, { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone })}</bdi>
    </time>
  );
}

export function FollowUpTiming({ followUp, now }: {
  followUp: Pick<NextLeadFollowUp, "dueDate" | "dueAt">;
  now: number;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const timing = now === 0 ? "scheduled" : leadFollowUpTiming(followUp.dueDate, followUp.dueAt, now);
  return <Badge className={timingClasses[timing]}>{t(timing)}</Badge>;
}

export function LeadFollowUpSummary({ followUp, className }: { followUp: NextLeadFollowUp; className?: string }) {
  const t = useTranslations("leadsInbox.followUps");
  const now = useLeadFollowUpClock();
  return (
    <div className={cn("grid min-w-0 gap-1 text-xs text-[#50676b]", className)}>
      <div className="flex min-w-0 items-start gap-1.5 font-semibold text-[#29464b]">
        <CalendarClock aria-hidden="true" className="size-3.5 shrink-0" />
        <bdi className="line-clamp-2 wrap-anywhere">{followUp.title ?? t("next")}</bdi>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <FollowUpDue {...followUp} />
        <FollowUpTiming followUp={followUp} now={now} />
      </div>
    </div>
  );
}
