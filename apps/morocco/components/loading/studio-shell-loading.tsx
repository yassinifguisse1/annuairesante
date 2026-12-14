"use client";

import { Skeleton } from "@/components/loading/skeleton";
import {
  StudioAuthorsSkeleton, StudioCategoriesSkeleton, StudioContentEditorSkeleton, StudioContentSkeleton,
  StudioMediaSkeleton, StudioOverviewSkeleton, StudioPillarsSkeleton, StudioReviewSkeleton,
} from "@/components/loading/studio-skeletons";
import { usePathname } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

const pages = {
  [pathnames.studioContent]: StudioContentSkeleton,
  [pathnames.studioReview]: StudioReviewSkeleton,
  [pathnames.studioMedia]: StudioMediaSkeleton,
  [pathnames.studioPillars]: StudioPillarsSkeleton,
  [pathnames.studioAuthors]: StudioAuthorsSkeleton,
  [pathnames.studioCategories]: StudioCategoriesSkeleton,
} as const;

export function StudioShellLoading() {
  const pathname = usePathname();
  const Page = pathname.startsWith(`${pathnames.studioContent}/`)
    ? StudioContentEditorSkeleton
    : pages[pathname as keyof typeof pages] ?? StudioOverviewSkeleton;

  return (
    <div className="min-h-dvh bg-neutral-50 min-[1024px]:grid min-[1024px]:grid-cols-[16rem_minmax(0,1fr)] min-[1024px]:gap-3 min-[1024px]:p-3">
      <aside aria-hidden="true" className="hidden min-[1024px]:block">
        <div className="sticky top-3 grid h-[calc(100dvh-1.5rem)] content-start gap-4 rounded-[1.15rem] bg-white p-4 ring-1 ring-inset ring-neutral-200">
          <div className="flex items-center gap-2.5 pb-2"><Skeleton className="size-8 rounded-lg" /><Skeleton className="h-5 w-36" /></div>
          {Array.from({ length: 7 }, (_, index) => (
            <div className="flex items-center gap-3 px-1.5" key={index}><Skeleton className="size-4" /><Skeleton className="h-3.5 w-24" /></div>
          ))}
        </div>
      </aside>
      <div className="min-w-0">
        <div aria-hidden="true" className="flex h-14 items-center justify-between gap-3 px-3 sm:px-4">
          <Skeleton className="h-4 w-36" /><Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <div className="min-w-0 px-3 py-5 min-[640px]:px-4 min-[1024px]:rounded-b-[1.15rem] min-[1024px]:bg-white min-[1024px]:p-6 min-[1024px]:ring-1 min-[1024px]:ring-inset min-[1024px]:ring-neutral-200">
          <Page />
        </div>
      </div>
    </div>
  );
}
