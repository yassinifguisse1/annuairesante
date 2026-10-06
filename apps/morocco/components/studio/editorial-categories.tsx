"use client";

import { useLocale, useTranslations } from "next-intl";

import { isSupportedLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import { EDITORIAL_CATEGORIES } from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  editorialCardSurface,
} from "./editorial-ui";

export function EditorialCategories() {
  const t = useTranslations("studio");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const statusTone = { active: "green", archived: "slate" } as const;

  return (
    <div className="mx-auto grid w-full max-w-[80rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.categories") },
        ]}
      />
      <EditorialHeader title={t("categories.title")} description={t("categories.description")} />

      <p className="rounded-xl bg-[#f4f6f5] px-3.5 py-2.5 text-[0.76rem] text-[#57706f] ring-1 ring-inset ring-[#142d3212]">
        {t("categories.notPillars")}
      </p>

      <div className={cn(editorialCardSurface, "hidden overflow-hidden md:block")}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-[0.78rem]">
            <caption className="sr-only">{t("categories.title")}</caption>
            <thead>
              <tr className="border-b border-[#142d3212] text-[0.6rem] font-[760] tracking-[0.07em] text-[#526b6f] uppercase">
                <th className="px-3 py-2.5 text-start" scope="col">{t("categories.columns.category")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">FR</th>
                <th className="px-3 py-2.5 text-start" scope="col">AR</th>
                <th className="px-3 py-2.5 text-start" scope="col">EN</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("categories.columns.usage")}</th>
                <th className="px-3 py-2.5 text-end" scope="col">{t("categories.columns.status")}</th>
              </tr>
            </thead>
            <tbody>
              {EDITORIAL_CATEGORIES.map((category) => (
                <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f7faf9]" key={category.slug}>
                  <th className="px-3 py-2.5 text-start" scope="row">
                    <span className="block font-[700] text-[#1b3034]">{category.name[locale] ?? t("categories.missing")}</span>
                    <span className="block truncate font-mono text-[0.62rem] font-normal text-[#526b6f]" dir="ltr" translate="no">{category.slug}</span>
                  </th>
                  {(["fr", "ar", "en"] as const).map((code) => (
                    <td className="px-3 py-2.5" key={code}>
                      {category.name[code] ? (
                        <span className="text-[#29464b]">{category.name[code]}</span>
                      ) : (
                        <span className="text-[#526b6f]">{t("categories.missing")}</span>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 tabular-nums text-[#526b6f]">{t("categories.usageValue", { count: category.usageCount })}</td>
                  <td className="px-3 py-2.5 text-end"><EditorialChip dot tone={statusTone[category.status]}>{t(`categories.status.${category.status}`)}</EditorialChip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul className="grid gap-3 md:hidden">
        {EDITORIAL_CATEGORIES.map((category) => (
          <li className={cn(editorialCardSurface, "p-3.5")} key={category.slug}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[0.86rem] font-[720] text-[#1b3034]">{category.name[locale] ?? t("categories.missing")}</p>
                <p className="truncate font-mono text-[0.62rem] text-[#526b6f]" dir="ltr" translate="no">{category.slug}</p>
              </div>
              <EditorialChip dot tone={statusTone[category.status]}>{t(`categories.status.${category.status}`)}</EditorialChip>
            </div>
            <p className="mt-2 text-[0.72rem] text-[#526b6f]">{t("categories.usageValue", { count: category.usageCount })}</p>
          </li>
        ))}
      </ul>
      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}
