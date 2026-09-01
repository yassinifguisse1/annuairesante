import { CitySectionHeader } from "@/components/cities/city-section-header";
import { CompanyGridCard } from "@/components/companies/company-grid-card";
import type { CompanyDirectoryCardCopy } from "@/components/companies/company-directory-card";
import type { CompanyDirectoryItem } from "@/domain/company-directory";

const PREVIEW_GRID_CLASS =
  "m-0 grid list-none grid-cols-1 items-stretch gap-3.5 p-0 min-[720px]:grid-cols-2 min-[720px]:gap-4 min-[1280px]:grid-cols-3";

export type CityCompaniesSectionProps = {
  title: string;
  ctaLabel: string;
  ctaHref: `/${string}`;
  empty: string;
  companies: readonly CompanyDirectoryItem[];
  copyFor: (company: CompanyDirectoryItem) => CompanyDirectoryCardCopy;
};

export function CityCompaniesSection({
  title,
  ctaLabel,
  ctaHref,
  empty,
  companies,
  copyFor,
}: CityCompaniesSectionProps) {
  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)]">
      <div className="mx-auto max-w-[1500px]">
        <CitySectionHeader
          ctaHref={ctaHref}
          ctaLabel={ctaLabel}
          title={title}
        />
        {companies.length === 0 ? (
          <p className="max-w-[48rem] text-[0.95rem] leading-7 text-[#29464b] [text-wrap:pretty]">
            {empty}
          </p>
        ) : (
          <ul className={PREVIEW_GRID_CLASS} role="list">
            {companies.map((company) => (
              <li className="min-w-0" key={company.id}>
                <CompanyGridCard company={company} copy={copyFor(company)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
