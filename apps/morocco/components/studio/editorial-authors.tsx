"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import { EDITORIAL_AUTHORS } from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  editorialCardSurface,
} from "./editorial-ui";

function LocaleDots({
  presence,
}: {
  presence: { fr: boolean; ar: boolean; en: boolean };
}) {
  const t = useTranslations("studio");
  return (
    <ul className="flex items-center gap-1.5">
      {(["fr", "ar", "en"] as const).map((code) => (
        <li className="inline-flex items-center gap-1" key={code}>
          <span
            aria-hidden="true"
            className={cn("size-2 rounded-full", presence[code] ? "bg-[#2f9e6f]" : "border-[1.5px] border-[#9aaba8]")}
          />
          <span className="text-[0.64rem] font-[760] tracking-[0.04em] text-[#3f5957] uppercase" dir="ltr" translate="no">{code}</span>
          <span className="sr-only">{presence[code] ? t("authors.profilePresent") : t("authors.profileMissing")}</span>
        </li>
      ))}
    </ul>
  );
}

export function EditorialAuthors() {
  const t = useTranslations("studio");
  const statusTone = { public: "green", private: "amber", archived: "slate" } as const;

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.authors") },
        ]}
      />
      <EditorialHeader title={t("authors.title")} description={t("authors.description")} />

      <div className={cn(editorialCardSurface, "hidden overflow-hidden md:block")}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-[0.78rem]">
            <caption className="sr-only">{t("authors.title")}</caption>
            <thead>
              <tr className="border-b border-[#142d3212] text-[0.6rem] font-[760] tracking-[0.07em] text-[#526b6f] uppercase">
                <th className="px-3 py-2.5 text-start" scope="col">{t("authors.columns.name")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("authors.columns.type")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("authors.columns.profiles")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("authors.columns.status")}</th>
                <th className="px-3 py-2.5 text-end" scope="col">{t("authors.columns.published")}</th>
              </tr>
            </thead>
            <tbody>
              {EDITORIAL_AUTHORS.map((author) => (
                <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f7faf9]" key={author.slug}>
                  <th className="px-3 py-2.5 text-start" scope="row">
                    <span className="block font-[700] text-[#1b3034]">{author.displayName}</span>
                    <span className="block truncate font-mono text-[0.62rem] font-normal text-[#526b6f]" dir="ltr" translate="no">{author.slug}</span>
                  </th>
                  <td className="px-3 py-2.5"><EditorialChip tone="slate">{t(`authors.type.${author.type}`)}</EditorialChip></td>
                  <td className="px-3 py-2.5"><LocaleDots presence={author.hasProfile} /></td>
                  <td className="px-3 py-2.5"><EditorialChip dot tone={statusTone[author.status]}>{t(`authors.status.${author.status}`)}</EditorialChip></td>
                  <td className="px-3 py-2.5 text-end tabular-nums font-[680] text-[#29464b]">{author.publishedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul className="grid gap-3 md:hidden">
        {EDITORIAL_AUTHORS.map((author) => (
          <li className={cn(editorialCardSurface, "p-3.5")} key={author.slug}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[0.86rem] font-[720] text-[#1b3034]">{author.displayName}</p>
                <p className="truncate font-mono text-[0.62rem] text-[#526b6f]" dir="ltr" translate="no">{author.slug}</p>
              </div>
              <EditorialChip dot tone={statusTone[author.status]}>{t(`authors.status.${author.status}`)}</EditorialChip>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <LocaleDots presence={author.hasProfile} />
              <span className="text-[0.72rem] text-[#526b6f]">{t("authors.publishedCount", { count: author.publishedCount })}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}
