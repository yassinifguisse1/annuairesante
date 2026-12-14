import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, SkeletonCard, TableSkeleton } from "@/components/loading/skeleton";

export default function AdminLeadsLoading() {
  return (
    <LoadingRegion name="admin-leads" className="grid gap-5">
      <HeadingSkeleton title="w-60" description="w-[36rem]" />
      <SkeletonCard className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <FieldSkeleton key={index} />)}
      </SkeletonCard>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonCard className="grid gap-2 p-4" key={index}>
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-8 w-10" />
          </SkeletonCard>
        ))}
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        {[0, 1].map((index) => (
          <SkeletonCard className="grid gap-3 p-4" key={index}>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </SkeletonCard>
        ))}
      </div>
      <TableSkeleton columns={[{ width: "38%" }, { width: "30%" }, { width: "18%" }, { width: "14%" }]} footer />
    </LoadingRegion>
  );
}
