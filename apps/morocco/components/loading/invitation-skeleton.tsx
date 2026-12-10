import { LoadingRegion, Skeleton, SkeletonCard } from "@/components/loading/skeleton";

function InvitationBody() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-10 w-40 rounded-lg" />
      <Skeleton className="h-10 w-44 rounded-lg" />
    </div>
  );
}

/** Invitation details and actions while the token, session or invitation resolve. */
export function InvitationDetailsSkeleton() {
  return <LoadingRegion name="company-invitation-details"><InvitationBody /></LoadingRegion>;
}

/** Route-level loading for the invitation page: same centred card as the loaded page. */
export function InvitationSkeleton() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <LoadingRegion name="company-invitation">
        <SkeletonCard className="grid gap-4 px-5 py-4">
          <Skeleton className="h-7 w-56" />
          <InvitationBody />
        </SkeletonCard>
      </LoadingRegion>
    </main>
  );
}
