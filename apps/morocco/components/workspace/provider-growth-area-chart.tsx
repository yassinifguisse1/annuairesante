"use client";

import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { ProviderGrowthSeries } from "@/domain/admin-overview";
import type { AppLocale } from "@/i18n/locales";

function formatMonth(timestamp: number, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  }).format(timestamp);
}

export function ProviderGrowthAreaChart({
  companyLabel,
  description,
  locale,
  professionalLabel,
  series,
  title,
}: {
  companyLabel: string;
  description: string;
  locale: AppLocale;
  professionalLabel: string;
  series: ProviderGrowthSeries;
  title: string;
}) {
  const data = series.buckets.map((bucket) => ({
    month: formatMonth(bucket.startAt, locale),
    professionals: bucket.professionals,
    companies: bucket.companies,
  }));
  const config = {
    professionals: {
      label: professionalLabel,
      color: "#087f78",
    },
    companies: {
      label: companyLabel,
      color: "#c88743",
    },
  } satisfies ChartConfig;

  return (
    <div className="min-w-0">
      <ChartContainer
        aria-label={`${title}. ${description}`}
        className="h-[16rem] min-h-[16rem] w-full aspect-auto text-[0.68rem] [&_.recharts-cartesian-axis-tick_text]:fill-[#6b8185] [&_.recharts-cartesian-grid_line]:stroke-[#dfe9e6]"
        config={config}
        role="img"
      >
        <AreaChart
          accessibilityLayer
          data={data}
          margin={{ left: 4, right: 12, top: 12 }}
        >
          <CartesianGrid strokeDasharray="5 6" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="month"
            interval="preserveStartEnd"
            minTickGap={18}
            tickLine={false}
            tickMargin={10}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                className="border-[#142d3220] bg-white text-[#1b3034] shadow-[0_12px_32px_rgba(20,45,50,0.14)]"
                indicator="dot"
              />
            }
            cursor={false}
          />
          <Area
            dataKey="professionals"
            fill="var(--color-professionals)"
            fillOpacity={0.2}
            isAnimationActive={false}
            stroke="var(--color-professionals)"
            strokeWidth={2.5}
            type="linear"
          />
          <Area
            dataKey="companies"
            fill="var(--color-companies)"
            fillOpacity={0.12}
            isAnimationActive={false}
            stroke="var(--color-companies)"
            strokeWidth={2.25}
            type="linear"
          />
          <ChartLegend
            content={
              <ChartLegendContent className="text-[0.7rem] font-[690] text-[#526b6f]" />
            }
          />
        </AreaChart>
      </ChartContainer>
      <div className="sr-only">
        <p>{description}</p>
        <ul>
          {series.buckets.map((bucket) => (
            <li key={bucket.period}>
              {`${formatMonth(bucket.startAt, locale)} — ${professionalLabel}: ${new Intl.NumberFormat(locale).format(bucket.professionals)}; ${companyLabel}: ${new Intl.NumberFormat(locale).format(bucket.companies)}`}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
