import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import {
  Building2,
  ChevronDown,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ProductCard } from "@/components/company/product-card";
import { AppPageLink } from "@/components/routing/app-page-link";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import {
  ActiveFilterChips,
  CompanyQuickFilters,
  companyFilterChips,
  DirectoryNameSearch,
  professionalFilterChips,
  ProfessionalQuickFilters,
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
import type { PublicProductWithCompany } from "@/convex/publicDirectory/validators";
import { pathnames } from "@/routing/pathnames";
import {
  serializePublicCompanyDirectoryParams,
  serializePublicProfessionalDirectoryParams,
} from "@/routing/filters";

export function DirectoryHero({
  breadcrumbs,
  eyebrow,
  title,
  intro,
  support,
  kind,
  children,
}: {
  breadcrumbs: readonly BreadcrumbItem[];
  eyebrow: string;
  title: string;
  intro: string;
  support?: string | undefined;
  kind: "professional" | "company";
  /** Optional slot under the intro, e.g. the directory name search. */
  children?: React.ReactNode;
}) {
  const Icon = kind === "professional" ? Stethoscope : Building2;
  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1rem,2.5vw,2rem)]">
      <div className="mx-auto max-w-[1500px] rounded-[2rem] bg-[linear-gradient(150deg,#eef7f4_0%,#f6faf8_50%,#fdf6ee_100%)] px-[clamp(1.1rem,4vw,3rem)] py-[clamp(1.4rem,3.5vw,2.5rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.06)]">
        <Breadcrumbs items={breadcrumbs} />
        <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.75rem] font-bold text-[#09645f] shadow-[0_0_0_1px_rgba(8,127,120,0.12)]">
          <Icon aria-hidden="true" size={14} strokeWidth={2} />
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-[26ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,3.4vw,2.85rem)] leading-[1.06] font-semibold tracking-[-0.045em] text-[#11201f] [text-wrap:balance]">
          {title}
        </h1>
        <p className="mt-3 max-w-[46rem] text-[0.98rem] leading-7 text-[#3b5a5f] [text-wrap:pretty]">
          {intro}
        </p>
        {support ? (
          <p className="mt-2 flex max-w-[46rem] items-start gap-2 text-sm leading-6 font-semibold text-[#567176]">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[#087f78]"
              size={17}
            />
            {support}
          </p>
        ) : null}
        {children}
      </div>
    </section>
  );
}

