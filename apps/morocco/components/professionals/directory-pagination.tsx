import { ArrowLeft, ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import type {
  ProfessionalDirectoryFilters,
  ProfessionalDirectoryPageInfo,
  ProfessionalDirectorySort,
} from "@/domain/professional-directory";
import { AppPageLink } from "@/components/routing/app-page-link";
import { serializeProfessionalDirectoryParams } from "@/routing/filters";
import { withSearchParams } from "@/routing/routes";

export type DirectoryPaginationProps = {
  path: `/${string}`;
  pageInfo: ProfessionalDirectoryPageInfo;
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  citySlug?: string;
};

export async function DirectoryPagination({
  path,
  pageInfo,
  filters,
  sort,
  citySlug,
}: DirectoryPaginationProps) {
  const t = await getTranslations("professionalDirectory.pagination");

  if (!pageInfo.hasNextPage && !pageInfo.hasPreviousPage) {
    return null;
  }

  const previousHref = withSearchParams(
    path,
    serializeProfessionalDirectoryParams({
      filters,
      sort,
      cursor: pageInfo.previousCursor,
      ...(citySlug ? { city: citySlug } : {}),
    }),
  );
  const nextHref = withSearchParams(
    path,
    serializeProfessionalDirectoryParams({
      filters,
      sort,
      cursor: pageInfo.nextCursor,
      ...(citySlug ? { city: citySlug } : {}),
    }),
  );

  return (
    <nav
      className="flex items-center justify-between gap-3"
      aria-label={t("label")}
    >
      {pageInfo.hasPreviousPage ? (
        <AppPageLink
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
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
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#142d32] px-4 text-sm font-bold text-white no-underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={nextHref}
        >
          {t("next")}
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" size={17} />
        </AppPageLink>
      ) : null}
    </nav>
  );
}
