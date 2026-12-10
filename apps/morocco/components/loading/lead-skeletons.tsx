import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, SkeletonCard, TableSkeleton } from "@/components/loading/skeleton";
import { CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function LeadInboxRowsSkeleton({ company }: { company: boolean }) {
  return (
    <LoadingRegion name="lead-inbox-results">
      <LeadInboxTable company={company} />
    </LoadingRegion>
  );
}

function LeadInboxTable({ company }: { company: boolean }) {
  return (
    <SkeletonCard className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3">
        <Skeleton className="size-8 rounded-lg" /><Skeleton className="h-4 w-40" />
      </div>
      <TableSkeleton
        className="rounded-none border-0 shadow-none"
        columns={[
          { width: "35%" }, { width: "12%" },
          ...(company ? [{ width: "11%", className: "hidden md:table-cell" }] : []),
          { width: "15%", className: "hidden xl:table-cell" },
          { width: "12%", className: "hidden md:table-cell" },
          { width: "13%", className: "hidden md:table-cell" }, { width: "10%" },
        ]}
        footer
        rows={5}
      />
    </SkeletonCard>
  );
}

export function LeadStageCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid gap-2">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard className="grid gap-2.5 p-3" key={index}>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/5" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </SkeletonCard>
      ))}
    </div>
  );
}

export function LeadInboxSkeleton({ company = false, pipeline = false, singleStage = false }: {
  company?: boolean;
  pipeline?: boolean;
  singleStage?: boolean;
}) {
  return (
    <LoadingRegion
      className={cn("grid gap-5", pipeline && "min-[960px]:h-[max(36rem,var(--workspace-content-height))] min-[960px]:grid-rows-[auto_auto_minmax(0,1fr)]")}
      name={pipeline ? "lead-pipeline" : "lead-inbox"}
    >
      <div className="grid gap-3">
        <Skeleton className="h-11 w-40 rounded-lg" />
        <HeadingSkeleton className="border-s-4 border-neutral-200 py-1 ps-4 sm:ps-5" eyebrow title="w-28 sm:h-12" description="hidden" />
      </div>
      <SkeletonCard className="overflow-hidden">
        <div className="flex flex-col gap-4 bg-neutral-50 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-2.5">
            <div className="flex gap-1 rounded-xl bg-neutral-100 p-1">
              <Skeleton className="h-11 w-28 rounded-lg" /><Skeleton className="h-11 w-28 rounded-lg" />
            </div>
            <Skeleton className="h-3.5 w-64" />
          </div>
          <FieldSkeleton className="lg:w-80" />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-neutral-200 p-3">
          {Array.from({ length: 7 }, (_, index) => <Skeleton className="h-10 w-16 rounded-lg sm:w-20" key={index} />)}
        </div>
      </SkeletonCard>
      {pipeline ? (
        <div className="grid min-h-0 gap-2 min-[960px]:grid-rows-[auto_minmax(0,1fr)]">
          {!singleStage && <Skeleton className="h-4 w-80" />}
          <div className={cn("grid min-h-0 gap-3 pb-3", !singleStage && "sm:grid-flow-col sm:auto-cols-[minmax(12.75rem,1fr)] sm:overflow-hidden")}>
            {Array.from({ length: singleStage ? 1 : 6 }, (_, index) => (
              <div className="min-h-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50" key={index}>
                <div className="flex items-center justify-between gap-2 border-b border-neutral-200 p-3">
                  <Skeleton className="h-7 w-20 rounded-full" /><Skeleton className="size-6 rounded-md" />
                </div>
                <div className="p-2.5"><LeadStageCardsSkeleton count={index % 2 === 0 ? 2 : 1} /></div>
              </div>
            ))}
          </div>
        </div>
      ) : <LeadInboxTable company={company} />}
    </LoadingRegion>
  );
}

function DetailCardSkeleton({ children, action = false }: { children: React.ReactNode; action?: boolean }) {
  return (
    <SkeletonCard>
      <CardHeader className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-lg" /><Skeleton className="h-4 w-28" />
        {action && <Skeleton className="ms-auto h-9 w-28 rounded-lg" />}
      </CardHeader>
      <CardContent className="grid gap-3">{children}</CardContent>
    </SkeletonCard>
  );
}

