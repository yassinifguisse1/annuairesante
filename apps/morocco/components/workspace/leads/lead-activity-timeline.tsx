"use client";

import {
  CalendarClock,
  Inbox,
  RefreshCcw,
  StickyNote,
  UserRoundCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type {
  LeadActivityDto,
  LeadStatusActivityDto,
} from "@/convex/leads/crmValidators";
import { mergeLeadTimeline, type LeadTimelineItem } from "@/domain/lead-crm-display";
import { formatDate, formatTime } from "@/i18n/format";

export function LeadActivityTimeline({
  activity,
  leadCreatedAt,
  onLoadMore,
  paginationStatus,
  statusActivity,
}: {
  activity: LeadActivityDto[];
  leadCreatedAt: number;
  onLoadMore(): void;
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  statusActivity: LeadStatusActivityDto[];
}) {
  const t = useTranslations("leadCrm");
  const items = mergeLeadTimeline(activity, statusActivity, leadCreatedAt);

  return (
    <section className="rounded-xl border border-[#142d3214] bg-white p-4 min-[640px]:p-5" aria-labelledby="lead-activity-heading">
      <h2 className="text-lg font-[740] text-[#171d1f]" id="lead-activity-heading">{t("activity.title")}</h2>
      <p className="mt-1 text-sm text-[#567176]">{t("activity.description")}</p>
      {paginationStatus === "LoadingFirstPage" ? <p className="mt-5 text-sm text-[#567176]">{t("common.loading")}</p> : (
        <ol className="mt-5 grid gap-0" aria-label={t("activity.title")}>
          {items.map((item, index) => (
            <li className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-3 pb-5 last:pb-0" key={item.id}>
              {index < items.length - 1 ? (
                <span aria-hidden="true" className="absolute top-8 bottom-0 start-[0.95rem] w-px bg-[#142d3220]" />
              ) : null}
              <span aria-hidden="true" className="relative z-10 flex size-8 items-center justify-center rounded-full border border-[#b8d9d3] bg-[#eefaf7] text-[#087f78]">
                <ActivityIcon item={item} />
              </span>
              <div className="min-w-0 pt-1">
                <p className="font-bold text-[#29464b]"><ActivityDescription item={item} /></p>
                <p className="mt-1 text-xs text-[#567176]">
                  <ActivityTime timestamp={item.createdAt} />
                  {item.actor ? <> · {t(`actor.${item.actor}`)}</> : null}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore" ? (
        <button className={`${secondaryButtonClassName} mt-5`} disabled={paginationStatus === "LoadingMore"} onClick={onLoadMore} type="button">{paginationStatus === "LoadingMore" ? t("common.loading") : t("common.loadMore")}</button>
      ) : null}
    </section>
  );
}

function ActivityIcon({ item }: { item: LeadTimelineItem }) {
  if (item.kind === "lead_received") return <Inbox size={15} strokeWidth={1.8} />;
  if (item.kind === "status_changed") return <RefreshCcw size={15} strokeWidth={1.8} />;
  if (item.kind.startsWith("note_")) return <StickyNote size={15} strokeWidth={1.8} />;
  if (item.kind.startsWith("follow_up_")) return <CalendarClock size={15} strokeWidth={1.8} />;
  return <UserRoundCheck size={15} strokeWidth={1.8} />;
}

function ActivityDescription({ item }: { item: LeadTimelineItem }) {
  const t = useTranslations("leadCrm");
  const provider = useTranslations("provider");
  const locale = useLocale();
  if (item.kind === "lead_received") return t("activity.lead_received");
  if (item.kind === "status_changed") {
    return t("activity.status_changed", {
      from: t(`status.${item.fromStatus}` as never),
      to: t(`status.${item.toStatus}` as never),
    });
  }
  if (item.kind === "lead_assigned" && item.toAssignee !== null) {
    return t("activity.lead_assigned", {
      name: item.toAssignee.displayName,
      role: provider(`role.${item.toAssignee.role}`),
    });
  }
  if (
    item.kind === "lead_reassigned" &&
    item.fromAssignee !== null &&
    item.toAssignee !== null
  ) {
    return t("activity.lead_reassigned", {
      from: item.fromAssignee.displayName,
      to: item.toAssignee.displayName,
    });
  }
  if (item.kind === "lead_unassigned") {
    return t("activity.lead_unassigned", {
      name: item.fromAssignee?.displayName ?? t("activity.formerAssignee"),
    });
  }
  if (item.dueAt !== null && item.kind.startsWith("follow_up_")) {
    const due = `${formatDate(item.dueAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} · ${formatTime(item.dueAt, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}`;
    if (item.kind === "follow_up_scheduled") return t("activity.follow_up_scheduled", { due });
    if (item.kind === "follow_up_rescheduled") return t("activity.follow_up_rescheduled", { due });
    if (item.kind === "follow_up_completed") return t("activity.follow_up_completed", { due });
    if (item.kind === "follow_up_cancelled") return t("activity.follow_up_cancelled", { due });
  }
  return t(`activity.${item.kind}` as never);
}

function ActivityTime({ timestamp }: { timestamp: number }) {
  const locale = useLocale();
  return <time dateTime={new Date(timestamp).toISOString()}>{formatDate(timestamp, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} · {formatTime(timestamp, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}</time>;
}
