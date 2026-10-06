import { RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import type {
  EquipmentDirectoryFilters,
  EquipmentDirectorySort,
} from "@/domain/equipment-directory";

export type EquipmentFiltersFormProps = {
  action: `/${string}`;
  filters: EquipmentDirectoryFilters;
  sort: EquipmentDirectorySort;
  idPrefix: string;
};

const CAPABILITY_FILTERS = [
  "sale",
  "rental",
  "delivery",
  "installation",
  "maintenance",
] as const;

export async function EquipmentFiltersForm({
  action,
  filters,
  sort,
  idPrefix,
}: EquipmentFiltersFormProps) {
  const t = await getTranslations("equipmentDirectory.filters");

  return (
    <form action={action} className="grid gap-5" method="get">
      {sort !== "relevance" ? (
        <input name="sort" type="hidden" value={sort} />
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

      <fieldset className="grid gap-1.5">
        <legend className="mb-2 text-xs font-bold tracking-[0.08em] text-[#567176] uppercase">
          {t("capabilities")}
        </legend>
        {CAPABILITY_FILTERS.map((capability) => (
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
            htmlFor={`${idPrefix}-${capability}`}
            key={capability}
          >
            <input
              className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              defaultChecked={filters[capability]}
              id={`${idPrefix}-${capability}`}
              name={capability}
              type="checkbox"
              value="true"
            />
            {t(capability)}
          </label>
        ))}
      </fieldset>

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

export async function EquipmentFiltersSidebar(
  props: Omit<EquipmentFiltersFormProps, "idPrefix">,
) {
  const t = await getTranslations("equipmentDirectory.filters");

  return (
    <aside
      className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-[1.25rem] border border-[#142d3214] bg-white p-5 shadow-[0_12px_34px_rgba(35,65,67,0.07)] min-[1024px]:block"
      aria-label={t("title")}
    >
      <EquipmentFiltersForm {...props} idPrefix="equipment-desktop-filter" />
    </aside>
  );
}
