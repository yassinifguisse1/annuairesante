import { ArrowLeft, ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import type {
  CompanyDirectoryFilters,
  CompanyDirectoryPageInfo,
  CompanyDirectorySort,
} from "@/domain/company-directory";
import { serializeCompanyDirectoryParams } from "@/routing/filters";
import { withSearchParams } from "@/routing/routes";

export type CompanyDirectoryPaginationProps = {
  path: `/${string}`;
  pageInfo: CompanyDirectoryPageInfo;
  filters: CompanyDirectoryFilters;
  sort: CompanyDirectorySort;
};

export async function CompanyDirectoryPagination({
  path,
  pageInfo,
  filters,
  sort,
}: CompanyDirectoryPaginationProps) {
  const t = await getTranslations("companyDirectory.pagination");

  if (!pageInfo.hasNextPage && !pageInfo.hasPreviousPage) return null;

  const previousHref = withSearchParams(
    path,
    serializeCompanyDirectoryParams({
      filters,
      sort,
      cursor: pageInfo.previousCursor,
    }),
  );
  const nextHref = withSearchParams(
    path,
    serializeCompanyDirectoryParams({
      filters,
      sort,
      cursor: pageInfo.nextCursor,
    }),
  );

  return (
    <nav
      className="flex items-center justify-between gap-3"
      aria-label={t("label")}
    >
      {pageInfo.hasPreviousPage ? (
        <AppPageLink
          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={previousHref}
        >
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" size={17} />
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
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" size={17} />
        </AppPageLink>
      ) : null}
    </nav>
  );
}
