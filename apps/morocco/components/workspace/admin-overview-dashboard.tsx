import type { FunctionReturnType } from "convex/server";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  MessageSquareWarning,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  activityDateOptions,
  activityKindColors,
  activityLabel,
  type AdminActivity,
} from "@/components/workspace/admin-activity-display";
import { AdminOverviewChart, type AdminOverviewChartRow } from "@/components/workspace/admin-overview-chart";
import { AdminPageHeading } from "@/components/workspace/admin-review-ui";
import type { api } from "@/convex/_generated/api";
import { ADMIN_REVIEW_MODULES } from "@/domain/admin-navigation";
import { formatDate, formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

type Overview = FunctionReturnType<typeof api.adminOverview.queries.getOverview>;
type QueueKey = keyof typeof ADMIN_REVIEW_MODULES;
type Count = NonNullable<Overview["publishedProfessionals"]>;
type ReviewQueue = { key: QueueKey; queue: NonNullable<Overview[QueueKey]> };
type ReviewTask = ReviewQueue["queue"]["tasks"][number];
type DashboardTranslations = Awaited<ReturnType<typeof getTranslations<"workspace.admin.dashboard">>>;
type ActivityPreview = AdminActivity | null | undefined;

const metricStyles = {
  moderation: { Icon: Stethoscope, accent: "bg-[#e8f4f0] text-[#155e57]" },
  companyModeration: { Icon: Building2, accent: "bg-[#eeeaf7] text-[#554274]" },
  verification: { Icon: ShieldCheck, accent: "bg-[#eaf0fb] text-[#334e7a]" },
  claims: { Icon: ClipboardCheck, accent: "bg-[#fff1dc] text-[#805020]" },
  published: { Icon: BadgeCheck, accent: "bg-[#eef3e7] text-[#456136]" },
  publishedCompanies: { Icon: BadgeCheck, accent: "bg-[#eef3e7] text-[#456136]" },
  listingRequests: { Icon: MessageSquareWarning, accent: "bg-[#fdecec] text-[#7a3434]" },
};

const activityIcons = { claim: ClipboardCheck, verification: ShieldCheck, authorization: Activity };
const queueKeys = Object.keys(ADMIN_REVIEW_MODULES) as QueueKey[];
const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]";
const actionClass = `inline-flex min-h-11 w-fit shrink-0 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-[#09645f] transition-colors hover:bg-[#e8f4f0] ${focusClass}`;

function reviewQueueHref(key: QueueKey, type?: ReviewTask["targetKind"]) {
  const pathname = ADMIN_REVIEW_MODULES[key].href;
  if (key === "verification" || key === "claims") {
    return { pathname, query: { type: type ?? "professional", status: "pending_review" } };
  }
  return pathname;
}

function AdminCount({ value, locale, t }: { value: Count; locale: AppLocale; t: DashboardTranslations }) {
  const count = formatNumber(value.count, locale);
  if (!value.capped) return <bdi>{count}</bdi>;
  return (
    <>
      <bdi aria-hidden="true">{t("cappedDisplay", { count })}</bdi>
      <span className="sr-only">{t("cappedAccessible", { count })}</span>
    </>
  );
}