export function LeadDetailSkeleton({ company = false }: { company?: boolean }) {
  return (
    <LoadingRegion className="@container/lead grid w-full gap-5 pb-10" name="lead-detail">
      <Skeleton className="h-11 w-32 rounded-lg" />
      <SkeletonCard className="border-neutral-200 bg-neutral-50">
        <div className="flex flex-col gap-5 p-5 @2xl/lead:flex-row @2xl/lead:items-center @2xl/lead:justify-between @2xl/lead:px-7 @2xl/lead:py-6">
          <div className="flex min-w-0 items-start gap-4">
            <Skeleton className="size-11 shrink-0 rounded-xl @2xl/lead:size-14" />
            <div className="grid min-w-0 gap-2">
              <Skeleton className="h-3.5 w-32" /><Skeleton className="h-9 w-52 sm:h-11 sm:w-60" />
              <div className="flex flex-wrap items-center gap-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-6 w-24 rounded-full" /></div>
            </div>
          </div>
          <FieldSkeleton className="@2xl/lead:w-52 @2xl/lead:shrink-0" />
        </div>
      </SkeletonCard>
      <div className="grid min-w-0 items-start gap-5 @4xl/lead:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)]">
        <div className="grid gap-5">
          <DetailCardSkeleton><Skeleton className="h-16 w-full rounded-xl" /></DetailCardSkeleton>
          <DetailCardSkeleton action><Skeleton className="h-16 w-full rounded-xl" /></DetailCardSkeleton>
          <DetailCardSkeleton action><Skeleton className="h-3 w-56" /><Skeleton className="h-12 w-full rounded-xl" /></DetailCardSkeleton>
        </div>
        <div className="grid gap-5">
          <DetailCardSkeleton><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-24" /></DetailCardSkeleton>
          {company && <DetailCardSkeleton><Skeleton className="h-11 w-full rounded-lg" /></DetailCardSkeleton>}
          <DetailCardSkeleton>
            <div className="ms-2 grid gap-4 border-s border-neutral-200 ps-4">
              <Skeleton className="h-9 w-40" /><Skeleton className="h-9 w-32" /><Skeleton className="h-9 w-40" />
            </div>
          </DetailCardSkeleton>
        </div>
      </div>
    </LoadingRegion>
  );
}

const chartBars = ["h-[30%]", "h-[55%]", "h-[40%]", "h-[75%]", "h-[50%]", "h-[65%]"] as const;

/** Monthly lead activity bars, inside the already rendered overview card. */
export function LeadActivityChartSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion name="lead-activity-chart" {...(label ? { label } : {})}>
      <div className="grid h-52 grid-rows-[minmax(0,1fr)_auto] gap-2">
        <div className="flex items-end justify-around gap-3 border-b border-neutral-200 px-3">
          {chartBars.map((height) => <Skeleton className={`w-8 rounded-b-none ${height}`} key={height} />)}
        </div>
        <div className="flex justify-around gap-3 px-3">
          {chartBars.map((height) => <Skeleton className="h-3 w-8" key={height} />)}
        </div>
      </div>
    </LoadingRegion>
  );
}

/** Note list while the first page of lead notes resolves. */
export function LeadNotesSkeleton() {
  return (
    <LoadingRegion className="divide-y divide-neutral-200 border-y border-neutral-200" name="lead-notes">
      {[0, 1].map((index) => (
        <div className="grid gap-2 py-3" key={index}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-20" /></div>
            <div className="flex gap-1"><Skeleton className="size-9 rounded-lg" /><Skeleton className="size-9 rounded-lg" /></div>
          </div>
          <Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-2/3" />
        </div>
      ))}
    </LoadingRegion>
  );
}

/** Scheduled follow-up cards while the first page resolves. */
export function LeadFollowUpsSkeleton() {
  return (
    <LoadingRegion className="grid gap-2.5" name="lead-follow-ups">
      {[0, 1].map((index) => (
        <div className="grid gap-2 rounded-xl border border-neutral-200 p-3" key={index}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className={index === 0 ? "h-4 w-44" : "h-4 w-36"} /><Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-3.5 w-32" />
          <div className="flex flex-wrap gap-2"><Skeleton className="h-9 w-28 rounded-lg" /><Skeleton className="h-9 w-20 rounded-lg" /></div>
        </div>
      ))}
    </LoadingRegion>
  );
}

/** Overdue and upcoming reminder groups in the provider overview. */
export function FollowUpRemindersSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion className="grid gap-4 sm:grid-cols-2" name="lead-follow-up-reminders" {...(label ? { label } : {})}>
      {[0, 1].map((group) => (
        <div className="min-w-0 rounded-xl border border-neutral-200 px-3 py-3" key={group}>
          <Skeleton className="mx-1 h-4 w-24" />
          <div className="mt-1 divide-y divide-neutral-200">
            {[0, 1].map((row) => (
              <div className="flex items-center justify-between gap-2 px-1 py-2.5" key={row}>
                <div className="grid gap-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-40" /></div>
                <Skeleton className="size-4" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}

/** Lead facts and status history in the admin oversight detail panel. */
export function AdminLeadDetailSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion name="admin-lead-detail" {...(label ? { label } : {})}>
      <div className="mt-4 grid gap-4 rounded-xl bg-neutral-50 p-4 min-[400px]:grid-cols-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="grid gap-1.5" key={index}><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-28" /></div>
        ))}
      </div>
      <div className="mt-5 grid gap-2">
        <Skeleton className="h-5 w-24" /><Skeleton className="h-3.5 w-56" />
        <div className="divide-y divide-neutral-200">
          {[0, 1, 2].map((index) => (
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5" key={index}>
              <Skeleton className="h-4 w-48" /><Skeleton className="h-3.5 w-24" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
