"use client";

import { useQuery } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { ArrowRight, ChartColumn, Inbox } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { LeadActivityChartSkeleton } from "@/components/loading/lead-skeletons";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ListingMetricCard, overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { api } from "@/convex/_generated/api";
import { formatDate, formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { leadMonthKey } from "@/lib/lead-calendar";

type OverviewQuery = typeof api.leads.queries.getLeadOverview;
type LeadOverview = FunctionReturnType<OverviewQuery>;

export function useListingLeadOverview(provider: FunctionArgs<OverviewQuery>["provider"] | null) {
  const [monthStart] = useState(() => leadMonthKey(Date.now()));
  return useQuery(api.leads.queries.getLeadOverview, provider ? { provider, monthStart } : "skip");
}

export function NewLeadMetric({ data, href }: { data: LeadOverview | undefined; href: string }) {
  const t = useTranslations("provider.listingOverview");
  const newLeads = data?.newLeads;

  return (
    <ListingMetricCard
      detail={t(
        !newLeads
          ? "loadingLeads"
          : newLeads.count === 0
            ? "noNewLeads"
            : "reviewNewLeads",
      )}
      href={{ pathname: href, query: { status: "new" } }}
      icon={Inbox}
      label={t("newLeadMetric")}
      value={newLeads ? t(newLeads.capped ? "leadCountCapped" : "leadCount", { count: newLeads.count }) : "—"}
    />
  );
}

export function ListingLeadActivity({ canView, data, href, locale }: {
  canView: boolean;
  data: LeadOverview | undefined;
  href: string;
  locale: AppLocale;
}) {
  const t = useTranslations("provider.listingOverview");
  const total = data?.months.reduce((sum, month) => sum + month.count, 0);
  const capped = data?.months.some((month) => month.capped);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 px-4 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className={overviewIconClass}><ChartColumn aria-hidden="true" size={18} /></span>
          <div className="min-w-0">
            <CardTitle className="text-lg">{t("leadActivity")}</CardTitle>
            {canView && <CardDescription>{t("leadActivityPeriod")}</CardDescription>}
          </div>
        </div>
        {total !== undefined && (
          <div className="text-end">
            <p className="text-2xl leading-none font-semibold tabular-nums"><bdi>{t(capped ? "leadCountCapped" : "leadCount", { count: total })}</bdi></p>
            <p className="mt-1 text-xs text-[#50676b]">{t("leadsReceived", { count: total })}</p>
          </div>
        )}
      </CardHeader>
      <CardContent className="px-3 sm:px-5">
        {!canView ? (
          <CardDescription className="px-1 sm:px-0">{t("leadsMemberAccess")}</CardDescription>
        ) : data === undefined ? (
          <LeadActivityChartSkeleton label={t("loadingLeadActivity")} />
        ) : (
          <>
            {total === 0 && <CardDescription className="px-1 sm:px-0">{t("emptyLeadActivity")}</CardDescription>}
            <LeadActivityChart locale={locale} months={data.months} />
          </>
        )}
      </CardContent>
      {canView && (
        <CardFooter className="border-t border-[#e6edeb] px-4 pt-1 pb-1 sm:px-5">
          <Link className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]" href={href}>
            {t("openLeads")}
            <ArrowRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={15} />
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}

function LeadActivityChart({ locale, months }: { locale: AppLocale; months: LeadOverview["months"] }) {
  const t = useTranslations("provider.listingOverview");
  const rtl = locale === "ar";
  const config = { count: { label: t("leadsReceivedLabel"), color: "#087f78" } };
  const monthLabel = (value: number, month: "short" | "long") =>
    formatDate(value, locale, { month, timeZone: "UTC", ...(month === "long" && { year: "numeric" }) });

  return (
    <>
      <ChartContainer className="h-52 w-full sm:h-60" config={config} dir="ltr">
        <BarChart accessibilityLayer data={months} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} title={t("leadActivity")}>
          <CartesianGrid stroke="#dce6e3" strokeDasharray="3 3" vertical={false} />
          <XAxis axisLine={false} dataKey="monthStart" interval={0} reversed={rtl} tickFormatter={(value: number) => monthLabel(value, "short")} tickLine={false} tickMargin={9} />
          <YAxis allowDecimals={false} axisLine={false} domain={[0, (max: number) => Math.max(4, max)]} orientation={rtl ? "right" : "left"} tickFormatter={(value: number) => formatNumber(value, locale)} tickLine={false} tickMargin={6} width={34} />
          <ChartTooltip
            content={(props) => (
              <ChartTooltipContent
                {...props}
                dir={rtl ? "rtl" : "ltr"}
                labelFormatter={(value) => monthLabel(Number(value), "long")}
                valueFormatter={(value, datum) => t((datum as { capped?: boolean } | undefined)?.capped ? "leadCountCapped" : "leadCount", { count: value })}
              />
            )}
            cursor={{ fill: "#edf7f3" }}
            isAnimationActive={false}
          />
          <Bar dataKey="count" fill="var(--color-count)" isAnimationActive={false} maxBarSize={56} radius={[5, 5, 0, 0]} />
        </BarChart>
      </ChartContainer>
      <dl aria-label={t("leadActivity")} className="sr-only">
        {months.map(({ monthStart, count, capped }) => (
          <div key={monthStart}>
            <dt>{monthLabel(monthStart, "long")}</dt>
            <dd>{t(capped ? "leadCountCapped" : "leadCount", { count })}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
