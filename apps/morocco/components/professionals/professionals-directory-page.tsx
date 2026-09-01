import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { ShieldCheck, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import { DirectoryRelatedLinks } from "@/components/professionals/directory-related-links";
import {
  ProfessionalFiltersForm,
  ProfessionalFiltersSidebar,
} from "@/components/professionals/professional-filters";
import { ProfessionalResults } from "@/components/professionals/professional-results";
import { ProfessionalsSearchHeader } from "@/components/professionals/professionals-search-header";
import { ResultsToolbar } from "@/components/professionals/results-toolbar";
import { MobileFilters } from "@/components/professionals/mobile-filters";
import {
  PROFESSIONAL_CITIES,
  PROFESSIONAL_SPECIALTIES,
} from "@/config/professional-directory";
import type {
  ProfessionalDirectoryFilters,
  ProfessionalDirectoryResult,
  ProfessionalDirectorySort,
} from "@/domain/professional-directory";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { createRoutes } from "@/routing/routes";
import { countActiveProfessionalFilters } from "@/routing/filters";

export type ProfessionalsDirectoryPageProps = {
  locale: AppLocale;
  title: string;
  intro: string;
  localSupport?: string;
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: `/${string}`;
  result: ProfessionalDirectoryResult;
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  specialtySlug?: string;
  citySlug?: string;
  context: "hub" | "specialty" | "city";
};

export async function ProfessionalsDirectoryPage({
  locale,
  title,
  intro,
  localSupport,
  breadcrumbs,
  canonicalPath,
  result,
  filters,
  sort,
  specialtySlug,
  citySlug,
  context,
}: ProfessionalsDirectoryPageProps) {
  const t = await getTranslations("professionalDirectory");
  const activeFilterCount = countActiveProfessionalFilters(filters);
  const specialties = PROFESSIONAL_SPECIALTIES.map((specialty) => ({
    slug: specialty.slug,
    name: specialty.name[locale],
  }));
  const cities = PROFESSIONAL_CITIES.map((city) => ({
    slug: city.slug,
    name: city.name[locale],
  }));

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
              <Sparkles aria-hidden="true" size={16} />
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
                  className="mt-0.5 shrink-0 text-[#087f78]"
                  aria-hidden="true"
                  size={18}
                />
                {localSupport}
              </p>
            ) : null}

            <ProfessionalsSearchHeader
              cities={cities}
              specialties={specialties}
              {...(citySlug ? { currentCity: citySlug } : {})}
              {...(specialtySlug ? { currentSpecialty: specialtySlug } : {})}
            />

            {context === "hub" ? (
              <nav className="mt-5" aria-label={t("popularSpecialties")}>
                <p className="mb-2 text-xs font-bold text-[#567176]">
                  {t("popularSpecialties")}
                </p>
                <ul className="flex list-none flex-wrap gap-2 p-0">
                  {PROFESSIONAL_SPECIALTIES.filter((item) => item.popular).map(
                    (specialty) => (
                      <li key={specialty.slug}>
                        <Link
                          className="inline-flex min-h-10 items-center rounded-full border border-white bg-white/75 px-3.5 text-sm font-bold text-[#29464b] no-underline shadow-sm transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                          href={pathnames.specialty(specialty.slug)}
                        >
                          {specialty.name[locale]}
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

      <section
        className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]"
        aria-label={t("filters.title")}
      >
        <div className="mx-auto grid max-w-[1500px] gap-5">
          <MobileFilters
            activeCount={activeFilterCount}
            activeLabel={t("filters.activeCount", { count: activeFilterCount })}
            closeLabel={t("filters.close")}
            openLabel={t("filters.open")}
            title={t("filters.title")}
          >
            <ProfessionalFiltersForm
              action={canonicalPath}
              filters={filters}
              idPrefix="mobile-filter"
              sort={sort}
              {...(citySlug ? { citySlug } : {})}
            />
          </MobileFilters>

          <div className="grid items-start gap-5 min-[1024px]:grid-cols-[16.5rem_minmax(0,1fr)]">
            <ProfessionalFiltersSidebar
              action={canonicalPath}
              filters={filters}
              sort={sort}
              {...(citySlug ? { citySlug } : {})}
            />
            <div className="grid min-w-0 gap-4">
              <ResultsToolbar
                action={canonicalPath}
                filters={filters}
                sort={sort}
                total={result.total}
                {...(citySlug ? { citySlug } : {})}
              />
              <ProfessionalResults
                {...(citySlug && specialtySlug
                  ? {
                      changeCityHref:
                        createRoutes(locale).specialty(specialtySlug),
                    }
                  : {})}
                {...(citySlug ? { citySlug } : {})}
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
          <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.5rem,3vw,2.2rem)] font-semibold tracking-[-0.045em] text-[#171d1f]">
            {t(
              `context.${context === "hub" ? "hubTitle" : context === "city" ? "cityTitle" : "specialtyTitle"}`,
            )}
          </h2>
          <p className="mx-auto max-w-[52rem] text-sm leading-7 text-[#567176] min-[640px]:text-base">
            {t(
              `context.${context === "hub" ? "hubBody" : context === "city" ? "cityBody" : "specialtyBody"}`,
            )}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1500px] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.5rem,5vw,4.5rem)]">
        <DirectoryRelatedLinks
          cities={PROFESSIONAL_CITIES}
          locale={locale}
          specialties={PROFESSIONAL_SPECIALTIES}
          {...(citySlug ? { citySlug } : {})}
          {...(specialtySlug ? { specialtySlug } : {})}
        />
      </div>
    </main>
  );
}
