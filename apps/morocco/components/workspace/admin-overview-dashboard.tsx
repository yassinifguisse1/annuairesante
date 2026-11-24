import type { FunctionReturnType } from "convex/server";
import {
  ArrowUpRight,
  BadgeCheck,
  ClipboardCheck,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import type { api } from "@/convex/_generated/api";
import { ADMIN_REVIEW_MODULES } from "@/domain/admin-navigation";
import { formatDate, formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";

type Overview = FunctionReturnType<typeof api.adminOverview.queries.getOverview>;
type QueueKey = keyof typeof ADMIN_REVIEW_MODULES;
type StatKey = QueueKey | "published";

const styles = {
  moderation: { Icon: Stethoscope, accent: "bg-[#e8f4f0] text-[#155e57]" },
  verification: { Icon: ShieldCheck, accent: "bg-[#eaf0fb] text-[#334e7a]" },
  claims: { Icon: ClipboardCheck, accent: "bg-[#fff1dc] text-[#805020]" },
  published: { Icon: BadgeCheck, accent: "bg-[#eef3e7] text-[#456136]" },
};

const queueKeys = Object.keys(ADMIN_REVIEW_MODULES) as QueueKey[];
const panelClass = "min-w-0 rounded-2xl border border-[#dce6e3] bg-white shadow-[0_1px_2px_rgba(18,50,54,0.035)]";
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

export async function AdminOverviewDashboard({ locale, overview }: {
  locale: AppLocale;
  overview: Overview | null;
}) {
  const t = await getTranslations({ locale, namespace: "workspace.admin.dashboard" });
  const queues = overview ? queueKeys.flatMap((key) => {
    const queue = overview[key];
    return queue ? [{ key, queue }] : [];
  }) : [];

  const stats: { key: StatKey; count: NonNullable<Overview["publishedProfessionals"]> }[] =
    queues.map(({ key, queue }) => ({ key, count: queue.pending }));
  if (overview?.publishedProfessionals) {
    stats.push({ key: "published", count: overview.publishedProfessionals });
  }

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4vw,2.9rem)] leading-tight font-semibold tracking-[-0.04em] text-[#172e32] text-balance">
          {t("title")}
        </h1>
        <p className="mt-1.5 max-w-2xl text-pretty text-sm leading-6 text-[#456267] sm:text-base">
          {t("description")}
        </p>
      </header>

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
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-3">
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
                        {count.capped ? (
                          <>
                            <bdi aria-hidden="true">{t("cappedDisplay", { count: formatNumber(count.count, locale) })}</bdi>
                            <span className="sr-only">{t("cappedAccessible", { count: formatNumber(count.count, locale) })}</span>
                          </>
                        ) : formatNumber(count.count, locale)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          )}

          {queues.length > 0 ? (
            <section aria-labelledby="admin-review-title" className={`${panelClass} p-4 sm:p-5`}>
              <h2 className="text-lg font-semibold text-[#172e32]" id="admin-review-title">{t("reviewTitle")}</h2>
              <p className="mt-0.5 text-sm leading-6 text-[#456267]">{t("reviewDescription")}</p>
              <div className="mt-4 divide-y divide-[#e5ecea]">
                {queues.map(({ key, queue }) => {
                  const pathname = ADMIN_REVIEW_MODULES[key].href;
                  const targetKinds = [...new Set(queue.tasks.map((task) => task.targetKind))];
                  const links = key !== "moderation" && targetKinds.length > 0
                    ? targetKinds.map((kind) => ({
                        href: { pathname, query: { type: kind, status: "pending_review" } },
                        label: t(`filteredLinks.${key}.${kind}`),
                      }))
                    : [{ href: pathname, label: t(`links.${key}`) }];

                  return (
                    <section aria-labelledby={`admin-queue-${key}`} className="py-3 first:pt-0 last:pb-0" key={key}>
                      <div className="flex flex-wrap items-center justify-between gap-x-3">
                        <h3 className="text-sm font-semibold text-[#172e32]" id={`admin-queue-${key}`}>
                          {t(`queues.${key}`)}
                        </h3>
                        <div className="flex flex-wrap gap-x-4">
                          {links.map(({ href, label }) => (
                            <Link
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
                              href={href}
                              key={label}
                            >
                              {label}
                              <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={15} />
                            </Link>
                          ))}
                        </div>
                      </div>
                      {queue.tasks.length === 0 ? (
                        <p className="text-sm leading-6 text-[#50676b]">{t("queueEmpty")}</p>
                      ) : (
                        <ul className="space-y-1">
                          {queue.tasks.map((task) => (
                            <li className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-[#f4f8f7] px-3 py-2" key={task.id}>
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
                      )}
                    </section>
                  );
                })}
              </div>
            </section>
          ) : (
            <p className={`${panelClass} p-5 text-sm text-[#50676b]`}>{t("noQueues")}</p>
          )}
        </>
      )}
    </div>
  );
}