function FiltersDisclosure({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <details className="group/filters rounded-[1.5rem] bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.07)] min-[1024px]:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-bold text-[#142d32] [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <SlidersHorizontal aria-hidden="true" size={17} strokeWidth={2} />
          {label}
          {count > 0 ? (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#087f78] px-1.5 text-[0.7rem] leading-5 text-white tabular-nums">
              {count}
            </span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="text-[#567176] transition-transform duration-150 group-open/filters:rotate-180"
          size={17}
        />
      </summary>
      <div className="border-t border-[#142d320f] p-4">{children}</div>
    </details>
  );
}

function FiltersPanel({
  title,
  clearLabel,
  clearHref,
  hasActive,
  children,
}: {
  title: string;
  clearLabel: string;
  clearHref: string;
  hasActive: boolean;
  children: React.ReactNode;
}) {
  return (
    <aside
      aria-label={title}
      className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-[1.5rem] bg-white p-5 shadow-[0_0_0_1px_rgba(20,45,50,0.06),0_12px_32px_rgba(35,65,67,0.06)] [scrollbar-width:thin] min-[1024px]:block"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-[#11201f]">
          <SlidersHorizontal aria-hidden="true" size={17} strokeWidth={2} />
          {title}
        </h2>
        {hasActive ? (
          <AppPageLink
            className="text-[0.8rem] font-semibold text-[#087f78] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            href={clearHref}
            scroll={false}
          >
            {clearLabel}
          </AppPageLink>
        ) : null}
      </div>
      {children}
    </aside>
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
  eyebrow,
  heroLinks,
  afterResults,
  emptyAction,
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
  /** Overrides the generic directory eyebrow. */
  eyebrow?: string | undefined;
  /** Replaces the profession shortcuts under the name search. */
  heroLinks?: React.ReactNode;
  /** Extra sections under the results, e.g. related pages. */
  afterResults?: React.ReactNode;
  /** Where an empty page with no filters set should send visitors. */
  emptyAction?: { href: string; label: string } | undefined;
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
  const chips = await professionalFilterChips({
    path: canonicalPath,
    filters,
    catalogs,
    lockedSpecialty,
    lockedPhysicalCity,
  });
  return (
    <main id="contenu-principal">
      <DirectoryHero
        breadcrumbs={breadcrumbs}
        eyebrow={eyebrow ?? t("eyebrow")}
        intro={intro}
        kind="professional"
        support={support}
        title={title}
      >
        <DirectoryNameSearch
          action={canonicalPath}
          keep={serializePublicProfessionalDirectoryParams({ filters })}
          placeholder={common("professionalSearchPlaceholder")}
          value={filters.searchText}
        />
        {heroLinks ??
          (lockedSpecialty ? null : (
            <ProfessionalQuickFilters
              catalogs={catalogs}
              filters={filters}
              path={canonicalPath}
            />
          ))}
      </DirectoryHero>
      <section
        aria-label={common("filters")}
        className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.25rem,3vw,2rem)] pb-[clamp(2rem,5vw,4.5rem)]"
      >
        <div className="mx-auto grid max-w-[1500px] gap-4">
          <FiltersDisclosure
            count={chips.length}
            label={common("filtersHeading")}
          >
            <PublicProfessionalFiltersForm
              {...formProps}
              idPrefix="professional-mobile"
            />
          </FiltersDisclosure>
          <div className="grid items-start gap-6 min-[1024px]:grid-cols-[17.5rem_minmax(0,1fr)]">
            <FiltersPanel
              clearHref={canonicalPath}
              clearLabel={common("clearAll")}
              hasActive={chips.length > 0}
              title={common("filtersHeading")}
            >
              <PublicProfessionalFiltersForm
                {...formProps}
                autoSubmit
                idPrefix="professional-desktop"
              />
            </FiltersPanel>
            <div className="grid min-w-0 gap-4">
              <ActiveFilterChips chips={chips} clearHref={canonicalPath} />
              <PublicProfessionalResults
                emptyAction={chips.length === 0 ? emptyAction : undefined}
                filters={filters}
                path={canonicalPath}
                result={result}
              />
              {afterResults}
            </div>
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
  lockedCategory = false,
  lockedEquipment = false,
  lockedPhysicalCity = false,
  lockedService = false,
  products = [],
  heroLinks,
  afterResults,
  emptyAction,
}: {
  title: string;
  intro: string;
  support?: string | undefined;
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: Parameters<typeof PublicCompanyResults>[0]["path"];
  result: PublicCompanyDirectoryPage;
  filters: PublicCompanyDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
  lockedCategory?: boolean;
  lockedEquipment?: boolean;
  lockedPhysicalCity?: boolean;
  lockedService?: boolean;
  /** Products of the locked Equipment Type, shown until the visitor filters companies. */
  products?: readonly PublicProductWithCompany[];
  /** Replaces the category and offer shortcuts under the name search. */
  heroLinks?: React.ReactNode;
  /** Extra sections under the results, e.g. related pages. */
  afterResults?: React.ReactNode;
  /** Where an empty page with no filters set should send visitors. */
  emptyAction?: { href: string; label: string } | undefined;
}) {
  const [t, common, productCopy] = await Promise.all([
    getTranslations("companyDirectory"),
    getTranslations("publicDirectory"),
    getTranslations("companyProfile.product"),
  ]);
  const formProps = {
    action: canonicalPath,
    catalogs,
    filters,
    lockedCategory,
    lockedEquipment,
    lockedPhysicalCity,
    lockedService,
  };
  const chips = await companyFilterChips({
    path: canonicalPath,
    filters,
    catalogs,
    lockedCategory,
    lockedEquipment,
    lockedPhysicalCity,
    lockedService,
  });
  return (
    <main id="contenu-principal">
      <DirectoryHero
        breadcrumbs={breadcrumbs}
        eyebrow={t("eyebrow")}
        intro={intro}
        kind="company"
        support={support}
        title={title}
      >
        <DirectoryNameSearch
          action={canonicalPath}
          keep={serializePublicCompanyDirectoryParams({ filters })}
          placeholder={common("companySearchPlaceholder")}
          value={filters.searchText}
        />
        {heroLinks ?? (
          <CompanyQuickFilters
            catalogs={catalogs}
            filters={filters}
            path={canonicalPath}
          />
        )}
      </DirectoryHero>
      {products.length > 0 && chips.length === 0 ? (
        <section
          aria-labelledby="equipment-products"
          className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.25rem,3vw,2rem)]"
        >
          <div className="mx-auto max-w-[1500px]">
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-semibold tracking-[-0.03em] text-[#171d1f]"
              id="equipment-products"
            >
              {productCopy("typeHeading")}
            </h2>
            <ul className="m-0 mt-4 grid list-none gap-4 p-0 min-[560px]:grid-cols-2 min-[960px]:grid-cols-3 min-[1280px]:grid-cols-4">
              {products.map((product) => (
                <li className="min-w-0" key={`${product.company.slug}/${product.productSlug}`}>
                  <ProductCard
                    company={product.company.displayName}
                    href={pathnames.companyProduct(product.company.slug, product.productSlug)}
                    product={product}
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
      <section
        aria-label={common("filters")}
        className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.25rem,3vw,2rem)] pb-[clamp(2rem,5vw,4.5rem)]"
      >
        <div className="mx-auto grid max-w-[1500px] gap-4">
          <FiltersDisclosure
            count={chips.length}
            label={common("filtersHeading")}
          >
            <PublicCompanyFiltersForm
              {...formProps}
              idPrefix="company-mobile"
            />
          </FiltersDisclosure>
          <div className="grid items-start gap-6 min-[1024px]:grid-cols-[17.5rem_minmax(0,1fr)]">
            <FiltersPanel
              clearHref={canonicalPath}
              clearLabel={common("clearAll")}
              hasActive={chips.length > 0}
              title={common("filtersHeading")}
            >
              <PublicCompanyFiltersForm
                {...formProps}
                autoSubmit
                idPrefix="company-desktop"
              />
            </FiltersPanel>
            <div className="grid min-w-0 gap-4">
              <ActiveFilterChips chips={chips} clearHref={canonicalPath} />
              <PublicCompanyResults
                emptyAction={chips.length === 0 ? emptyAction : undefined}
                filters={filters}
                path={canonicalPath}
                result={result}
              />
              {afterResults}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
