import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { Skeleton as SkeletonBlock } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** shadcn Skeleton, clamped so fixed-width placeholders never overflow narrow screens. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return <SkeletonBlock className={cn("max-w-full", className)} {...props} />;
}

/** Neutral card surface for loading states: same shape as `Card`, without the brand tint. */
export function SkeletonCard({ className, ...props }: ComponentProps<"div">) {
  return <Card className={cn("border-neutral-200 text-inherit", className)} {...props} />;
}

export function LoadingRegion({ name, children, className, label }: {
  name: string;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const t = useTranslations("auth");
  return (
    <div className="min-w-0" data-loading={name}>
      <span className="sr-only" role="status">{label ?? t("loading")}</span>
      <div aria-busy="true" aria-hidden="true" className={className}>{children}</div>
    </div>
  );
}

export function HeadingSkeleton({ className, eyebrow = false, title = "w-64", description = "w-96" }: {
  className?: string;
  eyebrow?: boolean;
  title?: string;
  description?: string;
}) {
  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5", className)}>
      {eyebrow && <Skeleton className="h-3 w-28" />}
      <Skeleton className={cn("h-9 sm:h-11", title)} />
      <Skeleton className={cn("h-4", description)} />
    </div>
  );
}

export function FieldSkeleton({ className, control = "h-11" }: { className?: string; control?: string }) {
  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2", className)}>
      <Skeleton className="h-3 w-24" />
      <Skeleton className={cn("w-full rounded-xl", control)} />
    </div>
  );
}

export function TableSkeleton({ columns, rows = 4, className, footer = false }: {
  columns: readonly { width: string; className?: string }[];
  rows?: number;
  className?: string;
  footer?: boolean;
}) {
  return (
    <SkeletonCard className={cn("overflow-hidden", className)}>
      <table className="w-full table-fixed">
        <thead className="bg-neutral-50">
          <tr>
            {columns.map(({ width, className }, index) => (
              <th className={cn("px-3 py-4 text-start sm:px-4", className)} key={index} style={{ width }}>
                <Skeleton className="h-3 w-24" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200 border-t border-neutral-200">
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row}>
              {columns.map(({ className }, column) => (
                <td className={cn("px-3 py-5 sm:px-4", className)} key={column}>
                  <Skeleton className={cn("h-3.5", column === 0 ? (row % 2 === 0 ? "w-40" : "w-32") : "w-20")} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-3 py-3 sm:px-4">
          <Skeleton className="h-4 w-24" />
          <div className="flex gap-2"><Skeleton className="h-9 w-20" /><Skeleton className="h-9 w-16" /></div>
        </div>
      )}
    </SkeletonCard>
  );
}
