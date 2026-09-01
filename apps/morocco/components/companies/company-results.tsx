import { getTranslations } from "next-intl/server";

import { CompanyDirectoryCard } from "@/components/companies/company-directory-card";
import { CompanyDirectoryPagination } from "@/components/companies/company-directory-pagination";
import { CompanyEmptyState } from "@/components/companies/company-empty-state";
import { CompanyGridCard } from "@/components/companies/company-grid-card";
import {
  DIRECTORY_GRID_CLASS,
  DirectoryResults,
} from "@/components/directory/directory-results";
import type {
  CompanyDirectoryFilters,
  CompanyDirectoryItem,
  CompanyDirectoryResult,
  CompanyDirectorySort,
} from "@/domain/company-directory";

export type CompanyResultsProps = {
  result: CompanyDirectoryResult;
  path: `/${string}`;
  filters: CompanyDirectoryFilters;
  sort: CompanyDirectorySort;
};

function companyCopy(
  t: Awaited<ReturnType<typeof getTranslations<"companyDirectory.results">>>,
  company: CompanyDirectoryItem,
) {
  return {
    verified: t("verified"),
    viewProfile: t("viewProfile"),
    call: t("call", { name: company.name }),
    capabilitiesLabel: t("capabilitiesLabel"),
    capabilities: {
      sale: t("capabilities.sale"),
      rental: t("capabilities.rental"),
      delivery: t("capabilities.delivery"),
      installation: t("capabilities.installation"),
      maintenance: t("capabilities.maintenance"),
      homeIntervention: t("capabilities.homeIntervention"),
    },
  };
}

export async function CompanyResults({
  result,
  path,
  filters,
  sort,
}: CompanyResultsProps) {
  const t = await getTranslations("companyDirectory.results");

  if (result.items.length === 0) {
    const hasFilters = Object.values(filters).some(Boolean);
    return <CompanyEmptyState hasFilters={hasFilters} resetHref={path} />;
  }

  return (
    <div className="grid gap-5">
      <DirectoryResults
        grid={
          <ul className={DIRECTORY_GRID_CLASS} role="list">
            {result.items.map((company) => (
              <li className="min-w-0" key={company.id}>
                <CompanyGridCard
                  company={company}
                  copy={companyCopy(t, company)}
                />
              </li>
            ))}
          </ul>
        }
        list={
          <ul className="grid list-none gap-4 p-0" role="list">
            {result.items.map((company) => (
              <li className="min-w-0" key={company.id}>
                <CompanyDirectoryCard
                  company={company}
                  copy={companyCopy(t, company)}
                />
              </li>
            ))}
          </ul>
        }
      />
      <CompanyDirectoryPagination
        filters={filters}
        pageInfo={result.pageInfo}
        path={path}
        sort={sort}
      />
    </div>
  );
}
