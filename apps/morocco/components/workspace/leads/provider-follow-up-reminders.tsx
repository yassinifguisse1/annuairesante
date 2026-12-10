"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { CalendarClock, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { FollowUpRemindersSkeleton } from "@/components/loading/lead-skeletons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadFollowUpSummary, useLeadFollowUpClock } from "@/components/workspace/leads/lead-follow-up-summary";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { api } from "@/convex/_generated/api";
import type { LeadProviderRef } from "@/convex/leads/validators";
import { Link } from "@/i18n/navigation";
import { leadFollowUpDeadline } from "@/lib/lead-calendar";
import { pathnames } from "@/routing/pathnames";

type ReminderGroup = FunctionReturnType<typeof api.leads.followUps.getProviderFollowUps>["overdue"];

export function ProviderFollowUpReminders({ provider, slug, leadHref: customLeadHref }: {
  provider: LeadProviderRef;
  slug: string;
  /** Overrides the detail link (the Sales inbox keeps its own route state). */
  leadHref?: (leadId: string) => string;
}) {
  const t = useTranslations("leadsInbox.followUps");
  const now = useLeadFollowUpClock();
  const [cutoff, setCutoff] = useState(0);
  // One row per open follow-up. Reading or refreshing the panel never generates
  // a second notification, and a reschedule or closure replaces the old state.
  const data = useQuery(api.leads.followUps.getProviderFollowUps, cutoff ? { provider, now: cutoff } : "skip");
  const next = data?.upcoming?.items[0];
  if (now > cutoff && (cutoff === 0 || (next && leadFollowUpDeadline(next.dueDate, next.dueAt) < now))) {
    setCutoff(now);
  }
  const defaultLeadHref = provider.kind === "professional" ? pathnames.workspaceProfessionalLead : pathnames.workspaceCompanyLead;
  const leadHref = (listingSlug: string, leadId: string) => customLeadHref?.(leadId) ?? defaultLeadHref(listingSlug, leadId);

  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><CalendarClock aria-hidden="true" size={18} /></span>
        <CardTitle>{t("reminders")}</CardTitle>
      </CardHeader>
      <CardContent>
        {!now || data === undefined ? <FollowUpRemindersSkeleton label={t("loading")} />
          : data.overdue.items.length === 0 && data.upcoming.items.length === 0
            ? <p className="text-sm text-[#50676b]">{t("empty")}</p>
            : (
              <div className="grid gap-4 sm:grid-cols-2">
                <ReminderList group={data.overdue} href={(leadId) => leadHref(slug, leadId)} kind="overdue" />
                <ReminderList group={data.upcoming} href={(leadId) => leadHref(slug, leadId)} kind="scheduled" />
              </div>
            )}
      </CardContent>
    </Card>
  );
}

function ReminderList({ group, href, kind }: {
  group: ReminderGroup;
  href: (leadId: string) => string;
  kind: "overdue" | "scheduled";
}) {
  const t = useTranslations("leadsInbox.followUps");
  return (
    <section className="min-w-0 rounded-xl border border-[#dce6e3] bg-[#fbfcfb] px-3 py-3">
      <h3 className="px-1 text-sm font-semibold text-[#29464b]">{t(kind)}</h3>
      {group.items.length === 0 ? <p className="px-1 pt-2 text-xs text-[#50676b]">{t(kind === "overdue" ? "noOverdue" : "noUpcoming")}</p> : (
        <ul className="mt-1 divide-y divide-[#e1eae5]">
          {group.items.map((item) => (
            <li key={item.id}>
              <Link className="flex min-w-0 items-center justify-between gap-2 rounded-md px-1 py-2.5 hover:bg-[#eef6f1] focus-visible:outline-2 focus-visible:outline-[#087f78]" href={href(item.leadId)} prefetch={false}>
                <div className="grid min-w-0 gap-1">
                  <bdi className="line-clamp-1 text-sm font-semibold wrap-anywhere text-[#09645f]">{item.contactName}</bdi>
                  <LeadFollowUpSummary followUp={item} />
                </div>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#09645f] rtl:-scale-x-100" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {group.hasMore && <p className="px-1 pt-2 text-xs text-[#50676b]">{t("moreReminders")}</p>}
    </section>
  );
}
