import { getTranslations } from "next-intl/server";

import { AppPageLink } from "@/components/routing/app-page-link";
import type {
  HomeCareDirectoryFilters,
  HomeCareDirectorySort,
  HomeCareProviderType,
} from "@/domain/home-care-directory";
import { serializeHomeCareDirectoryParams } from "@/routing/filters";
import { withSearchParams } from "@/routing/routes";
import { cn } from "@/lib/utils";

export type ProviderTypeToggleProps = {
  path: `/${string}`;
  filters: HomeCareDirectoryFilters;
  sort: HomeCareDirectorySort;
};

const OPTIONS = ["all", "professional", "company"] as const satisfies readonly HomeCareProviderType[];

export async function ProviderTypeToggle({
  path,
  filters,
  sort,
}: ProviderTypeToggleProps) {
  const t = await getTranslations("homeCareDirectory.providerType");

  return (
    <div
      aria-label={t("label")}
      className="inline-flex min-w-0 flex-wrap rounded-xl border border-[#142d3214] bg-[#f4f8f7] p-0.5"
      role="group"
    >
      {OPTIONS.map((type) => {
        const pressed = filters.providerType === type;
        const href = withSearchParams(
          path,
          serializeHomeCareDirectoryParams({
            filters: { ...filters, providerType: type },
            sort,
          }),
        );

        return (
          <AppPageLink
            aria-current={pressed ? "true" : undefined}
            className={cn(
              "inline-flex min-h-10 min-w-10 touch-manipulation items-center justify-center rounded-[0.7rem] px-3 text-xs font-bold no-underline transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]",
              pressed
                ? "bg-white text-[#09645f] shadow-[0_1px_0_rgba(20,45,50,0.06)]"
                : "text-[#567176] hover:text-[#142d32]",
            )}
            href={href}
            key={type}
          >
            {t(type)}
          </AppPageLink>
        );
      })}
    </div>
  );
}
