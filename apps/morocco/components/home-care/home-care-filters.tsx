import { RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import { SelectField } from "@/components/ui/select";
import type {
  HomeCareDirectoryFilters,
  HomeCareDirectorySort,
} from "@/domain/home-care-directory";

export type HomeCareFiltersFormProps = {
  action: `/${string}`;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  idPrefix: string;
};

export async function HomeCareFiltersForm({
  action,
  filters,
  sort,
  idPrefix,
}: HomeCareFiltersFormProps) {
  const t = await getTranslations("homeCareDirectory.filters");
  const showProfessionalFilters = filters.providerType !== "company";
  const showCompanyFilters = filters.providerType !== "professional";

  return (
    <form action={action} className="grid gap-5" method="get">
      {sort !== "relevance" ? (
        <input name="sort" type="hidden" value={sort} />
      ) : null}
      {filters.providerType !== "all" ? (
        <input name="type" type="hidden" value={filters.providerType} />
      ) : null}

      <fieldset className="grid gap-1.5">
        <legend className="mb-2 text-xs font-bold tracking-[0.08em] text-[#567176] uppercase">
          {t("trust")}
        </legend>
        <label
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
          htmlFor={`${idPrefix}-verified`}
        >
          <input
            className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            defaultChecked={filters.verified}
            id={`${idPrefix}-verified`}
            name="verified"
            type="checkbox"
            value="true"
          />
          {t("verified")}
        </label>
      </fieldset>

      {showProfessionalFilters ? (
        <fieldset className="grid gap-1.5">
          <legend className="mb-2 text-xs font-bold tracking-[0.08em] text-[#567176] uppercase">
            {t("professionals")}
          </legend>
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
            htmlFor={`${idPrefix}-homeVisit`}
          >
            <input
              className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              defaultChecked={filters.homeVisit}
              id={`${idPrefix}-homeVisit`}
              name="homeVisit"
              type="checkbox"
              value="true"
            />
            {t("homeVisit")}
          </label>
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
            htmlFor={`${idPrefix}-available`}
          >
            <input
              className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              defaultChecked={filters.available}
              id={`${idPrefix}-available`}
              name="available"
              type="checkbox"
              value="true"
            />
            {t("available")}
          </label>
        </fieldset>
      ) : null}

      {showCompanyFilters ? (
        <fieldset className="grid gap-1.5">
          <legend className="mb-2 text-xs font-bold tracking-[0.08em] text-[#567176] uppercase">
            {t("companies")}
          </legend>
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
            htmlFor={`${idPrefix}-homeIntervention`}
          >
            <input
              className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              defaultChecked={filters.homeIntervention}
              id={`${idPrefix}-homeIntervention`}
              name="homeIntervention"
              type="checkbox"
              value="true"
            />
            {t("homeIntervention")}
          </label>
        </fieldset>
      ) : null}

      {showProfessionalFilters ? (
        <div>
          <label
            className="mb-2 block text-xs font-bold tracking-[0.08em] text-[#567176] uppercase"
            htmlFor={`${idPrefix}-language`}
          >
            {t("language")}
          </label>
          <SelectField
            className="min-h-11 w-full rounded-xl border border-[#142d3224] bg-white px-3 text-sm font-semibold text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            defaultValue={filters.language ?? ""}
            id={`${idPrefix}-language`}
            name="language"
            options={[
              { value: "", label: t("allLanguages") },
              { value: "fr", label: t("languages.fr") },
              { value: "ar", label: t("languages.ar") },
              { value: "en", label: t("languages.en") },
            ]}
          />
        </div>
      ) : null}

      <div>
        <label
          className="mb-2 block text-xs font-bold tracking-[0.08em] text-[#567176] uppercase"
          htmlFor={`${idPrefix}-zone`}
        >
          {t("zone")}
        </label>
        <input
          autoComplete="off"
          className="min-h-11 w-full rounded-xl border border-[#142d3224] bg-white px-3 text-sm text-[#142d32] placeholder:text-[#6b8185] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          defaultValue={filters.zone ?? ""}
          id={`${idPrefix}-zone`}
          name="zone"
          placeholder={t("zonePlaceholder")}
          type="search"
        />
      </div>

      <div className="grid gap-2">
        <button
          className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-full bg-[#087f78] px-4 text-sm font-bold text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          type="submit"
        >
          {t("apply")}
        </button>
        <AppPageLink
          className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-full px-4 text-sm font-bold text-[#567176] underline-offset-4 hover:text-[#09645f] hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={action}
        >
          <RotateCcw aria-hidden="true" size={16} />
          {t("reset")}
        </AppPageLink>
      </div>
    </form>
  );
}

export async function HomeCareFiltersSidebar(
  props: Omit<HomeCareFiltersFormProps, "idPrefix">,
) {
  const t = await getTranslations("homeCareDirectory.filters");

  return (
    <aside
      aria-label={t("title")}
      className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-[1.25rem] border border-[#142d3214] bg-white p-5 shadow-[0_12px_34px_rgba(35,65,67,0.07)] min-[1024px]:block"
    >
      <HomeCareFiltersForm {...props} idPrefix="home-care-desktop-filter" />
    </aside>
  );
}
