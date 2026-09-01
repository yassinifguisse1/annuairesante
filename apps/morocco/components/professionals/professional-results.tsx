import { getTranslations } from "next-intl/server";

import {
  DIRECTORY_GRID_CLASS,
  DirectoryResults,
} from "@/components/directory/directory-results";
import { DirectoryPagination } from "@/components/professionals/directory-pagination";
import { ProfessionalEmptyState } from "@/components/professionals/professional-empty-state";
import { ProfessionalGridCard } from "@/components/professionals/professional-grid-card";
import { ProfessionalListingCard } from "@/components/professionals/professional-listing-card";
import type {
  ProfessionalDirectoryFilters,
  ProfessionalDirectoryResult,
  ProfessionalDirectorySort,
} from "@/domain/professional-directory";

export type ProfessionalResultsProps = {
  result: ProfessionalDirectoryResult;
  path: `/${string}`;
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  changeCityHref?: `/${string}`;
  citySlug?: string;
};

export async function ProfessionalResults({
  result,
  path,
  filters,
  sort,
  changeCityHref,
  citySlug,
}: ProfessionalResultsProps) {
  const t = await getTranslations("professionalDirectory.results");

  if (result.items.length === 0) {
    const hasFilters = Boolean(
      filters.verified ||
      filters.homeVisit ||
      filters.cabinet ||
      filters.available ||
      filters.language ||
      filters.zone,
    );

    return (
      <ProfessionalEmptyState
        hasFilters={hasFilters}
        resetHref={path}
        {...(changeCityHref ? { changeCityHref } : {})}
      />
    );
  }

  return (
    <div className="grid gap-5">
      <DirectoryResults
        grid={
          <ul className={DIRECTORY_GRID_CLASS} role="list">
            {result.items.map((professional) => (
              <li className="min-w-0" key={professional.id}>
                <ProfessionalGridCard
                  copy={{
                    verified: t("verified"),
                    homeVisit: t("homeVisit"),
                    cabinet: t("cabinet"),
                    viewProfile: t("viewProfile"),
                  }}
                  professional={professional}
                />
              </li>
            ))}
          </ul>
        }
        list={
          <ul className="grid list-none gap-4 p-0" role="list">
            {result.items.map((professional) => (
              <li className="min-w-0" key={professional.id}>
                <ProfessionalListingCard
                  copy={{
                    verified: t("verified"),
                    homeVisit: t("homeVisit"),
                    cabinet: t("cabinet"),
                    languages: t("languages"),
                    availability: t(
                      `availability.${professional.availability}`,
                    ),
                    viewProfile: t("viewProfile"),
                  }}
                  professional={professional}
                />
              </li>
            ))}
          </ul>
        }
      />
      <DirectoryPagination
        filters={filters}
        pageInfo={result.pageInfo}
        path={path}
        sort={sort}
        {...(citySlug ? { citySlug } : {})}
      />
    </div>
  );
}
