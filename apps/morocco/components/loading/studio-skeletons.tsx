import type { ReactNode } from "react";

import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, SkeletonCard, TableSkeleton } from "@/components/loading/skeleton";

function StudioPageSkeleton({ name, children, action, depth = 2 }: {
  name: string;
  children: ReactNode;
  action?: boolean;
  depth?: number;
}) {
  return (
    <LoadingRegion className="mx-auto grid w-full max-w-[86rem] gap-4" name={name}>
      <div className="flex gap-2">
        {Array.from({ length: depth }, (_, index) => <Skeleton className={index === 0 ? "h-3 w-12" : "h-3 w-20"} key={index} />)}
      </div>
      <div className="flex flex-wrap justify-between gap-3">
        <HeadingSkeleton className="[&>div:first-child]:h-7 sm:[&>div:first-child]:h-8" title="w-52" />
        {action && <Skeleton className="h-10 w-36 rounded-lg" />}
      </div>
      {children}
    </LoadingRegion>
  );
}

function StudioMetricCards({ media = false }: { media?: boolean }) {
  return (
    <div className={media ? "grid grid-cols-2 gap-3 min-[860px]:grid-cols-3" : "grid grid-cols-2 gap-3 min-[860px]:grid-cols-4"}>
      {Array.from({ length: media ? 3 : 4 }, (_, index) => (
        <SkeletonCard className="grid gap-2.5 p-3.5" key={index}>
          <Skeleton className="size-8 rounded-lg" /><Skeleton className="h-3 w-24" /><Skeleton className="h-6 w-12" />
        </SkeletonCard>
      ))}
    </div>
  );
}

function StudioSummaryCard({ children }: { children: ReactNode }) {
  return <SkeletonCard className="grid gap-3 p-4"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-64" />{children}</SkeletonCard>;
}

export function StudioOverviewSkeleton() {
  return (
    <StudioPageSkeleton name="studio-overview" action depth={1}>
      <StudioMetricCards />
      <div className="grid gap-4 min-[1024px]:grid-cols-2">
        <StudioSummaryCard>
          {[0, 1, 2].map((index) => (
            <div className="flex gap-3 rounded-lg bg-neutral-50 p-2.5" key={index}>
              <Skeleton className="h-6 w-10" /><Skeleton className="h-3 w-full self-center" />
            </div>
          ))}
        </StudioSummaryCard>
        <StudioSummaryCard>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((index) => <Skeleton className="h-16 w-full rounded-lg" key={index} />)}
          </div>
        </StudioSummaryCard>
        <StudioSummaryCard><Skeleton className="h-14 w-full rounded-lg" /></StudioSummaryCard>
        <StudioSummaryCard><Skeleton className="h-14 w-full rounded-lg" /></StudioSummaryCard>
      </div>
    </StudioPageSkeleton>
  );
}

function StudioAdaptiveTable({ widths, avatar = false }: { widths: readonly string[]; avatar?: boolean }) {
  return (
    <>
      <TableSkeleton className="hidden md:block" columns={widths.map((width) => ({ width }))} />
      <div className="grid gap-3 md:hidden">
        {[0, 1, 2].map((index) => (
          <SkeletonCard className="grid gap-3 p-3.5" key={index}>
            <div className="flex items-center gap-3">
              {avatar && <Skeleton className="size-9 rounded-full" />}
              <div className="grid gap-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-24" /></div>
            </div>
            <div className="flex flex-wrap gap-2"><Skeleton className="h-5 w-20 rounded-full" /><Skeleton className="h-5 w-24 rounded-full" /></div>
          </SkeletonCard>
        ))}
      </div>
    </>
  );
}

