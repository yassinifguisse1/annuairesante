import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { Building2, ShieldCheck, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import {
  PublicCompanyFiltersForm,
  PublicProfessionalFiltersForm,
} from "@/components/public-directory/public-directory-filters";
import {
  PublicCompanyResults,
  PublicProfessionalResults,
} from "@/components/public-directory/public-directory-results";
import type {
  PublicCompanyDirectoryFilters,
  PublicCompanyDirectoryPage,
  PublicDirectoryCatalogs,
  PublicProfessionalDirectoryFilters,
  PublicProfessionalDirectoryPage,
} from "@/domain/public-directory";

export function DirectoryHero({
  breadcrumbs,
  eyebrow,
  title,
  intro,
  support,
  kind,
}: {
  breadcrumbs: readonly BreadcrumbItem[];
  eyebrow: string;
  title: string;
  intro: string;
  support?: string | undefined;
  kind: "professional" | "company";
}) {
  const Icon = kind === "professional" ? Sparkles : Building2;
  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)]">
      <div className="relative mx-auto max-w-[1800px] overflow-hidden rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4.5vw,4.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
        <div
          className="pointer-events-none absolute -top-32 -right-20 size-[30rem] rounded-full border border-white/70 bg-white/20"
          aria-hidden="true"
        />
        <div className="relative max-w-[64rem]">
          <Breadcrumbs items={breadcrumbs} />
          <p className="mt-7 flex items-center gap-2 text-xs font-bold tracking-[0.04em] text-[#09645f]">
            <Icon aria-hidden="true" size={16} />
            {eyebrow}
          </p>
          <h1 className="mt-3 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.15rem,5vw,4.35rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [text-wrap:balance]">
            {title}
          </h1>
          <p className="mt-5 max-w-[48rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
            {intro}
          </p>
          {support ? (
            <p className="mt-3 flex max-w-[48rem] items-start gap-2 text-sm leading-6 font-semibold text-[#567176]">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#087f78]"
                size={18}
              />
              {support}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function FiltersDisclosure({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <details className="rounded-[1.2rem] border border-[#142d3214] bg-white p-4 min-[1024px]:hidden">
      <summary className="min-h-11 cursor-pointer content-center text-sm font-bold text-[#142d32]">
        {label}
      </summary>
      <div className="mt-4 border-t border-[#142d3212] pt-4">{children}</div>
    </details>
  );
}

export async function RealProfessionalsDirectoryPage({
  title,
  intro,
  support,
  breadcrumbs,
  canonicalPath,
  result,
  filters,
  catalogs,
  lockedSpecialty = false,
  lockedPhysicalCity = false,
}: {
  title: string;
  intro: string;
  support?: string | undefined;
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: Parameters<typeof PublicProfessionalResults>[0]["path"];
  result: PublicProfessionalDirectoryPage;
  filters: PublicProfessionalDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
  lockedSpecialty?: boolean;
  lockedPhysicalCity?: boolean;
}) {
  const [t, common] = await Promise.all([
    getTranslations("professionalDirectory"),
    getTranslations("publicDirectory"),
  ]);
  const formProps = {
    action: canonicalPath,
    catalogs,
    filters,
    lockedSpecialty,
    lockedPhysicalCity,
  };
  return (
    <main id="contenu-principal">
      <DirectoryHero
        breadcrumbs={breadcrumbs}
        eyebrow={t("eyebrow")}
        intro={intro}
        kind="professional"
        support={support}
        title={title}
      />
      <section
        aria-label={common("filters")}
        className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]"
      >
        <div className="mx-auto grid max-w-[1500px] gap-5">
          <FiltersDisclosure label={common("filters")}>
            <PublicProfessionalFiltersForm
              {...formProps}
              idPrefix="professional-mobile"
            />
          </FiltersDisclosure>
          <div className="grid items-start gap-5 min-[1024px]:grid-cols-[18rem_minmax(0,1fr)]">
            <aside
              aria-label={common("filters")}
              className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-[1.25rem] border border-[#142d3214] bg-white p-5 shadow-[0_12px_34px_rgba(35,65,67,0.07)] min-[1024px]:block"
            >
              <PublicProfessionalFiltersForm
                {...formProps}
                idPrefix="professional-desktop"
              />
            </aside>
            <PublicProfessionalResults
              filters={filters}
              path={canonicalPath}
              result={result}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export async function RealCompaniesDirectoryPage({
  title,
  intro,
  support,
  breadcrumbs,
  canonicalPath,
  result,
  filters,
  catalogs,
  lockedEquipment = false,
  lockedPhysicalCity = false,
  lockedService = false,
}: {
  title: string;
  intro: string;
  support?: string | undefined;
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: Parameters<typeof PublicCompanyResults>[0]["path"];
  result: PublicCompanyDirectoryPage;
  filters: PublicCompanyDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
  lockedEquipment?: boolean;
  lockedPhysicalCity?: boolean;
  lockedService?: boolean;
}) {
  const [t, common] = await Promise.all([
    getTranslations("companyDirectory"),
    getTranslations("publicDirectory"),
  ]);
  const formProps = {
    action: canonicalPath,
    catalogs,
    filters,
    lockedEquipment,
    lockedPhysicalCity,
    lockedService,
  };
  return (
    <main id="contenu-principal">
      <DirectoryHero
        breadcrumbs={breadcrumbs}
        eyebrow={t("eyebrow")}
        intro={intro}
        kind="company"
        support={support}
        title={title}
      />
      <section
        aria-label={common("filters")}
        className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]"
      >
        <div className="mx-auto grid max-w-[1500px] gap-5">
          <FiltersDisclosure label={common("filters")}>
            <PublicCompanyFiltersForm
              {...formProps}
              idPrefix="company-mobile"
            />
          </FiltersDisclosure>
          <div className="grid items-start gap-5 min-[1024px]:grid-cols-[18rem_minmax(0,1fr)]">
            <aside
              aria-label={common("filters")}
              className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-[1.25rem] border border-[#142d3214] bg-white p-5 shadow-[0_12px_34px_rgba(35,65,67,0.07)] min-[1024px]:block"
            >
              <PublicCompanyFiltersForm
                {...formProps}
                idPrefix="company-desktop"
              />
            </aside>
            <PublicCompanyResults
              filters={filters}
              path={canonicalPath}
              result={result}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
