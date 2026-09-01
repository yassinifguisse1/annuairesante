import { getTranslations } from "next-intl/server";

import { CompanyDirectoryCard } from "@/components/companies/company-directory-card";
import { CompanyGridCard } from "@/components/companies/company-grid-card";
import {
  DIRECTORY_GRID_CLASS,
  DirectoryResults,
} from "@/components/directory/directory-results";
import { EquipmentDirectoryPagination } from "@/components/equipment/equipment-directory-pagination";
import { EquipmentEmptyState } from "@/components/equipment/equipment-empty-state";
import type { CompanyDirectoryItem } from "@/domain/company-directory";
import type {
  EquipmentDirectoryFilters,
  EquipmentDirectoryResult,
  EquipmentDirectorySort,
} from "@/domain/equipment-directory";

export type EquipmentResultsProps = {
  result: EquipmentDirectoryResult;
  path: `/${string}`;
  filters: EquipmentDirectoryFilters;
  sort: EquipmentDirectorySort;
  context: "hub" | "product" | "city";
  moroccoHref?: `/${string}`;
};

function companyCopy(
  t: Awaited<ReturnType<typeof getTranslations<"equipmentDirectory.results">>>,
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

export async function EquipmentResults({
  result,
  path,
  filters,
  sort,
  context,
  moroccoHref,
}: EquipmentResultsProps) {
  const t = await getTranslations("equipmentDirectory.results");

  if (result.items.length === 0) {
    const hasFilters = Object.values(filters).some(Boolean);
    return (
      <EquipmentEmptyState
        context={context}
        hasFilters={hasFilters}
        {...(moroccoHref ? { moroccoHref } : {})}
        resetHref={path}
      />
    );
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
      <EquipmentDirectoryPagination
        filters={filters}
        pageInfo={result.pageInfo}
        path={path}
        sort={sort}
      />
    </div>
  );
}
