import { ArrowLeft, ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import type {
  HomeCareDirectoryFilters,
  HomeCareDirectoryPageInfo,
  HomeCareDirectorySort,
} from "@/domain/home-care-directory";
import { serializeHomeCareDirectoryParams } from "@/routing/filters";
import { withSearchParams } from "@/routing/routes";

export type HomeCareDirectoryPaginationProps = {
  path: `/${string}`;
  pageInfo: HomeCareDirectoryPageInfo;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
};

export async function HomeCareDirectoryPagination({
  path,
  pageInfo,
  filters,
  sort,
}: HomeCareDirectoryPaginationProps) {
  const t = await getTranslations("homeCareDirectory.pagination");

  if (!pageInfo.hasNextPage && !pageInfo.hasPreviousPage) return null;

  const previousHref = withSearchParams(
    path,
    serializeHomeCareDirectoryParams({
      filters,
      sort,
      cursor: pageInfo.previousCursor,
    }),
  );
  const nextHref = withSearchParams(
    path,
    serializeHomeCareDirectoryParams({
      filters,
      sort,
      cursor: pageInfo.nextCursor,
    }),
  );

  return (
    <nav aria-label={t("label")} className="flex items-center justify-between gap-3">
      {pageInfo.hasPreviousPage ? (
        <AppPageLink
          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={previousHref}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={17} />
          {t("previous")}
        </AppPageLink>
      ) : (
        <span />
      )}
      {pageInfo.hasNextPage ? (
        <AppPageLink
          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full bg-[#142d32] px-4 text-sm font-bold text-white no-underline transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={nextHref}
        >
          {t("next")}
          <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />
        </AppPageLink>
      ) : null}
    </nav>
  );
}
