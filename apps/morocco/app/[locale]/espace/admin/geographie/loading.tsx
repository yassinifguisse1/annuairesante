import { HeadingSkeleton, LoadingRegion, Skeleton, TableSkeleton } from "@/components/loading/skeleton";

export default function GeographyLoading() {
  return (
    <LoadingRegion className="grid gap-5" name="admin-geography">
      <HeadingSkeleton title="w-48" />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-11 w-24" />
        <Skeleton className="h-11 w-44" />
        <Skeleton className="h-11 w-20" />
      </div>
      <Skeleton className="h-24 w-full" />
      <TableSkeleton columns={[{ width: "60%" }, { width: "20%" }, { width: "20%" }]} rows={5} />
    </LoadingRegion>
  );
}
