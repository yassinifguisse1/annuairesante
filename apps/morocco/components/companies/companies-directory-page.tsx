import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { Building2, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  CompanyFiltersForm,
  CompanyFiltersSidebar,
} from "@/components/companies/company-filters";
import { CompanyResults } from "@/components/companies/company-results";
import { CompanyResultsToolbar } from "@/components/companies/company-results-toolbar";
import { CompaniesSearchHeader } from "@/components/companies/companies-search-header";
import { MobileFilters } from "@/components/professionals/mobile-filters";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import {
  COMPANY_ACTIVITIES,
  COMPANY_CITIES,
  findCompanyActivity,
  findCompanyCity,
} from "@/config/company-directory";
import type {
  CompanyDirectoryFilters,
  CompanyDirectoryResult,
  CompanyDirectorySort,
} from "@/domain/company-directory";
import type { AppLocale } from "@/i18n/locales";
import { countActiveCompanyFilters } from "@/routing/filters";

export type CompaniesDirectoryPageProps = {
  locale: AppLocale;
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: `/${string}`;
  result: CompanyDirectoryResult;
  filters: CompanyDirectoryFilters;
  sort: CompanyDirectorySort;
};

export async function CompaniesDirectoryPage({
  locale,
  breadcrumbs,
  canonicalPath,
  result,
  filters,
  sort,
}: CompaniesDirectoryPageProps) {
  const t = await getTranslations("companyDirectory");
  const activeFilterCount = countActiveCompanyFilters(filters);
  const activities = COMPANY_ACTIVITIES.map((activity) => ({
    slug: activity.slug,
    name: activity.name[locale],
  }));
  const cities = COMPANY_CITIES.map((city) => ({
    slug: city.slug,
    name: city.name[locale],
  }));
  const activityName = findCompanyActivity(filters.activity)?.name[locale];
  const cityName = findCompanyCity(filters.city)?.name[locale];

  return (
    <main id="contenu-principal">
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)]">
        <div className="relative mx-auto max-w-[1800px] overflow-hidden rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4.5vw,4.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
          <div
            className="pointer-events-none absolute -top-32 -right-20 size-[30rem] rounded-full border border-white/70 bg-white/20"
            aria-hidden="true"
          />
          <div className="relative max-w-[64rem]">
            <Breadcrumbs items={breadcrumbs} />
            <p className="mt-7 flex items-center gap-2 text-xs font-bold tracking-[0.04em] text-[#09645f]">
              <Building2 aria-hidden="true" size={16} />
              {t("eyebrow")}
            </p>
            <h1 className="mt-3 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.15rem,5vw,4.35rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [text-wrap:balance]">
              {t("title")}
            </h1>
            <p className="mt-5 max-w-[48rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
              {t("intro")}
            </p>
            <p className="mt-3 flex max-w-[48rem] items-start gap-2 text-sm leading-6 font-semibold text-[#567176]">
              <ShieldCheck
                className="mt-0.5 shrink-0 text-[#087f78]"
                aria-hidden="true"
                size={18}
              />
              {t("support")}
            </p>

            <div id="company-directory-search" className="scroll-mt-24">
              <CompaniesSearchHeader
                activities={activities}
                cities={cities}
                {...(filters.activity
                  ? { currentActivity: filters.activity }
                  : {})}
                {...(filters.city ? { currentCity: filters.city } : {})}
              />
            </div>
          </div>
        </div>
      </section>

      <section
        className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]"
        aria-label={t("filters.title")}
      >
        <div className="mx-auto grid max-w-[1500px] gap-5">
          <MobileFilters
            activeCount={activeFilterCount}
            activeLabel={t("filters.activeCount", {
              count: activeFilterCount,
            })}
            closeLabel={t("filters.close")}
            openLabel={t("filters.open")}
            title={t("filters.title")}
            desktopBreakpoint="wide"
          >
            <CompanyFiltersForm
              action={canonicalPath}
              activities={activities}
              cities={cities}
              filters={filters}
              idPrefix="company-mobile-filter"
              sort={sort}
            />
          </MobileFilters>

          <div className="grid items-start gap-5 min-[1180px]:grid-cols-[17rem_minmax(0,1fr)]">
            <CompanyFiltersSidebar
              action={canonicalPath}
              activities={activities}
              cities={cities}
              filters={filters}
              sort={sort}
            />
            <div className="grid min-w-0 gap-4">
              <CompanyResultsToolbar
                action={canonicalPath}
                filters={filters}
                sort={sort}
                total={result.total}
                {...(activityName ? { activityName } : {})}
                {...(cityName ? { cityName } : {})}
              />
              <CompanyResults
                filters={filters}
                path={canonicalPath}
                result={result}
                sort={sort}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#142d3210] bg-[#f5f8f7] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.5rem,5vw,4.5rem)]">
        <div className="mx-auto grid max-w-[1200px] gap-3 text-center">
          <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.5rem,3vw,2.2rem)] font-semibold tracking-[-0.045em] text-[#171d1f] [text-wrap:balance]">
            {t("contextTitle")}
          </h2>
          <p className="mx-auto max-w-[52rem] text-sm leading-7 text-[#567176] [text-wrap:pretty] min-[640px]:text-base">
            {t("contextBody")}
          </p>
        </div>
      </section>
    </main>
  );
}
