"use client";

import { usePaginatedQuery } from "convex/react";
import { ArrowRight, CalendarClock, History, Inbox, RefreshCcw, StickyNote, UserRoundCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadProviderRef } from "@/convex/leads/validators";
import { formatDate } from "@/i18n/format";

const PAGE_SIZE = 10;

function frontier(page: { status: string; results: readonly { createdAt: number }[] }) {
  return page.status === "Exhausted" ? -Infinity : page.results.at(-1)?.createdAt ?? Infinity;
}

export function LeadActivityTimeline({ leadId, provider, leadCreatedAt }: {
  leadId: Id<"leads">;
  provider: LeadProviderRef;
  leadCreatedAt: number;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const scope = { leadId, provider };
  const activity = usePaginatedQuery(api.leads.activity.listLeadActivity, scope, { initialNumItems: PAGE_SIZE });
  const statusEvents = usePaginatedQuery(api.leads.queries.getLeadStatusHistory, scope, { initialNumItems: PAGE_SIZE });
  const activityFrontier = frontier(activity);
  const statusFrontier = frontier(statusEvents);
  // Each cursor independently guarantees a prefix. Show the common prefix so
  // loading older pages never backfills a newer event into displayed history.
  const cutoff = Math.max(activityFrontier, statusFrontier);
  const items = [
    ...activity.results,
    ...statusEvents.results.map((event) => ({ ...event, kind: "status_changed" as const, dueAt: null })),
    { id: "received", kind: "lead_received" as const, createdAt: leadCreatedAt, actorDisplayName: null, dueAt: null },
  ].filter((item) => item.createdAt >= cutoff).sort((a, b) => b.createdAt - a.createdAt);
  const initial = cutoff === Infinity;
  const loading = initial || activity.isLoading || statusEvents.isLoading;

  function loadMore() {
    if (activityFrontier === cutoff) activity.loadMore(PAGE_SIZE);
    if (statusFrontier === cutoff) statusEvents.loadMore(PAGE_SIZE);
  }

  function date(timestamp: number) {
    return formatDate(timestamp, locale, { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone });
  }

  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><History aria-hidden="true" size={18} /></span>
        <CardTitle>{t("activity.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        {initial ? <output className="text-sm text-[#50676b]">{t("activity.loading")}</output> : (
          <ol className="ms-3 border-s border-[#d7e6de]" aria-label={t("activity.title")}>
            {items.map((item) => {
              const Icon = item.kind === "lead_received" ? Inbox
                : item.kind === "status_changed" ? RefreshCcw
                  : item.kind.startsWith("note_") ? StickyNote
                    : item.kind.startsWith("follow_up_") ? CalendarClock : UserRoundCheck;
              return (
                <li className="relative grid min-w-0 gap-1 pb-5 ps-6 last:pb-1" key={item.id}>
                  <span className="absolute -start-3 top-0 grid size-6 place-items-center rounded-full border border-[#cde3da] bg-[#edf6f2] text-[#087f78] ring-4 ring-white">
                    <Icon aria-hidden="true" size={13} />
                  </span>
                  {item.kind === "status_changed" ? (
                    <>
                      <span className="flex flex-wrap items-center gap-1.5" aria-hidden="true">
                        <LeadStatusBadge status={item.previousStatus} />
                        <ArrowRight className="text-[#567176] rtl:rotate-180" size={13} />
                        <LeadStatusBadge status={item.status} />
                      </span>
                      <span className="sr-only">{t("statusTransition", { before: t(`status.${item.previousStatus}`), after: t(`status.${item.status}`) })}</span>
                    </>
                  ) : <span className="text-sm font-semibold text-[#29464b]">{t(`activity.event.${item.kind}`)}</span>}
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-[#50676b]">
                    <time dateTime={new Date(item.createdAt).toISOString()}><bdi>{date(item.createdAt)}</bdi></time>
                    {item.actorDisplayName !== null && t.rich("activity.by", {
                      actor: (name) => <bdi className="font-semibold wrap-anywhere">{name}</bdi>,
                      name: item.actorDisplayName,
                    })}
                  </div>
                  {item.dueAt !== null && <p className="text-xs text-[#50676b]">{t("activity.due", { due: date(item.dueAt) })}</p>}
                  {"fromAssigneeDisplayName" in item && item.fromAssigneeDisplayName !== null && (
                    <p className="text-xs text-[#50676b]">{t.rich("activity.fromAssignee", {
                      assignee: (name) => <bdi className="font-semibold wrap-anywhere">{name}</bdi>,
                      name: item.fromAssigneeDisplayName,
                    })}</p>
                  )}
                  {"toAssigneeDisplayName" in item && item.toAssigneeDisplayName !== null && (
                    <p className="text-xs text-[#50676b]">{t.rich("activity.toAssignee", {
                      assignee: (name) => <bdi className="font-semibold wrap-anywhere">{name}</bdi>,
                      name: item.toAssigneeDisplayName,
                    })}</p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {!initial && cutoff !== -Infinity && (
          <Button className="mt-4" disabled={loading} onClick={loadMore} variant="outline">
            {t(loading ? "loadingMore" : "loadMore")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
