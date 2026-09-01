import { getTranslations } from "next-intl/server";

import { CompanyDirectoryCard } from "@/components/companies/company-directory-card";
import { CompanyGridCard } from "@/components/companies/company-grid-card";
import {
  DIRECTORY_GRID_CLASS,
  DirectoryResults,
} from "@/components/directory/directory-results";
import { HomeCareDirectoryPagination } from "@/components/home-care/home-care-directory-pagination";
import { HomeCareEmptyState } from "@/components/home-care/home-care-empty-state";
import { ProfessionalGridCard } from "@/components/professionals/professional-grid-card";
import { ProfessionalListingCard } from "@/components/professionals/professional-listing-card";
import type {
  HomeCareDirectoryFilters,
  HomeCareDirectoryResult,
  HomeCareDirectorySort,
} from "@/domain/home-care-directory";

export type HomeCareResultsProps = {
  result: HomeCareDirectoryResult;
  path: `/${string}`;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  context: "hub" | "service" | "city";
  moroccoHref?: `/${string}`;
  relatedHref?: `/${string}`;
};

export async function HomeCareResults({
  result,
  path,
  filters,
  sort,
  context,
  moroccoHref,
  relatedHref,
}: HomeCareResultsProps) {
  const t = await getTranslations("homeCareDirectory.results");
  const professionalT = await getTranslations("professionalDirectory.results");
  const companyT = await getTranslations("companyDirectory.results");

  if (result.items.length === 0) {
    const hasFilters = Object.entries(filters).some(([key, value]) => {
      if (key === "providerType") return value !== "all";
      return Boolean(value);
    });

    return (
      <HomeCareEmptyState
        context={context}
        hasFilters={hasFilters}
        resetHref={path}
        {...(moroccoHref ? { moroccoHref } : {})}
        {...(relatedHref ? { relatedHref } : {})}
      />
    );
  }

  return (
    <div className="grid gap-5">
      <DirectoryResults
        grid={
          <ul className={DIRECTORY_GRID_CLASS} role="list">
            {result.items.map((provider) => (
              <li className="min-w-0" key={`${provider.kind}-${provider.item.id}`}>
                {provider.kind === "professional" ? (
                  <ProfessionalGridCard
                    copy={{
                      verified: t("verified"),
                      homeVisit: professionalT("homeVisit"),
                      cabinet: professionalT("cabinet"),
                      viewProfile: t("viewProfile"),
                    }}
                    professional={provider.item}
                  />
                ) : (
                  <CompanyGridCard
                    company={provider.item}
                    copy={{
                      verified: t("verified"),
                      viewProfile: t("viewProfile"),
                      call: companyT("call", { name: provider.item.name }),
                      capabilitiesLabel: companyT("capabilitiesLabel"),
                      capabilities: {
                        sale: companyT("capabilities.sale"),
                        rental: companyT("capabilities.rental"),
                        delivery: companyT("capabilities.delivery"),
                        installation: companyT("capabilities.installation"),
                        maintenance: companyT("capabilities.maintenance"),
                        homeIntervention:
                          companyT("capabilities.homeIntervention"),
                      },
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        }
        list={
          <ul className="grid list-none gap-4 p-0" role="list">
            {result.items.map((provider) => (
              <li className="min-w-0" key={`${provider.kind}-${provider.item.id}`}>
                {provider.kind === "professional" ? (
                  <ProfessionalListingCard
                    copy={{
                      verified: t("verified"),
                      homeVisit: professionalT("homeVisit"),
                      cabinet: professionalT("cabinet"),
                      languages: professionalT("languages"),
                      availability: professionalT(
                        `availability.${provider.item.availability}`,
                      ),
                      viewProfile: t("viewProfile"),
                    }}
                    professional={provider.item}
                  />
                ) : (
                  <CompanyDirectoryCard
                    company={provider.item}
                    copy={{
                      verified: t("verified"),
                      viewProfile: t("viewProfile"),
                      call: companyT("call", { name: provider.item.name }),
                      capabilitiesLabel: companyT("capabilitiesLabel"),
                      capabilities: {
                        sale: companyT("capabilities.sale"),
                        rental: companyT("capabilities.rental"),
                        delivery: companyT("capabilities.delivery"),
                        installation: companyT("capabilities.installation"),
                        maintenance: companyT("capabilities.maintenance"),
                        homeIntervention:
                          companyT("capabilities.homeIntervention"),
                      },
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        }
      />
      <HomeCareDirectoryPagination
        filters={filters}
        pageInfo={result.pageInfo}
        path={path}
        sort={sort}
      />
    </div>
  );
}
