import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { DirectoryHero } from "@/components/public-directory/public-directory-pages";
import { getPublicProviderCardCopy } from "@/components/public-directory/public-directory-results";
import {
  PublicCompanyCardView,
  PublicProfessionalCardView,
} from "@/components/public-directory/public-provider-cards";
import { AppPageLink } from "@/components/routing/app-page-link";
import type {
  PublicCompanyDirectoryPage,
  PublicDirectoryOption,
  PublicProfessionalDirectoryPage,
} from "@/domain/public-directory";
import { Link } from "@/i18n/navigation";

export async function PublicCatalogHub({
  breadcrumbs,
  eyebrow,
  title,
  intro,
  options,
  hrefFor,
}: {
  breadcrumbs: readonly BreadcrumbItem[];
  eyebrow: string;
  title: string;
  intro: string;
  options: readonly PublicDirectoryOption[];
  hrefFor: (slug: string) => string;
}) {
  const common = await getTranslations("publicDirectory");
  const visibleOptions = options.filter(
    (option): option is PublicDirectoryOption & { name: string } =>
      option.name !== null,
  );
  return (
    <main id="contenu-principal">
      <DirectoryHero
        breadcrumbs={breadcrumbs}
        eyebrow={eyebrow}
        intro={intro}
        kind="company"
        title={title}
      />
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="text-2xl font-semibold tracking-[-0.04em] text-[#171d1f]">
            {common("browse")}
          </h2>
          {visibleOptions.length > 0 ? (
            <ul className="mt-5 grid list-none gap-3 p-0 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {visibleOptions.map((option) => (
                <li key={option.key}>
                  <Link
                    className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-[#142d3214] bg-white px-5 py-3 font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                    href={hrefFor(option.slug)}
                  >
                    {option.name}
                    <ArrowRight
                      aria-hidden="true"
                      className="shrink-0 rtl:rotate-180"
                      size={17}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-[#142d3230] bg-white p-6 text-sm text-[#567176]">
              {common("emptyCatalog")}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function DiscoveryNextPage({
  href,
  label,
  ariaLabel,
}: {
  href: string;
  label: string;
  ariaLabel: string;
}) {
  return (
    <nav className="mt-5 flex justify-end" aria-label={ariaLabel}>
      <AppPageLink
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#142d32] px-5 text-sm font-bold text-white no-underline hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href={href}
      >
        {label}
        <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />
      </AppPageLink>
    </nav>
  );
}

export async function PublicProviderDiscoveryPage({
  breadcrumbs,
  eyebrow,
  title,
  intro,
  professionals,
  companies,
  professionalsNextHref,
  companiesNextHref,
}: {
  breadcrumbs: readonly BreadcrumbItem[];
  eyebrow: string;
  title: string;
  intro: string;
  professionals: PublicProfessionalDirectoryPage;
  companies: PublicCompanyDirectoryPage;
  professionalsNextHref?: string | undefined;
  companiesNextHref?: string | undefined;
}) {
  const [common, copy] = await Promise.all([
    getTranslations("publicDirectory"),
    getPublicProviderCardCopy(),
  ]);
  return (
    <main id="contenu-principal">
      <DirectoryHero
        breadcrumbs={breadcrumbs}
        eyebrow={eyebrow}
        intro={intro}
        kind="professional"
        title={title}
      />
      <div className="mx-auto grid max-w-[1500px] gap-12 px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,4.5rem)]">
        <section aria-labelledby="discovery-professionals">
          <h2
            className="text-2xl font-semibold tracking-[-0.04em] text-[#171d1f]"
            id="discovery-professionals"
          >
            {common("professionals")}
          </h2>
          {professionals.items.length > 0 ? (
            <ul className="mt-5 grid list-none gap-4 p-0 min-[720px]:grid-cols-2 min-[1180px]:grid-cols-3">
              {professionals.items.map((professional) => (
                <li key={professional.slug}>
                  <PublicProfessionalCardView
                    copy={copy}
                    professional={professional}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-[#142d3230] bg-white p-6 text-sm text-[#567176]">
              {common("noProfessionals")}
            </p>
          )}
          {!professionals.isDone && professionalsNextHref ? (
            <DiscoveryNextPage
              ariaLabel={common("paginationProfessionals")}
              href={professionalsNextHref}
              label={common("nextPage")}
            />
          ) : null}
        </section>

        <section aria-labelledby="discovery-companies">
          <h2
            className="text-2xl font-semibold tracking-[-0.04em] text-[#171d1f]"
            id="discovery-companies"
          >
            {common("companies")}
          </h2>
          {companies.items.length > 0 ? (
            <ul className="mt-5 grid list-none gap-4 p-0 min-[720px]:grid-cols-2 min-[1180px]:grid-cols-3">
              {companies.items.map((company) => (
                <li key={company.slug}>
                  <PublicCompanyCardView company={company} copy={copy} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-[#142d3230] bg-white p-6 text-sm text-[#567176]">
              {common("noCompanies")}
            </p>
          )}
          {!companies.isDone && companiesNextHref ? (
            <DiscoveryNextPage
              ariaLabel={common("paginationCompanies")}
              href={companiesNextHref}
              label={common("nextPage")}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}
