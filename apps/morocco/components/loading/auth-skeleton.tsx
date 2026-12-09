import { FieldSkeleton, LoadingRegion, Skeleton } from "@/components/loading/skeleton";

export function AuthFormSkeleton({ label }: { label?: string | undefined }) {
  return (
    <LoadingRegion className="grid gap-6" name="auth-form" {...(label ? { label } : {})}>
      <div className="grid gap-2.5">
        <Skeleton className="h-10 w-56 sm:h-12" /><Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4"><FieldSkeleton control="h-[3.25rem]" /><FieldSkeleton control="h-[3.25rem]" /></div>
      <Skeleton className="h-[3.25rem] w-full rounded-lg" />
      <Skeleton className="h-4 w-56" />
    </LoadingRegion>
  );
}
