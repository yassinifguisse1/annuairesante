import type { ReactNode } from "react";

import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, SkeletonCard, TableSkeleton } from "@/components/loading/skeleton";

export function AdminOverviewSkeleton() {
  return (
    <LoadingRegion className="@container grid gap-5 sm:gap-6" name="admin-overview">
      <HeadingSkeleton title="w-72" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.25rem),1fr))] gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <SkeletonCard className="grid grid-rows-[auto_1fr_auto] gap-2.5 p-3.5 sm:p-4" key={index}>
            <div className="flex items-start justify-between gap-2"><Skeleton className="size-8 rounded-lg" /><Skeleton className="size-4" /></div>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-[1.875rem] w-9" />
          </SkeletonCard>
        ))}
      </div>
      <div className="grid items-start gap-4 sm:gap-5 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {["reviews", "activity"].map((panel) => (
          <SkeletonCard className="grid" key={panel}>
            <div className="grid gap-2 p-4 sm:px-5 sm:pt-5">
              <div className="flex items-center gap-2.5"><Skeleton className="size-9 rounded-xl" /><Skeleton className="h-5 w-36" /></div>
              {panel === "reviews" && <Skeleton className="h-3.5 w-48" />}
            </div>
            {[0, 1, 2].map((index) => (
              <div className="flex min-h-16 items-center gap-3 border-t border-neutral-200 px-4 py-3 sm:px-5" key={index}>
                {panel === "activity" && <Skeleton className="size-8 rounded-lg" />}
                <div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-44" /></div>
                <Skeleton className={panel === "reviews" ? "h-4 w-20" : "size-4"} />
              </div>
            ))}
            {panel === "activity" && <div className="border-t border-neutral-200 p-4 sm:px-5"><Skeleton className="h-4 w-32" /></div>}
          </SkeletonCard>
        ))}
      </div>
    </LoadingRegion>
  );
}

function ReviewCards({ kind }: { kind: "claims" | "verification" | "professionals" }) {
  return (
    <div className="grid gap-3">
      {[0, 1].map((index) => (
        <SkeletonCard className="grid gap-4 p-4 sm:p-5" key={index}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {kind === "professionals" && <Skeleton className="size-10 rounded-xl" />}
              <div className="grid gap-2"><Skeleton className="h-5 w-44" /><Skeleton className="h-3.5 w-32" /></div>
            </div>
            <Skeleton className="h-6 w-28 rounded-full" />
          </div>
          {kind === "verification" ? (
            <div className="grid gap-3 rounded-xl bg-neutral-50 p-4">
              <Skeleton className="h-4 w-36" /><Skeleton className="h-3.5 w-52" />
              <div className="flex flex-wrap gap-2"><Skeleton className="h-8 w-28" /><Skeleton className="h-8 w-20" /></div>
            </div>
          ) : <Skeleton className="h-11 w-full rounded-xl" />}
          <div className={kind === "professionals" ? "flex justify-end" : "flex flex-wrap gap-2"}>
            <Skeleton className="h-10 w-28 rounded-full" />
            {kind === "claims" && <><Skeleton className="h-10 w-36 rounded-full" /><Skeleton className="h-10 w-20 rounded-full" /></>}
          </div>
        </SkeletonCard>
      ))}
    </div>
  );
}

export function AdminReviewRowsSkeleton({ kind }: { kind: "claims" | "verification" | "professionals" }) {
  return <LoadingRegion name={`admin-${kind}-results`}><ReviewCards kind={kind} /></LoadingRegion>;
}

function AdminReviewPageSkeleton({ kind }: { kind: "claims" | "verification" }) {
  return (
    <LoadingRegion className="grid gap-5" name={`admin-${kind}`}>
      <HeadingSkeleton title={kind === "verification" ? "w-72" : "w-52"} />
      <SkeletonCard className="grid gap-4 p-4 sm:grid-cols-[minmax(0,24rem)_minmax(0,20rem)]">
        <div className="grid gap-2">
          <Skeleton className="h-3 w-24" />
          <div className="flex gap-1 rounded-xl bg-neutral-100 p-1"><Skeleton className="h-10 flex-1" /><Skeleton className="h-10 flex-1" /></div>
        </div>
        <FieldSkeleton className="self-end" />
      </SkeletonCard>
      <div className="grid gap-2"><Skeleton className="h-5 w-36" /><Skeleton className="h-3.5 w-48" /></div>
      <ReviewCards kind={kind} />
    </LoadingRegion>
  );
}

