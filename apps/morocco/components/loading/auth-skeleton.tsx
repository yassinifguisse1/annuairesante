import { FieldSkeleton, LoadingRegion, Skeleton } from "@/components/loading/skeleton";

export function AuthFormSkeleton({ label }: { label?: string | undefined }) {
  return (
    <LoadingRegion className="grid gap-6" name="auth-form" {...(label ? { label } : {})}>
      <div className="grid grid-cols-2 gap-1 rounded-full border border-[#142d3214] bg-[#f4f7f6] p-1">
        <Skeleton className="h-11 w-full rounded-full bg-white" /><Skeleton className="h-11 w-full rounded-full bg-[#edf2ef]" />
      </div>
      <div className="grid gap-2.5">
        <Skeleton className="h-6 w-40" /><Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4"><FieldSkeleton control="h-12" /><FieldSkeleton control="h-12" /></div>
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="mx-auto h-4 w-56" />
    </LoadingRegion>
  );
}
