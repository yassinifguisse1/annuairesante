import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton } from "@/components/loading/skeleton";
import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <LoadingRegion className="grid gap-5" name="admin-taxonomies">
      <HeadingSkeleton title="w-64" />
      <div className="flex flex-wrap gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton className="h-11 w-32 rounded-lg" key={index} />
        ))}
      </div>
      <Card className="grid gap-3 p-4 sm:grid-cols-[2fr_1fr_auto]">
        <FieldSkeleton /><FieldSkeleton /><Skeleton className="h-11 w-32 self-end rounded-lg" />
      </Card>
      <Card className="grid divide-y divide-[#e5ecea]">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center" key={index}>
            <div className="grid gap-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-28" /></div>
            <Skeleton className="h-11 w-20 rounded-lg" />
          </div>
        ))}
      </Card>
    </LoadingRegion>
  );
}
