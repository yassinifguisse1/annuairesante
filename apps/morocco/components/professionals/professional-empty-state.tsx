import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type ProfessionalEmptyStateProps = {
  resetHref: `/${string}`;
  changeCityHref?: `/${string}`;
  hasFilters: boolean;
};

export async function ProfessionalEmptyState({
  resetHref,
  changeCityHref,
  hasFilters,
}: ProfessionalEmptyStateProps) {
  const t = await getTranslations("professionalDirectory.results");

  return (
    <div className="grid min-h-[24rem] place-items-center rounded-[1.3rem] border border-dashed border-[#087f7859] bg-[#f7fbfa] px-5 py-10 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#dff3ef] text-[#087f78]">
          <SearchX aria-hidden="true" size={27} strokeWidth={1.7} />
        </span>
        <h2 className="mt-5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.035em] text-[#171d1f]">
          {t("emptyTitle")}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#567176]">
          {t("emptyDescription")}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {hasFilters ? (
            <AppPageLink
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-4 text-sm font-bold text-white no-underline transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
              href={resetHref}
            >
              {t("removeFilters")}
            </AppPageLink>
          ) : null}
          {changeCityHref ? (
            <AppPageLink
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
              href={changeCityHref}
            >
              {t("changeCity")}
            </AppPageLink>
          ) : null}
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            href={pathnames.professionalsHub}
          >
            {t("exploreSpecialties")}
          </Link>
        </div>
      </div>
    </div>
  );
}
