"use client";

import { createContext, useContext, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { ResponsiveContainer, Tooltip, type TooltipContentProps } from "recharts";

import { cn } from "@/lib/utils";

// shadcn/ui Chart primitives, adapted to the workspace theme.
export type ChartConfig = Record<string, { label: ReactNode; color: string }>;
const ChartContext = createContext<ChartConfig>({});

export function ChartContainer({ config, children, className, style, ...props }: ComponentProps<"div"> & {
  config: ChartConfig;
  children: ComponentProps<typeof ResponsiveContainer>["children"];
}) {
  const colors = Object.fromEntries(Object.entries(config).map(([key, { color }]) => [`--color-${key}`, color]));

  return (
    <ChartContext.Provider value={config}>
      <div
        className={cn("flex aspect-video min-w-0 justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-[#50676b] [&_.recharts-surface:focus-visible]:outline-2 [&_.recharts-surface:focus-visible]:outline-[#09645f]", className)}
        data-slot="chart"
        style={{ ...colors, ...style } as CSSProperties}
        {...props}
      >
        <ResponsiveContainer initialDimension={{ width: 320, height: 200 }}>
          {children}
        </ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

export const ChartTooltip = Tooltip;

export function ChartTooltipContent({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter,
  dir,
}: Pick<TooltipContentProps, "active" | "payload" | "label"> & {
  labelFormatter: (label: string | number) => string;
  valueFormatter: (value: number, datum: unknown, series: string) => string;
  dir?: "rtl" | "ltr";
}) {
  const config = useContext(ChartContext);
  if (!active || payload.length === 0) return null;

  return (
    <div className="grid min-w-32 gap-1.5 rounded-lg border border-[#dce6e3] bg-white px-3 py-2 text-xs text-[#142d32] shadow-lg" dir={dir}>
      {label !== undefined && <p className="font-semibold">{labelFormatter(label)}</p>}
      {payload.map((item) => {
        if (typeof item.value !== "number") return null;
        const key = String(item.dataKey ?? item.name);
        return (
          <div className="flex items-center gap-1.5" key={key}>
            <span aria-hidden="true" className="size-2 shrink-0 rounded-[2px]" style={{ background: config[key]?.color }} />
            <span className="text-[#50676b]">{config[key]?.label ?? item.name}</span>
            <bdi className="ms-auto ps-2 font-semibold tabular-nums">{valueFormatter(item.value, item.payload, key)}</bdi>
          </div>
        );
      })}
    </div>
  );
}
