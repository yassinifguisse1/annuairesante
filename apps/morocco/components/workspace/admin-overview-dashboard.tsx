import type { FunctionReturnType } from "convex/server";
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  ChevronDown,
  CircleCheck,
  ClipboardCheck,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminOverviewChart, type AdminOverviewChartRow } from "@/components/workspace/admin-overview-chart";
import { AdminPageHeading } from "@/components/workspace/admin-review-ui";
import type { api } from "@/convex/_generated/api";
import { ADMIN_REVIEW_MODULES } from "@/domain/admin-navigation";
import { formatDate, formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Overview = FunctionReturnType<typeof api.adminOverview.queries.getOverview>;
type QueueKey = keyof typeof ADMIN_REVIEW_MODULES;
type StatKey = QueueKey | "published" | "publishedCompanies";
type Count = NonNullable<Overview["publishedProfessionals"]>;
type ReviewQueue = { key: QueueKey; queue: NonNullable<Overview[QueueKey]> };
type DashboardTranslations = Awaited<ReturnType<typeof getTranslations<"workspace.admin.dashboard">>>;

const styles = {
  moderation: { Icon: Stethoscope, accent: "bg-[#e8f4f0] text-[#155e57]" },
  companyModeration: { Icon: Building2, accent: "bg-[#eeeaf7] text-[#554274]" },
  verification: { Icon: ShieldCheck, accent: "bg-[#eaf0fb] text-[#334e7a]" },
  claims: { Icon: ClipboardCheck, accent: "bg-[#fff1dc] text-[#805020]" },
  published: { Icon: BadgeCheck, accent: "bg-[#eef3e7] text-[#456136]" },
  publishedCompanies: { Icon: BadgeCheck, accent: "bg-[#eef3e7] text-[#456136]" },
} satisfies Record<StatKey, { Icon: typeof BadgeCheck; accent: string }>;

const queueKeys = Object.keys(ADMIN_REVIEW_MODULES) as QueueKey[];
const panelClass = "min-w-0 rounded-2xl border border-[#dce6e3] bg-white shadow-[0_1px_2px_rgba(18,50,54,0.035)]";
const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]";
const dateOptions = {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Casablanca",
} as const;

function AdminDate({ value, locale }: { value: number; locale: AppLocale }) {
  return (
    <time className="text-xs leading-5 text-[#50676b]" dateTime={new Date(value).toISOString()}>
      <bdi>{formatDate(value, locale, dateOptions)}</bdi>
    </time>
  );
}

function AdminCount({ value, locale, t }: {
  value: Count;
  locale: AppLocale;
  t: DashboardTranslations;
}) {
  const count = formatNumber(value.count, locale);
  if (!value.capped) return <bdi>{count}</bdi>;

  return (
    <>
      <bdi aria-hidden="true">{t("cappedDisplay", { count })}</bdi>
      <span className="sr-only">{t("cappedAccessible", { count })}</span>
    </>
  );
}

