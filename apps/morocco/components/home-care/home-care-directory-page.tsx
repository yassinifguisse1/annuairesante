import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { HeartHandshake, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { HomeCareCategoriesSection } from "@/components/home-care/home-care-categories-section";
import {
  HomeCareFiltersForm,
  HomeCareFiltersSidebar,
} from "@/components/home-care/home-care-filters";
import { HomeCareRelatedLinks } from "@/components/home-care/home-care-related-links";
import { HomeCareResults } from "@/components/home-care/home-care-results";
import { HomeCareResultsToolbar } from "@/components/home-care/home-care-results-toolbar";
import { HomeCareSearchHeader } from "@/components/home-care/home-care-search-header";
import { MobileFilters } from "@/components/professionals/mobile-filters";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import {
  HOME_CARE_CITIES,
  HOME_CARE_SERVICES,
  listPopularHomeCareCityLinks,
  listRelatedHomeCareServices,
} from "@/config/home-care-directory";
import type {
  HomeCareDirectoryFilters,
  HomeCareDirectoryResult,
  HomeCareDirectorySort,
} from "@/domain/home-care-directory";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { countActiveHomeCareFilters } from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import { createRoutes } from "@/routing/routes";

export type HomeCareDirectoryPageProps = {
  locale: AppLocale;
  title: string;
  intro: string;
  localSupport?: string;
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: `/${string}`;
  result: HomeCareDirectoryResult;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  serviceSlug?: string;
  serviceName?: string;
  citySlug?: string;
  cityName?: string;
  context: "hub" | "service" | "city";
};

export async function HomeCareDirectoryPage({
  locale,
  title,
  intro,
  localSupport,
  breadcrumbs,
  canonicalPath,
  result,
  filters,
  sort,
  serviceSlug,
  serviceName,
  citySlug,
  cityName,
  context,
}: HomeCareDirectoryPageProps) {
  const t = await getTranslations("homeCareDirectory");
  const activeFilterCount = countActiveHomeCareFilters(filters);
  const services = HOME_CARE_SERVICES.map((item) => ({
    slug: item.slug,
    name: item.name[locale],
  }));
  const cities = HOME_CARE_CITIES.map((city) => ({
    slug: city.slug,
    name: city.name[locale],
  }));
  const relatedServices = serviceSlug
    ? listRelatedHomeCareServices(serviceSlug, locale)
    : HOME_CARE_SERVICES.filter((item) => item.popular).map((item) => ({
        slug: item.slug,
        name: item.name[locale],
        href: pathnames.homeCareService(item.slug) as `/${string}`,
      }));
  const popularCities = serviceSlug
    ? listPopularHomeCareCityLinks(serviceSlug, locale).filter(
        (city) => city.slug !== citySlug,
      )
    : HOME_CARE_CITIES.filter((city) => city.popular).map((city) => ({
        slug: city.slug,
        name: city.name[locale],
        href: pathnames.city(city.slug) as `/${string}`,
      }));
  const moroccoHref = serviceSlug
    ? createRoutes(locale).homeCareService(serviceSlug)
    : undefined;
  const relatedHref = relatedServices[0]?.href;

  return (
    <main id="contenu-principal">
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)]">
        <div className="relative mx-auto max-w-[1800px] overflow-hidden rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4.5vw,4.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 -right-20 size-[30rem] rounded-full border border-white/70 bg-white/20"
          />
          <div className="relative max-w-[64rem]">
            <Breadcrumbs items={breadcrumbs} />
            <p className="mt-7 flex items-center gap-2 text-xs font-bold tracking-[0.04em] text-[#09645f]">
              <HeartHandshake aria-hidden="true" size={16} />
              {t("eyebrow")}
            </p>
            <h1 className="mt-3 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.15rem,5vw,4.35rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [text-wrap:balance]">
              {title}
            </h1>
            <p className="mt-5 max-w-[48rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
              {intro}
            </p>
            {localSupport ? (
              <p className="mt-3 flex max-w-[48rem] items-start gap-2 text-sm leading-6 font-semibold text-[#567176]">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[#087f78]"
                  size={18}
                />
                {localSupport}
              </p>
            ) : null}

            <div className="scroll-mt-24" id="home-care-directory-search">
              <HomeCareSearchHeader
                cities={cities}
                services={services}
                {...(citySlug ? { currentCity: citySlug } : {})}
                {...(serviceSlug ? { currentService: serviceSlug } : {})}
              />
            </div>

            {context === "hub" ? (
              <nav aria-label={t("popularServices")} className="mt-5">
                <p className="mb-2 text-xs font-bold text-[#567176]">
                  {t("popularServices")}
                </p>
                <ul className="flex list-none flex-wrap gap-2 p-0">
                  {HOME_CARE_SERVICES.filter((item) => item.popular).map(
                    (item) => (
                      <li key={item.slug}>
                        <Link
                          className="inline-flex min-h-10 items-center rounded-full border border-white bg-white/75 px-3.5 text-sm font-bold text-[#29464b] no-underline shadow-sm transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                          href={pathnames.homeCareService(item.slug)}
                        >
                          {item.name[locale]}
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              </nav>
            ) : null}
          </div>
        </div>
      </section>

      {context === "hub" ? <HomeCareCategoriesSection locale={locale} /> : null}

      <section
        aria-label={t("filters.title")}
        className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]"
      >
        <div className="mx-auto grid max-w-[1500px] gap-5">
          <MobileFilters
            activeCount={activeFilterCount}
            activeLabel={t("filters.activeCount", { count: activeFilterCount })}
            closeLabel={t("filters.close")}
            openLabel={t("filters.open")}
            title={t("filters.title")}
          >
            <HomeCareFiltersForm
              action={canonicalPath}
              filters={filters}
              idPrefix="home-care-mobile-filter"
              sort={sort}
            />
          </MobileFilters>

          <div className="grid items-start gap-5 min-[1024px]:grid-cols-[16.5rem_minmax(0,1fr)]">
            <HomeCareFiltersSidebar
              action={canonicalPath}
              filters={filters}
              sort={sort}
            />
            <div className="grid min-w-0 gap-4">
              <HomeCareResultsToolbar
                action={canonicalPath}
                filters={filters}
                result={result}
                sort={sort}
                {...(serviceName ? { serviceName } : {})}
                {...(cityName ? { cityName } : {})}
              />
              <HomeCareResults
                context={context}
                filters={filters}
                path={canonicalPath}
                result={result}
                sort={sort}
                {...(moroccoHref && context === "city" ? { moroccoHref } : {})}
                {...(relatedHref ? { relatedHref } : {})}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#142d3210] bg-[#f5f8f7] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.5rem,5vw,4.5rem)]">
        <div className="mx-auto grid max-w-[1200px] gap-3 text-center">
          <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.5rem,3vw,2.2rem)] font-semibold tracking-[-0.045em] text-[#171d1f]">
            {t(
              `context.${context === "hub" ? "hubTitle" : context === "city" ? "cityTitle" : "serviceTitle"}`,
            )}
          </h2>
          <p className="mx-auto max-w-[52rem] text-sm leading-7 text-[#567176] min-[640px]:text-base">
            {t(
              `context.${context === "hub" ? "hubBody" : context === "city" ? "cityBody" : "serviceBody"}`,
            )}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1500px] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.5rem,5vw,4.5rem)]">
        <HomeCareRelatedLinks
          popularCities={popularCities}
          relatedServices={relatedServices}
        />
      </div>
    </main>
  );
}
