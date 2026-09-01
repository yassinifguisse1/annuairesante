import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { parseLocalePrefix } from "@annuaire-sante/seo/locale-path";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { moroccoLocales } from "@/routing/locales";

export type BreadcrumbsProps = {
  items: readonly BreadcrumbItem[];
};

function toLocaleFreeHref(path: string): string {
  const { rest } = parseLocalePrefix(path, moroccoLocales);
  return rest;
}

export async function Breadcrumbs({ items }: BreadcrumbsProps) {
  const t = await getTranslations("common");

  return (
    <nav aria-label={t("breadcrumb")}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 text-[0.8rem] text-[#567176]">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li
              className="inline-flex min-w-0 items-center gap-2"
              key={`${item.path}-${item.name}`}
            >
              {isLast ? (
                <span className="font-[650] text-[#142d32]">{item.name}</span>
              ) : (
                <>
                  <Link
                    className="text-[#087f78] no-underline hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                    href={toLocaleFreeHref(item.path)}
                  >
                    {item.name}
                  </Link>
                  <span aria-hidden="true">/</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
