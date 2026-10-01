import { RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import { SelectField } from "@/components/ui/select";
import type {
  ProfessionalDirectoryFilters,
  ProfessionalDirectorySort,
} from "@/domain/professional-directory";

export type ProfessionalFiltersFormProps = {
  action: `/${string}`;
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  idPrefix: string;
  citySlug?: string;
};

const CHECKBOXES = [
  ["verified", "verified"],
  ["homeVisit", "homeVisit"],
  ["cabinet", "cabinet"],
  ["available", "available"],
] as const;

export async function ProfessionalFiltersForm({
  action,
  filters,
  sort,
  idPrefix,
  citySlug,
}: ProfessionalFiltersFormProps) {
  const t = await getTranslations("professionalDirectory.filters");

  return (
    <form action={action} className="grid gap-5" method="get">
      {sort !== "relevance" ? (
        <input name="sort" type="hidden" value={sort} />
      ) : null}
      {citySlug ? <input name="city" type="hidden" value={citySlug} /> : null}

      <fieldset className="grid gap-1.5">
        <legend className="mb-2 text-xs font-bold tracking-[0.08em] text-[#567176] uppercase">
          {t("title")}
        </legend>
        {CHECKBOXES.map(([name, key]) => (
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
            htmlFor={`${idPrefix}-${name}`}
            key={name}
          >
            <input
              className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              defaultChecked={filters[name]}
              id={`${idPrefix}-${name}`}
              name={name}
              type="checkbox"
              value="true"
            />
            {t(key)}
          </label>
        ))}
      </fieldset>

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

      <div>
        <label
          className="mb-2 block text-xs font-bold tracking-[0.08em] text-[#567176] uppercase"
          htmlFor={`${idPrefix}-zone`}
        >
          {t("zone")}
        </label>
        <input
          className="min-h-11 w-full rounded-xl border border-[#142d3224] bg-white px-3 text-sm text-[#142d32] placeholder:text-[#6b8185] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          defaultValue={filters.zone ?? ""}
          autoComplete="off"
          id={`${idPrefix}-zone`}
          name="zone"
          placeholder={t("zonePlaceholder")}
          type="search"
        />
      </div>

      <div className="grid gap-2">
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-4 text-sm font-bold text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          type="submit"
        >
          {t("apply")}
        </button>
        <AppPageLink
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold text-[#567176] underline-offset-4 hover:text-[#09645f] hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={action}
        >
          <RotateCcw aria-hidden="true" size={16} />
          {t("reset")}
        </AppPageLink>
      </div>
    </form>
  );
}

export async function ProfessionalFiltersSidebar(
  props: Omit<ProfessionalFiltersFormProps, "idPrefix">,
) {
  const t = await getTranslations("professionalDirectory.filters");

  return (
    <aside
      className="sticky top-24 hidden rounded-[1.25rem] border border-[#142d3214] bg-white p-5 shadow-[0_12px_34px_rgba(35,65,67,0.07)] min-[1024px]:block"
      aria-label={t("title")}
    >
      <ProfessionalFiltersForm {...props} idPrefix="desktop-filter" />
    </aside>
  );
}
