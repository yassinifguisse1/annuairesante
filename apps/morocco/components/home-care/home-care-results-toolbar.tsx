import { getTranslations } from "next-intl/server";

import { DirectoryViewToggle } from "@/components/directory/directory-view-toggle";
import { ProviderTypeToggle } from "@/components/home-care/provider-type-toggle";
import { SelectField } from "@/components/ui/select";
import type {
  HomeCareDirectoryFilters,
  HomeCareDirectoryResult,
  HomeCareDirectorySort,
} from "@/domain/home-care-directory";

export type HomeCareResultsToolbarProps = {
  action: `/${string}`;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
  result: HomeCareDirectoryResult;
  serviceName?: string;
  cityName?: string;
};

export async function HomeCareResultsToolbar({
  action,
  filters,
  sort,
  result,
  serviceName,
  cityName,
}: HomeCareResultsToolbarProps) {
  const t = await getTranslations("homeCareDirectory.results");
  const countLabel =
    filters.providerType === "professional"
      ? cityName
        ? t("countProfessionalsCity", {
            count: result.total,
            city: cityName,
          })
        : t("countProfessionals", { count: result.total })
      : filters.providerType === "company"
        ? cityName
          ? t("countCompaniesCity", { count: result.total, city: cityName })
          : t("countCompanies", { count: result.total })
        : serviceName && cityName
          ? t("countServiceCity", {
              count: result.total,
              service: serviceName,
              city: cityName,
            })
          : cityName
            ? t("countCity", { count: result.total, city: cityName })
            : t("count", { count: result.total });

  return (
    <div className="grid gap-3 rounded-[1.1rem] border border-[#142d3214] bg-white p-3">
      <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between">
        <p
          aria-live="polite"
          className="min-w-0 text-sm font-bold text-[#142d32]"
        >
          {countLabel}
        </p>
        <ProviderTypeToggle filters={filters} path={action} sort={sort} />
      </div>
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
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
          {filters.available ? (
            <input name="available" type="hidden" value="true" />
          ) : null}
          {filters.homeIntervention ? (
            <input name="homeIntervention" type="hidden" value="true" />
          ) : null}
          {filters.providerType !== "all" ? (
            <input name="type" type="hidden" value={filters.providerType} />
          ) : null}
          {filters.language ? (
            <input name="language" type="hidden" value={filters.language} />
          ) : null}
          {filters.zone ? (
            <input name="zone" type="hidden" value={filters.zone} />
          ) : null}
          <label className="grid min-w-0 flex-1 gap-1 text-[0.67rem] font-bold tracking-[0.05em] text-[#567176] uppercase min-[640px]:flex-none">
            {t("sortLabel")}
            <SelectField
              className="min-h-11 min-w-0 rounded-xl border border-[#142d3224] bg-white px-3 text-sm font-semibold tracking-normal text-[#142d32] normal-case focus-visible:outline-3 focus-visible:outline-[#087f7875]"
              defaultValue={sort}
              name="sort"
              options={[
                { value: "relevance", label: t("sorts.relevance") },
                { value: "newest", label: t("sorts.newest") },
                { value: "name", label: t("sorts.name") },
              ]}
            />
          </label>
          <button
            className="min-h-11 touch-manipulation rounded-xl border border-[#142d3224] bg-[#eefaf7] px-3 text-xs font-bold text-[#09645f] transition-colors hover:border-[#087f7859] hover:bg-[#dff3ef] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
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
