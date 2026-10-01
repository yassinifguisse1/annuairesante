"use client";

import type { ReactNode } from "react";

export function DashboardShell({
  title,
  eyebrow,
  description,
  actions,
  children,
}: {
  title: string;
  eyebrow: string;
  description?: string | undefined;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full gap-5">
      <header className="flex min-h-12 flex-wrap items-end justify-between gap-4 border-b border-[#142d3214] pb-4">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-[760] tracking-[0.13em] text-[#087f78] uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-1 truncate font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.45rem,2.3vw,1.9rem)] font-[610] tracking-[-0.035em] text-[#171d1f]">
            {title}
          </h1>
          {description ? (
            <p className="mt-1 max-w-[48rem] text-pretty text-sm leading-5 text-[#60777b]">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </header>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