export function AdminVerificationSkeleton() {
  return <AdminReviewPageSkeleton kind="verification" />;
}

export function AdminClaimsSkeleton() {
  return <AdminReviewPageSkeleton kind="claims" />;
}

function ListingsTable({ published }: { published: boolean }) {
  return <TableSkeleton columns={[
    { width: published ? "28%" : "35%" }, { width: "16%", className: "hidden sm:table-cell" },
    { width: "15%" },
    ...(published ? [{ width: "15%", className: "hidden lg:table-cell" }] : []),
    { width: "13%", className: "hidden md:table-cell" }, { width: "15%" },
  ]} rows={5} footer />;
}

export function AdminListingRowsSkeleton({ published, professional = false }: { published: boolean; professional?: boolean }) {
  return <LoadingRegion name={professional ? "admin-professional-listings-table" : "admin-company-listings-table"}><ListingsTable published={published} /></LoadingRegion>;
}

export function AdminListingsSkeleton({ company = false, published = false }: { company?: boolean; published?: boolean }) {
  return (
    <LoadingRegion className="grid gap-5" name={company ? "admin-company-listings" : "admin-professional-listings"}>
      <HeadingSkeleton title={company ? "w-64" : "w-80"} />
      <div className="grid w-full max-w-md grid-cols-2 gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1">
        <Skeleton className="h-11 rounded-lg" /><Skeleton className="h-11 rounded-lg" />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2"><Skeleton className="h-5 w-32" />{(!published || company) && <Skeleton className="h-3.5 w-60" />}</div>
        {company && <FieldSkeleton className="w-full sm:w-96" />}
      </div>
      {company || published ? <ListingsTable published={published} /> : <ReviewCards kind="professionals" />}
    </LoadingRegion>
  );
}

function AdminDataCard({ fields, children }: { fields: number; children?: ReactNode }) {
  return (
    <SkeletonCard className="grid gap-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-5 w-40" />{children}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: fields }, (_, index) => (
          <div className="grid gap-2" key={index}><Skeleton className="h-3 w-24" /><Skeleton className="h-4 w-36" /></div>
        ))}
      </div>
    </SkeletonCard>
  );
}

export function AdminListingDetailSkeleton({ company = false }: { company?: boolean }) {
  return (
    <LoadingRegion className="grid gap-5" name={company ? "admin-company-detail" : "admin-professional-detail"}>
      <Skeleton className="h-11 w-40" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <HeadingSkeleton title="w-80" /><Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <AdminDataCard fields={4}><Skeleton className="h-6 w-24 rounded-full" /></AdminDataCard>
      {company && (
        <SkeletonCard className="grid gap-3 p-5 sm:p-6"><Skeleton className="h-5 w-44" /><Skeleton className="h-3.5 w-64" /></SkeletonCard>
      )}
      <AdminDataCard fields={company ? 6 : 8} />
    </LoadingRegion>
  );
}

export function AdminActivitySkeleton() {
  return (
    <LoadingRegion className="grid gap-5" name="admin-activity">
      <HeadingSkeleton title="w-64" />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,24rem)_minmax(0,13rem)]"><FieldSkeleton /><FieldSkeleton /></div>
      <TableSkeleton columns={[{ width: "29%" }, { width: "18%" }, { width: "29%" }, { width: "24%" }]} footer rows={6} />
    </LoadingRegion>
  );
}

export function AdminActivityDetailSkeleton() {
  return (
    <LoadingRegion className="grid max-w-4xl gap-5" name="admin-activity-detail">
      <Skeleton className="h-11 w-32" />
      <HeadingSkeleton title="w-64" />
      <AdminDataCard fields={6}><Skeleton className="h-6 w-28 rounded-full" /></AdminDataCard>
      <Skeleton className="h-11 w-40 rounded-full" />
    </LoadingRegion>
  );
}

function TeamMemberRows() {
  return (
    <div className="grid divide-y divide-neutral-200">
      {["w-36", "w-28", "w-40", "w-32"].map((width) => (
        <div className="grid min-h-11 gap-1.5 px-2.5 py-2.5" key={width}>
          <Skeleton className={`h-4 ${width}`} /><Skeleton className="h-3.5 w-48" />
        </div>
      ))}
    </div>
  );
}

