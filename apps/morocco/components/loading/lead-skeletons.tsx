import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, TableSkeleton } from "@/components/loading/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-[#e4ede8] px-4 py-3">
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
    </Card>
  );
}

export function LeadStageCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid gap-2">
      {Array.from({ length: count }, (_, index) => (
        <Card className="grid gap-2.5 p-3" key={index}>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/5" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </Card>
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
        <HeadingSkeleton className="border-s-4 border-[#c5ded5] py-1 ps-4 sm:ps-5" eyebrow title="w-28 sm:h-12" description="hidden" />
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 bg-[#f2f8f5] p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-2.5">
            <div className="flex gap-1 rounded-xl bg-[#e9f2ed] p-1">
              <Skeleton className="h-11 w-28 rounded-lg" /><Skeleton className="h-11 w-28 rounded-lg" />
            </div>
            <Skeleton className="h-3.5 w-64" />
          </div>
          <FieldSkeleton className="lg:w-80" />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-[#e4ede8] p-3">
          {Array.from({ length: 7 }, (_, index) => <Skeleton className="h-10 w-16 rounded-lg sm:w-20" key={index} />)}
        </div>
      </Card>
      {pipeline ? (
        <div className="grid min-h-0 gap-2 min-[960px]:grid-rows-[auto_minmax(0,1fr)]">
          {!singleStage && <Skeleton className="h-4 w-80" />}
          <div className={cn("grid min-h-0 gap-3 pb-3", !singleStage && "sm:grid-flow-col sm:auto-cols-[minmax(12.75rem,1fr)] sm:overflow-hidden")}>
            {Array.from({ length: singleStage ? 1 : 6 }, (_, index) => (
              <div className="min-h-0 overflow-hidden rounded-xl border border-[#dce6e3] bg-[#f2f7f4]" key={index}>
                <div className="flex items-center justify-between gap-2 border-b border-[#dce6e3] p-3">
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
    <Card>
      <CardHeader className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-lg" /><Skeleton className="h-4 w-28" />
        {action && <Skeleton className="ms-auto h-9 w-28 rounded-lg" />}
      </CardHeader>
      <CardContent className="grid gap-3">{children}</CardContent>
    </Card>
  );
}

export function LeadDetailSkeleton({ company = false }: { company?: boolean }) {
  return (
    <LoadingRegion className="@container/lead grid w-full gap-5 pb-10" name="lead-detail">
      <Skeleton className="h-11 w-32 rounded-lg" />
      <Card className="border-[#d1e2da] bg-linear-to-br from-[#e8f3ed] via-[#f5faf7] to-white">
        <div className="flex flex-col gap-5 p-5 @2xl/lead:flex-row @2xl/lead:items-center @2xl/lead:justify-between @2xl/lead:px-7 @2xl/lead:py-6">
          <div className="flex min-w-0 items-start gap-4">
            <Skeleton className="size-11 shrink-0 rounded-xl bg-[#cfdfd8] @2xl/lead:size-14" />
            <div className="grid min-w-0 gap-2">
              <Skeleton className="h-3.5 w-32" /><Skeleton className="h-9 w-52 sm:h-11 sm:w-60" />
              <div className="flex flex-wrap items-center gap-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-6 w-24 rounded-full" /></div>
            </div>
          </div>
          <FieldSkeleton className="@2xl/lead:w-52 @2xl/lead:shrink-0" />
        </div>
      </Card>
      <div className="grid min-w-0 items-start gap-5 @4xl/lead:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)]">
        <div className="grid gap-5">
          <DetailCardSkeleton><Skeleton className="h-16 w-full rounded-xl bg-[#edf3f0]" /></DetailCardSkeleton>
          <DetailCardSkeleton action><Skeleton className="h-16 w-full rounded-xl bg-[#edf3f0]" /></DetailCardSkeleton>
          <DetailCardSkeleton action><Skeleton className="h-3 w-56" /><Skeleton className="h-12 w-full rounded-xl bg-[#edf3f0]" /></DetailCardSkeleton>
        </div>
        <div className="grid gap-5">
          <DetailCardSkeleton><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-24" /></DetailCardSkeleton>
          {company && <DetailCardSkeleton><Skeleton className="h-11 w-full rounded-lg" /></DetailCardSkeleton>}
          <DetailCardSkeleton>
            <div className="ms-2 grid gap-4 border-s border-[#dce6e3] ps-4">
              <Skeleton className="h-9 w-40" /><Skeleton className="h-9 w-32" /><Skeleton className="h-9 w-40" />
            </div>
          </DetailCardSkeleton>
        </div>
      </div>
    </LoadingRegion>
  );
}
