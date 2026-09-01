import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { parseLocalePrefix } from "@annuaire-sante/seo/locale-path";

import { moroccoLocales } from "@/routing/locales";

export type RouteShellProps = {
  title: string;
  description: string;
  breadcrumbs: readonly BreadcrumbItem[];
};

function toLocaleFreeHref(path: string): string {
  const { rest } = parseLocalePrefix(path, moroccoLocales);
  return rest;
}

export async function RouteShell({
  title,
  description,
  breadcrumbs,
}: RouteShellProps) {
  const t = await getTranslations("common");

  return (
    <main
      className="mx-auto max-w-[1800px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id="contenu-principal"
    >
      <nav aria-label={t("breadcrumb")}>
        <ol className="m-0 flex list-none flex-wrap gap-x-2 gap-y-1 p-0 text-[0.8rem] text-[#567176]">
          {breadcrumbs.map((item, index) => {
            const isLast = index === breadcrumbs.length - 1;

            return (
              <li
                className="inline-flex min-w-0 items-center gap-2"
                key={item.path}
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
      <h1 className="mt-5 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,2.6vw,2.35rem)] leading-[1.14] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
        {title}
      </h1>
      <p className="mt-3 max-w-[42rem] text-[1rem] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
        {description}
      </p>
    </main>
  );
}
