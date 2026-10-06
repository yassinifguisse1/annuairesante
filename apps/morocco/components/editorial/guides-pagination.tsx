import { ArrowLeft, ArrowRight } from "lucide-react";

import { AppPageLink } from "@/components/routing/app-page-link";
import type { GuidesPageInfo } from "@/domain/editorial";
import { serializeGuidesParams } from "@/routing/editorial-query";
import { withSearchParams } from "@/routing/routes";

export function GuidesPagination({
  path,
  pageInfo,
  category,
  query,
  labels,
}: {
  path: `/${string}`;
  pageInfo: GuidesPageInfo;
  category?: string;
  query?: string;
  labels: { navigation: string; previous: string; next: string };
}) {
  if (!pageInfo.hasNextPage && !pageInfo.hasPreviousPage) return null;

  const href = (cursor: string | null) =>
    withSearchParams(
      path,
      serializeGuidesParams({
        cursor,
        ...(category ? { category } : {}),
        ...(query ? { query } : {}),
      }),
    );

  return (
    <nav
      className="flex items-center justify-between gap-3"
      aria-label={labels.navigation}
    >
      {pageInfo.hasPreviousPage ? (
        <AppPageLink
          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={href(pageInfo.previousCursor)}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={17} />
          {labels.previous}
        </AppPageLink>
      ) : (
        <span />
      )}
      {pageInfo.hasNextPage ? (
        <AppPageLink
          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full bg-[#142d32] px-4 text-sm font-bold text-white no-underline transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={href(pageInfo.nextCursor)}
        >
          {labels.next}
          <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />
        </AppPageLink>
      ) : null}
    </nav>
  );
}
