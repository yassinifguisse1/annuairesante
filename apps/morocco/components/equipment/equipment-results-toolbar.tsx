import { getTranslations } from "next-intl/server";

import { DirectoryViewToggle } from "@/components/directory/directory-view-toggle";
import { SelectField } from "@/components/ui/select";
import type {
  EquipmentDirectoryFilters,
  EquipmentDirectorySort,
} from "@/domain/equipment-directory";

export type EquipmentResultsToolbarProps = {
  action: `/${string}`;
  filters: EquipmentDirectoryFilters;
  sort: EquipmentDirectorySort;
  total: number;
  productName?: string;
  cityName?: string;
};

const BOOLEAN_FILTERS = [
  "verified",
  "sale",
  "rental",
  "delivery",
  "installation",
  "maintenance",
] as const;

export async function EquipmentResultsToolbar({
  action,
  filters,
  sort,
  total,
  productName,
  cityName,
}: EquipmentResultsToolbarProps) {
  const t = await getTranslations("equipmentDirectory.results");
  const countLabel =
    productName && cityName
      ? t("countProductCity", {
          count: total,
          product: productName,
          city: cityName,
        })
      : productName
        ? t("countProduct", { count: total, product: productName })
        : t("count", { count: total });

  return (
    <div className="flex flex-col gap-3 rounded-[1.1rem] border border-[#142d3214] bg-white p-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
      <p
        className="min-w-0 text-sm font-bold text-[#142d32]"
        aria-live="polite"
      >
        {countLabel}
      </p>
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2 min-[640px]:justify-end">
        <form
          action={action}
          className="flex min-w-0 flex-1 items-end gap-2 min-[640px]:flex-none"
          method="get"
        >
          {BOOLEAN_FILTERS.map((filter) =>
            filters[filter] ? (
              <input key={filter} name={filter} type="hidden" value="true" />
            ) : null,
          )}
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
