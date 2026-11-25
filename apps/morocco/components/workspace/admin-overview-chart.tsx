"use client";

import { ChartColumn } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";

type Count = { count: number; capped: boolean };
export type AdminOverviewChartRow = { label: string; published: Count | null; pending: Count | null };

export function AdminOverviewChart({ rows, locale, mode }: {
  rows: AdminOverviewChartRow[];
  locale: AppLocale;
  mode: "publication" | "review";
}) {
  const t = useTranslations("workspace.admin.dashboard");
  const titleId = useId();
  const rtl = locale === "ar";
  const title = t(mode === "publication" ? "publicationChart" : "reviewChart");
  const config = {
    published: { label: t("chartPublished"), color: "#087f78" },
    pending: { label: t("chartPending"), color: "#a66a29" },
  };
  const series = (["published", "pending"] as const).filter((key) => rows.some((row) => row[key] !== null));
  const data = rows.map(({ label, published, pending }) => ({
    label,
    published: published?.count ?? null,
    pending: pending?.count ?? null,
    capped: { published: published?.capped, pending: pending?.capped },
  }));

  return (
    <Card aria-labelledby={titleId} role="region">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8f4f0] text-[#155e57]">
            <ChartColumn aria-hidden="true" size={18} />
          </span>
          <CardTitle className="text-lg" id={titleId}>{title}</CardTitle>
        </div>
        {series.length > 1 && (
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-[#50676b]">
            {series.map((key) => (
              <li className="flex items-center gap-1.5" key={key}>
                <span aria-hidden="true" className="size-2 rounded-[2px]" style={{ backgroundColor: config[key].color }} />
                {config[key].label}
              </li>
            ))}
          </ul>
        )}
      </CardHeader>
      <CardContent className="px-3 pt-3 pb-1 sm:px-5">
        <ChartContainer className="h-44 w-full sm:h-52" config={config} dir="ltr">
          <BarChart accessibilityLayer data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} title={title}>
            <CartesianGrid stroke="#dce6e3" strokeDasharray="3 3" vertical={false} />
            <XAxis axisLine={false} dataKey="label" interval={0} reversed={rtl} tickLine={false} tickMargin={9} />
            <YAxis allowDecimals={false} axisLine={false} domain={[0, (max: number) => Math.max(4, max)]} orientation={rtl ? "right" : "left"} tickFormatter={(value: number) => formatNumber(value, locale)} tickLine={false} width={34} />
            <ChartTooltip
              content={(props) => (
                <ChartTooltipContent
                  {...props}
                  dir={rtl ? "rtl" : "ltr"}
                  labelFormatter={String}
                  valueFormatter={(value, datum, key) => {
                    const capped = (datum as { capped?: Record<string, boolean> } | undefined)?.capped?.[key];
                    const count = formatNumber(value, locale);
                    return capped ? t("cappedDisplay", { count }) : count;
                  }}
                />
              )}
              cursor={{ fill: "#edf7f3" }}
              isAnimationActive={false}
            />
            {series.map((key) => (
              <Bar dataKey={key} fill={`var(--color-${key})`} isAnimationActive={false} key={key} maxBarSize={44} radius={[5, 5, 0, 0]} />
            ))}
          </BarChart>
        </ChartContainer>
        <dl aria-label={title} className="sr-only">
          {rows.flatMap((row) => series.map((key) => {
            const value = row[key];
            if (!value) return null;
            const count = formatNumber(value.count, locale);
            return (
              <div key={`${row.label}-${key}`}>
                <dt>{row.label} · {config[key].label}</dt>
                <dd>{value.capped ? t("cappedAccessible", { count }) : count}</dd>
              </div>
            );
          }))}
        </dl>
      </CardContent>
    </Card>
  );
}