function TeamAccessEditorCard() {
  return (
    <SkeletonCard className="grid gap-4 p-5">
      <div className="grid gap-2"><Skeleton className="h-5 w-44" /><Skeleton className="h-3.5 w-56" /><Skeleton className="mt-1 h-6 w-20 rounded-full" /></div>
      <div className="grid gap-1.5">
        <Skeleton className="mb-2 h-4 w-20" />
        {[0, 1, 2].map((index) => <Skeleton className="h-11 w-full rounded-lg" key={index} />)}
      </div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        <Skeleton className="mb-2 h-4 w-36 sm:col-span-2" />
        {Array.from({ length: 6 }, (_, index) => <Skeleton className="h-11 w-full rounded-lg" key={index} />)}
      </div>
      <Skeleton className="h-10 w-28 rounded-lg" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </SkeletonCard>
  );
}

/** Member list while `listTeam` resolves, inside the already rendered members card. */
export function AdminTeamMembersSkeleton() {
  return <LoadingRegion name="admin-team-members"><TeamMemberRows /></LoadingRegion>;
}

/** Access editor while the selected member resolves. */
export function AdminTeamMemberSkeleton() {
  return <LoadingRegion name="admin-team-member"><TeamAccessEditorCard /></LoadingRegion>;
}

export function AdminTeamSkeleton() {
  return (
    <LoadingRegion className="grid gap-5" name="admin-team">
      <HeadingSkeleton title="w-48" />
      <div className="grid items-start gap-4 @4xl/admin:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <SkeletonCard className="grid gap-3 p-5">
          <Skeleton className="h-5 w-28" /><Skeleton className="h-10 w-32 rounded-lg" />
          <TeamMemberRows />
        </SkeletonCard>
        <SkeletonCard className="p-5"><Skeleton className="h-4 w-56" /></SkeletonCard>
      </div>
    </LoadingRegion>
  );
}

function CatalogRowsCard({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonCard>
      <div className="divide-y divide-neutral-200">
        {Array.from({ length: rows }, (_, index) => (
          <div className="grid gap-2 px-4 py-3 sm:px-5" key={index}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid min-w-0 flex-1 basis-36 gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className={index % 2 === 0 ? "h-4 w-40" : "h-4 w-32"} /><Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-10 w-20 rounded-lg" />
            </div>
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 px-4 py-3">
        <Skeleton className="h-4 w-28" /><Skeleton className="h-10 w-28 rounded-lg" />
      </div>
    </SkeletonCard>
  );
}

function CatalogFiltersCard({ parentFilter = false }: { parentFilter?: boolean }) {
  return (
    <SkeletonCard className="flex flex-wrap items-end gap-x-4 gap-y-3 p-4">
      {parentFilter && <FieldSkeleton className="flex-[1_1_12rem]" />}
      <FieldSkeleton className="flex-[1_1_14rem]" />
      <FieldSkeleton className="flex-[1_1_10rem]" />
      <Skeleton className="h-11 w-28 rounded-lg" />
    </SkeletonCard>
  );
}

/** First page of a taxonomy catalog, inside the already rendered filters. */
export function TaxonomyRowsSkeleton() {
  return <LoadingRegion name="admin-taxonomy-rows"><CatalogRowsCard /></LoadingRegion>;
}

/** One taxonomy section (filters and rows) under the already rendered section tabs. */
export function TaxonomySectionSkeleton({ compatibility = false }: { compatibility?: boolean }) {
  return (
    <LoadingRegion className="grid gap-5" name="admin-taxonomy-section">
      <CatalogFiltersCard parentFilter={compatibility} />
      <CatalogRowsCard />
    </LoadingRegion>
  );
}

/** Usage counts inside an expanded taxonomy row. */
export function TaxonomyUsageSkeleton() {
  return (
    <LoadingRegion className="grid max-w-md gap-1.5" name="admin-taxonomy-usage">
      {["w-28", "w-36", "w-24"].map((width) => (
        <div className="flex justify-between gap-2" key={width}><Skeleton className={`h-4 ${width}`} /><Skeleton className="h-4 w-8" /></div>
      ))}
    </LoadingRegion>
  );
}

export function AdminTaxonomiesSkeleton() {
  return (
    <LoadingRegion className="grid gap-5" name="admin-taxonomies">
      <HeadingSkeleton title="w-64" />
      <div className="flex flex-wrap gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1">
        {Array.from({ length: 8 }, (_, index) => <Skeleton className="h-11 w-32 rounded-lg" key={index} />)}
      </div>
      <CatalogFiltersCard />
      <CatalogRowsCard />
    </LoadingRegion>
  );
}