export async function AdminOverviewDashboard({ activity, locale, overview }: {
  activity: ActivityPreview;
  locale: AppLocale;
  overview: Overview | null;
}) {
  const t = await getTranslations({ locale, namespace: "workspace.admin.dashboard" });
  const queues: ReviewQueue[] = overview ? queueKeys.flatMap((key) => {
    const queue = overview[key];
    return queue ? [{ key, queue }] : [];
  }) : [];

  const stats: { key: keyof typeof metricStyles; count: Count; href: ComponentProps<typeof Link>["href"] }[] =
    queues.map(({ key, queue }) => ({
      key,
      count: queue.pending,
      href: reviewQueueHref(key, queue.tasks[0]?.targetKind),
    }));

  if (overview?.publishedProfessionals) {
    stats.push({
      key: "published",
      count: overview.publishedProfessionals,
      href: { pathname: pathnames.workspaceAdminProfessionals, query: { view: "published", status: "published" } },
    });
  }
  if (overview?.publishedCompanies) {
    stats.push({
      key: "publishedCompanies",
      count: overview.publishedCompanies,
      href: { pathname: pathnames.workspaceAdminCompanies, query: { view: "published", status: "published" } },
    });
  }

  if (overview?.openListingRequests) {
    stats.push({
      key: "listingRequests",
      count: overview.openListingRequests,
      href: { pathname: pathnames.workspaceAdminRequests, query: { status: "new" } },
    });
  }

  const publicationRows: AdminOverviewChartRow[] = overview ? [
    {
      label: t("chartProfessionals"),
      published: overview.publishedProfessionals,
      pending: overview.moderation?.pending ?? null,
    },
    {
      label: t("chartCompanies"),
      published: overview.publishedCompanies,
      pending: overview.companyModeration?.pending ?? null,
    },
  ].filter(({ published, pending }) => published !== null || pending !== null) : [];
  const showPublication = publicationRows.some(({ published }) => published !== null);
  const chartRows = showPublication ? publicationRows : queues.map(({ key, queue }) => ({
    label: t(`chartQueues.${key}`),
    published: null,
    pending: queue.pending,
  }));

  return (
    <div className="@container grid gap-5 sm:gap-6">
      <AdminPageHeading description={t("description")} title={t("title")} />

      {stats.length > 0 && (
        <section aria-labelledby="admin-metrics-title">
          <h2 className="sr-only" id="admin-metrics-title">{t("metrics")}</h2>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.25rem),1fr))] gap-3">
            {stats.map(({ key, count, href }) => {
              const { Icon, accent } = metricStyles[key];
              return (
                <li className="min-w-0" key={key}>
                  <Link className={cn("group block h-full rounded-2xl", focusClass)} href={href} prefetch={false}>
                    <Card className="grid h-full grid-rows-[auto_1fr_auto] gap-2.5 p-3.5 transition-colors group-hover:border-[#9ebfb7] group-hover:bg-[#f3f9f6] sm:p-4">
                      <div className="flex items-start justify-between gap-2">
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", accent)}>
                          <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
                        </span>
                        <ArrowUpRight aria-hidden="true" className="mt-0.5 shrink-0 text-[#50676b] group-hover:text-[#09645f] rtl:-scale-x-100" size={16} />
                      </div>
                      <span className="text-sm leading-5 font-semibold text-[#345459] wrap-anywhere">{t(`stats.${key}`)}</span>
                      <span className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-3xl leading-none font-semibold tabular-nums">
                        <AdminCount locale={locale} t={t} value={count} />
                      </span>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {overview?.listingQuality && (
        <section aria-labelledby="admin-quality-title">
          <Card>
            <CardHeader>
              <CardTitle><h2 id="admin-quality-title">{t("quality.title")}</h2></CardTitle>
              <CardDescription>{t("quality.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 @xl:grid-cols-2">
                {overview.listingQuality.map(({ view, count, capped }) => (
                  <li key={view}>
                    <Link
                      className={cn("flex items-center justify-between gap-3 rounded-lg border border-[#dbe7e5] px-3 py-2 text-sm hover:border-[#9ebfb7] hover:bg-[#f3f9f6]", focusClass)}
                      href={{ pathname: pathnames.workspaceAdminQuality, query: { view } }}
                      prefetch={false}
                    >
                      <span className="font-semibold text-[#345459]">{t(`quality.views.${view}`)}</span>
                      <span className="font-semibold tabular-nums text-[#172e32]"><AdminCount locale={locale} t={t} value={{ count, capped }} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}

      <div className={cn("grid min-w-0 items-start gap-4 sm:gap-5", activity !== null && "@3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]")}>
        {overview === null ? (
          <Card>
            <CardHeader><CardTitle>{t("unavailableTitle")}</CardTitle></CardHeader>
            <CardContent><CardDescription>{t("unavailableDescription")}</CardDescription></CardContent>
          </Card>
        ) : (
          <div className="grid min-w-0 gap-4 sm:gap-5">
            <PendingReviews locale={locale} queues={queues} t={t} />
            {chartRows.length > 0 && (
              <AdminOverviewChart locale={locale} mode={showPublication ? "publication" : "review"} rows={chartRows} />
            )}
          </div>
        )}
        {activity !== null && <RecentActivity activity={activity} locale={locale} t={t} />}
      </div>
    </div>
  );
}

function PendingReviews({ queues, locale, t }: {
  queues: ReviewQueue[];
  locale: AppLocale;
  t: DashboardTranslations;
}) {
  const count = queues.reduce((total, { queue }) => total + queue.pending.count, 0);
  const capped = queues.some(({ queue }) => queue.pending.capped);
  const tasks = queues.flatMap(({ key, queue }) => queue.tasks.map((task) => ({ key, task })))
    .sort((a, b) => a.task.updatedAt - b.task.updatedAt || a.task.id.localeCompare(b.task.id))
    .slice(0, 5);

  return (
    <section aria-labelledby="admin-review-title">
      <Card>
        <CardHeader className="gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff1dc] text-[#805020]">
              <ClipboardCheck aria-hidden="true" size={18} />
            </span>
            <CardTitle className="flex-1 text-lg" id="admin-review-title">{t("reviewTitle")}</CardTitle>
            {count > 0 && (
              <Badge className="border-[#eed9bc] bg-[#fff1dc] text-[#805020] tabular-nums">
                <AdminCount locale={locale} t={t} value={{ count, capped }} />
              </Badge>
            )}
          </div>
          {tasks.length > 0 && <CardDescription>{t("reviewDescription")}</CardDescription>}
        </CardHeader>
        {tasks.length === 0 ? (
          <CardContent className="px-4 sm:px-5">
            <div className="flex items-center gap-3 rounded-xl border border-[#e0ece6] bg-[#f3f8f5] p-3.5">
              <CircleCheck aria-hidden="true" className="shrink-0 text-[#155e57]" size={20} />
              <CardDescription>{t(count > 0 ? "unavailableDescription" : queues.length > 0 ? "queueEmpty" : "noQueues")}</CardDescription>
            </div>
          </CardContent>
        ) : (
          <ol className="mt-4 divide-y divide-[#e5ecea] border-t border-[#e5ecea]">
            {tasks.map(({ key, task }) => {
              const direct = key === "companyModeration" && "targetSlug" in task && task.targetSlug;
              const href = direct ? pathnames.workspaceAdminCompanyDetail(direct) : reviewQueueHref(key, task.targetKind);
              const name = task.targetName ?? t(`targets.${task.targetKind}`);
              return (
                <li className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-4 py-3 sm:px-5" key={task.id}>
                  <div className="min-w-0 grow basis-40">
                    <p className="text-sm leading-5 font-semibold wrap-anywhere"><bdi>{name}</bdi></p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                      <Badge className={cn("rounded-md border-transparent py-0.5 leading-4", metricStyles[key].accent)}>
                        {t(`queues.${key}`)}
                      </Badge>
                      <time className="text-xs leading-5 text-[#50676b]" dateTime={new Date(task.updatedAt).toISOString()}>
                        {t("updatedOn", { date: formatDate(task.updatedAt, locale, activityDateOptions) })}
                      </time>
                    </div>
                  </div>
                  <Link className={actionClass} href={href} prefetch={false}>
                    {t(direct ? "reviewListing" : "openQueue")}
                    <span className="sr-only"> · <bdi>{name}</bdi></span>
                    <ChevronRight aria-hidden="true" className="rtl:rotate-180" size={15} />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </section>
  );
}

async function RecentActivity({ activity, locale, t }: {
  activity: AdminActivity | undefined;
  locale: AppLocale;
  t: DashboardTranslations;
}) {
  const eventText = await getTranslations({ locale, namespace: "workspace.admin.activity" });
  return (
    <section aria-labelledby="admin-recent-activity-title">
      <Card>
        <CardHeader className="px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8f4f0] text-[#155e57]">
              <Activity aria-hidden="true" size={18} />
            </span>
            <CardTitle className="text-lg" id="admin-recent-activity-title">{eventText("title")}</CardTitle>
          </div>
        </CardHeader>
        {activity?.events.length ? (
          <ol className="mt-4 divide-y divide-[#e5ecea] border-y border-[#e5ecea]">
            {activity.events.map((event) => {
              const Icon = activityIcons[event.kind];
              const name = "targetName" in event ? event.targetName : null;
              return (
                <li key={event.id}>
                  <Link
                    className="flex min-h-16 min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-[#f3f8f5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09645f] sm:px-5"
                    href={pathnames.workspaceAdminActivityDetail(event.id)}
                    prefetch={false}
                  >
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", activityKindColors[event.kind])}>
                      <Icon aria-hidden="true" size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-5 font-semibold wrap-anywhere">{eventText(activityLabel(event))}</p>
                      <p className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs leading-5 text-[#50676b]">
                        {name && <bdi className="wrap-anywhere">{name}</bdi>}
                        <time dateTime={new Date(event.occurredAt).toISOString()}>
                          <bdi>{formatDate(event.occurredAt, locale, activityDateOptions)}</bdi>
                        </time>
                      </p>
                    </div>
                    <ChevronRight aria-hidden="true" className="shrink-0 text-[#50676b] rtl:rotate-180" size={16} />
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <CardContent className="px-4 sm:px-5">
            <CardDescription>{activity ? eventText("empty") : t("activityUnavailable")}</CardDescription>
          </CardContent>
        )}
        {activity && (
          <CardFooter className="px-3 py-1.5 sm:px-4">
            <Link className={actionClass} href={pathnames.workspaceAdminActivity} prefetch={false}>
              {t("viewAllActivity")}
              <ChevronRight aria-hidden="true" className="rtl:rotate-180" size={15} />
            </Link>
          </CardFooter>
        )}
      </Card>
    </section>
  );
}
