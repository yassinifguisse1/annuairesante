import { getTranslations } from "next-intl/server";

import { DirectoryViewToggle } from "@/components/directory/directory-view-toggle";
import { SelectField } from "@/components/ui/select";
import type {
  ProfessionalDirectoryFilters,
  ProfessionalDirectorySort,
} from "@/domain/professional-directory";

export type ResultsToolbarProps = {
  action: `/${string}`;
  filters: ProfessionalDirectoryFilters;
  sort: ProfessionalDirectorySort;
  total: number;
  citySlug?: string;
};

export async function ResultsToolbar({
  action,
  filters,
  sort,
  total,
  citySlug,
}: ResultsToolbarProps) {
  const t = await getTranslations("professionalDirectory.results");

  return (
    <div className="flex flex-col gap-3 rounded-[1.1rem] border border-[#142d3214] bg-white p-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
      <p
        className="min-w-0 text-sm font-bold text-[#142d32]"
        aria-live="polite"
      >
        {t("count", { count: total })}
      </p>
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2 min-[640px]:justify-end">
        <form
          action={action}
          className="flex min-w-0 flex-1 items-end gap-2 min-[640px]:flex-none"
          method="get"
        >
          {filters.verified ? (
            <input name="verified" type="hidden" value="true" />
          ) : null}
          {filters.homeVisit ? (
            <input name="homeVisit" type="hidden" value="true" />
          ) : null}
          {filters.cabinet ? (
            <input name="cabinet" type="hidden" value="true" />
          ) : null}
          {filters.available ? (
            <input name="available" type="hidden" value="true" />
          ) : null}
          {filters.language ? (
            <input name="language" type="hidden" value={filters.language} />
          ) : null}
          {filters.zone ? (
            <input name="zone" type="hidden" value={filters.zone} />
          ) : null}
          {citySlug ? <input name="city" type="hidden" value={citySlug} /> : null}
          <label className="grid min-w-0 flex-1 gap-1 text-[0.67rem] font-bold tracking-[0.05em] text-[#567176] uppercase min-[640px]:flex-none">
            {t("sortLabel")}
            <SelectField
              className="min-h-10 min-w-0 rounded-xl border border-[#142d3224] bg-white px-3 text-sm font-semibold tracking-normal text-[#142d32] normal-case focus-visible:outline-3 focus-visible:outline-[#087f7875]"
              defaultValue={sort}
              name="sort"
              options={[
                { value: "relevance", label: t("sorts.relevance") },
                { value: "verified", label: t("sorts.verified") },
                { value: "availability", label: t("sorts.availability") },
              ]}
            />
          </label>
          <button
            className="min-h-10 rounded-xl border border-[#142d3224] bg-[#eefaf7] px-3 text-xs font-bold text-[#09645f] transition-colors hover:border-[#087f7859] hover:bg-[#dff3ef] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            type="submit"
          >
            {t("sortApply")}
          </button>
        </form>
        <DirectoryViewToggle />
      </div>
    </div>
  );
}