export function StudioContentSkeleton() {
  return (
    <StudioPageSkeleton name="studio-content-list" action>
      <div className="grid gap-2.5 lg:grid-cols-[minmax(12rem,1.4fr)_repeat(2,minmax(8rem,1fr))]"><FieldSkeleton /><FieldSkeleton /><FieldSkeleton /></div>
      <div className="grid gap-2.5 lg:grid-cols-3"><FieldSkeleton /><FieldSkeleton /><FieldSkeleton /></div>
      <StudioAdaptiveTable widths={["32%", "15%", "15%", "16%", "12%", "10%"]} />
    </StudioPageSkeleton>
  );
}

export function StudioContentEditorSkeleton() {
  return (
    <StudioPageSkeleton name="studio-content-editor" action depth={3}>
      <div className="flex flex-wrap gap-2 rounded-lg bg-neutral-100 p-1.5">
        <Skeleton className="h-9 w-28" /><Skeleton className="h-9 w-28" /><Skeleton className="h-9 w-28" />
      </div>
      <div className="grid gap-4 min-[1080px]:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="grid content-start gap-4">
          <SkeletonCard className="grid gap-4 p-4">
            <Skeleton className="h-4 w-28" /><FieldSkeleton /><FieldSkeleton control="h-20" />
          </SkeletonCard>
          <SkeletonCard className="grid gap-4 p-4"><Skeleton className="h-4 w-32" /><FieldSkeleton control="h-40" /></SkeletonCard>
        </div>
        <div className="grid content-start gap-4">
          <StudioSummaryCard><Skeleton className="h-10 w-full rounded-lg" /></StudioSummaryCard>
          <StudioSummaryCard><FieldSkeleton /><FieldSkeleton /></StudioSummaryCard>
          <StudioSummaryCard><FieldSkeleton /></StudioSummaryCard>
        </div>
      </div>
    </StudioPageSkeleton>
  );
}

export function StudioReviewSkeleton() {
  return (
    <StudioPageSkeleton name="studio-review">
      <Skeleton className="h-3 w-28" />
      <StudioAdaptiveTable widths={["27%", "9%", "13%", "16%", "13%", "12%", "10%"]} />
    </StudioPageSkeleton>
  );
}

export function StudioAuthorsSkeleton() {
  return (
    <StudioPageSkeleton name="studio-authors">
      <StudioAdaptiveTable avatar widths={["30%", "19%", "16%", "18%", "17%"]} />
    </StudioPageSkeleton>
  );
}

export function StudioCategoriesSkeleton() {
  return (
    <StudioPageSkeleton name="studio-categories">
      <div className="rounded-xl bg-neutral-50 px-4 py-3"><Skeleton className="h-3 w-80" /></div>
      <StudioAdaptiveTable widths={["22%", "15%", "15%", "15%", "16%", "17%"]} />
    </StudioPageSkeleton>
  );
}

export function StudioPillarsSkeleton() {
  return (
    <StudioPageSkeleton name="studio-pillars">
      {[0, 1, 2].map((index) => (
        <SkeletonCard className="grid gap-4 p-4" key={index}>
          <div className="flex flex-wrap items-center justify-between gap-3"><Skeleton className="h-5 w-48" /><Skeleton className="h-6 w-24 rounded-full" /></div>
          <div className="grid gap-2 ps-4">
            <Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-4/5" />
          </div>
        </SkeletonCard>
      ))}
    </StudioPageSkeleton>
  );
}

export function StudioMediaSkeleton() {
  return (
    <StudioPageSkeleton name="studio-media" action>
      <StudioMetricCards media />
      <div className="grid gap-2.5 lg:grid-cols-[minmax(12rem,1.4fr)_repeat(3,minmax(8rem,1fr))]">
        <FieldSkeleton /><FieldSkeleton /><FieldSkeleton /><FieldSkeleton />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <SkeletonCard className="overflow-hidden" key={index}>
            <Skeleton className="aspect-[4/3] w-full rounded-none" />
            <div className="grid gap-2 p-3"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-20" /></div>
          </SkeletonCard>
        ))}
      </div>
    </StudioPageSkeleton>
  );
}