export async function AdminOverviewDashboard({ locale, overview }: {
  locale: AppLocale;
  overview: Overview | null;
}) {
  const t = await getTranslations({ locale, namespace: "workspace.admin.dashboard" });
  const queues: ReviewQueue[] = overview ? queueKeys.flatMap((key) => {
    const queue = overview[key];
    return queue ? [{ key, queue }] : [];
  }) : [];

  const stats: { key: StatKey; count: Count }[] =
    queues.map(({ key, queue }) => ({ key, count: queue.pending }));
  if (overview?.publishedProfessionals) {
    stats.push({ key: "published", count: overview.publishedProfessionals });
  }
  if (overview?.publishedCompanies) {
    stats.push({ key: "publishedCompanies", count: overview.publishedCompanies });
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

      {overview === null ? (
        <section className={`${panelClass} p-5`}>
          <h2 className="font-semibold">{t("unavailableTitle")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#456267]">{t("unavailableDescription")}</p>
        </section>
      ) : (
        <>
          {stats.length > 0 && (
            <section aria-labelledby="admin-metrics-title">
              <h2 className="sr-only" id="admin-metrics-title">{t("metrics")}</h2>
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.75rem),1fr))] gap-3 @3xl:grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]">
                {stats.map(({ key, count }) => {
                  const { Icon, accent } = styles[key];
                  return (
                    <div className={`${panelClass} grid content-start gap-3 p-4 sm:p-5`} key={key}>
                      <dt className="flex min-w-0 items-center gap-2.5 text-sm leading-5 font-semibold text-[#345459]">
                        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${accent}`}>
                          <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 wrap-anywhere">{t(`stats.${key}`)}</span>
                      </dt>
                      <dd className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-4xl leading-none font-semibold text-[#172e32] tabular-nums">
                        <AdminCount locale={locale} t={t} value={count} />
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          )}

          <div className={cn("grid min-w-0 items-start gap-4 sm:gap-5", chartRows.length > 0 && "@3xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]")}>
            {chartRows.length > 0 && <AdminOverviewChart locale={locale} mode={showPublication ? "publication" : "review"} rows={chartRows} />}
            <PendingReviews locale={locale} queues={queues} t={t} />
          </div>
        </>
      )}
    </div>
  );
}

function PendingReviews({ queues, locale, t }: {
  queues: ReviewQueue[];
  locale: AppLocale;
  t: DashboardTranslations;
}) {
  const pendingQueues = queues.filter(({ queue }) => queue.pending.count > 0);
  const count = pendingQueues.reduce((total, { queue }) => total + queue.pending.count, 0);
  const capped = pendingQueues.some(({ queue }) => queue.pending.capped);
  const Icon = queues.length > 0 && count === 0 ? CircleCheck : ClipboardCheck;

  return (
    <section aria-labelledby="admin-review-title">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex items-center gap-2.5">
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", count > 0 ? styles.claims.accent : styles.moderation.accent)}>
              <Icon aria-hidden="true" size={18} />
            </span>
            <CardTitle className="text-lg" id="admin-review-title">{t("reviewTitle")}</CardTitle>
          </div>
          {count > 0 && (
            <span className="rounded-lg bg-[#fff1dc] px-2.5 py-1 text-sm font-semibold text-[#805020] tabular-nums">
              <AdminCount locale={locale} t={t} value={{ count, capped }} />
            </span>
          )}
        </CardHeader>
        {pendingQueues.length === 0 ? (
          <CardContent className="px-4 pt-2 pb-4 sm:px-5">
            <CardDescription>{t(queues.length ? "queueEmpty" : "noQueues")}</CardDescription>
          </CardContent>
        ) : (
          <div className="mt-3 divide-y divide-[#e5ecea] border-t border-[#e5ecea]">
            {pendingQueues.map(({ key, queue }) => {
              const pathname = ADMIN_REVIEW_MODULES[key].href;
              const targetKinds = [...new Set(queue.tasks.map((task) => task.targetKind))];
              const links = (key === "claims" || key === "verification") && targetKinds.length > 0
                ? targetKinds.map((kind) => ({
                    href: { pathname, query: { type: kind, status: "pending_review" } },
                    label: t(`filteredLinks.${key}.${kind}`),
                  }))
                : [{ href: pathname, label: t(`links.${key}`) }];

              return (
                <details className="group" key={key} name="admin-review-queue">
                  <summary className={cn("flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold text-[#172e32] hover:bg-[#f4f8f7] sm:px-5 [&::-webkit-details-marker]:hidden", focusClass)}>
                    <span className="min-w-0 flex-1 wrap-anywhere">{t(`queues.${key}`)}</span>
                    <span className="rounded-md bg-[#edf4f1] px-2 py-0.5 text-xs text-[#345459] tabular-nums">
                      <AdminCount locale={locale} t={t} value={queue.pending} />
                    </span>
                    <ChevronDown aria-hidden="true" className="shrink-0 text-[#50676b] group-open:rotate-180" size={16} />
                  </summary>
                  <div className="px-4 pb-2 sm:px-5">
                    {queue.tasks.length > 0 && (
                      <>
                        <p className="mb-2 text-xs text-[#50676b]">{t("reviewDescription")}</p>
                        <ul className="space-y-1">
                          {queue.tasks.map((task) => (
                            <li className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-lg bg-[#f4f8f7] px-2.5 py-2" key={task.id}>
                              <p className="min-w-0 text-sm leading-5 text-[#243e42] wrap-anywhere">
                                {task.targetName ? (
                                  <>
                                    <bdi>{task.targetName}</bdi>
                                    <span className="block text-xs text-[#50676b]">{t(`targets.${task.targetKind}`)}</span>
                                  </>
                                ) : t(`targets.${task.targetKind}`)}
                              </p>
                              <AdminDate locale={locale} value={task.updatedAt} />
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className="flex flex-wrap gap-x-4">
                      {links.map(({ href, label }) => (
                        <Link
                          className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline", focusClass)}
                          href={href}
                          key={label}
                        >
                          {label}
                          <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={15} />
                        </Link>
                      ))}
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </Card>
    </section>
  );
}
