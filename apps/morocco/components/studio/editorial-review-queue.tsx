"use client";

import { useLocale, useTranslations } from "next-intl";

import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import {
  EDITORIAL_AUTHORS,
  EDITORIAL_CONTENTS,
  EDITORIAL_LOCALES,
  type EditorialLocaleVersion,
} from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  editorialCardSurface,
  editorialSecondaryButton,
  roleTone,
} from "./editorial-ui";

function readiness(version: EditorialLocaleVersion) {
  const checks = [
    version.title.trim().length > 0,
    version.seoDescription.trim().length > 0 || version.excerpt.trim().length > 0,
    version.body.length > 0,
    version.sources.length > 0,
  ];
  return { done: checks.filter(Boolean).length, total: checks.length };
}

export function EditorialReviewQueue() {
  const t = useTranslations("studio");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";

  const rows = EDITORIAL_CONTENTS.flatMap((content) =>
    EDITORIAL_LOCALES.flatMap((code) => {
      const version = content.locales[code];
      if (!version || version.status !== "in_review") return [];
      return [{ content, code, version, submittedAt: version.submittedAt ?? content.updatedAt }];
    }),
  ).sort((a, b) => b.submittedAt - a.submittedAt);

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.review") },
        ]}
      />
      <EditorialHeader title={t("review.title")} description={t("review.description")} />

      <p className="text-[0.76rem] font-[640] text-[#526b6f]">
        {t("review.count", { count: rows.length })}
      </p>

      {rows.length === 0 ? (
        <p className={cn(editorialCardSurface, "px-4 py-10 text-center text-[0.85rem] text-[#526b6f]")}>
          {t("review.empty")}
        </p>
      ) : (
        <>
          <div className={cn(editorialCardSurface, "hidden overflow-hidden md:block")}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start text-[0.76rem]">
                <caption className="sr-only">{t("review.title")}</caption>
                <thead>
                  <tr className="border-b border-[#142d3212] text-[0.6rem] font-[760] tracking-[0.07em] text-[#526b6f] uppercase">
                    <th className="px-3 py-2.5 text-start" scope="col">{t("review.columns.content")}</th>
                    <th className="px-3 py-2.5 text-start" scope="col">{t("review.columns.locale")}</th>
                    <th className="px-3 py-2.5 text-start" scope="col">{t("review.columns.role")}</th>
                    <th className="px-3 py-2.5 text-start" scope="col">{t("review.columns.author")}</th>
                    <th className="px-3 py-2.5 text-start" scope="col">{t("review.columns.submitted")}</th>
                    <th className="px-3 py-2.5 text-start" scope="col">{t("review.columns.readiness")}</th>
                    <th className="px-3 py-2.5 text-end" scope="col">{t("review.columns.action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ content, code, version, submittedAt }) => {
                    const r = readiness(version);
                    const authorName =
                      EDITORIAL_AUTHORS.find((a) => a.slug === content.authorSlug)?.displayName ??
                      content.authorSlug;
                    return (
                      <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f7faf9]" key={`${content.id}-${code}`}>
                        <th className="max-w-72 px-3 py-2.5 text-start" scope="row">
                          <span className="block truncate font-[700] text-[#1b3034]">{version.title}</span>
                          <span className="block truncate font-mono text-[0.62rem] font-normal text-[#526b6f]" dir="ltr" translate="no">{content.slug}</span>
                        </th>
                        <td className="px-3 py-2.5">
                          <span className="text-[0.72rem] font-[780] tracking-[0.05em] text-[#2c4644] uppercase" dir="ltr" translate="no">{code}</span>
                        </td>
                        <td className="px-3 py-2.5"><EditorialChip tone={roleTone(content.role)}>{t(`role.${content.role}`)}</EditorialChip></td>
                        <td className="max-w-40 px-3 py-2.5 text-[#526b6f]"><span className="block truncate">{authorName}</span></td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[#526b6f]">
                          {formatDate(submittedAt, locale, { day: "numeric", month: "short", timeZone: "Africa/Casablanca" })}
                        </td>
                        <td className="px-3 py-2.5">
                          <EditorialChip tone={r.done === r.total ? "green" : "amber"}>
                            {t("review.readinessValue", { done: r.done, total: r.total })}
                          </EditorialChip>
                        </td>
                        <td className="px-3 py-2.5 text-end">
                          <Link className={cn(editorialSecondaryButton, "min-h-8 px-3")} href={`${pathnames.studioContentEditor(content.slug)}?contentLocale=${code}`}>
                            {t("review.reviewAction")}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="grid gap-3 md:hidden">
            {rows.map(({ content, code, version, submittedAt }) => {
              const r = readiness(version);
              return (
                <li className={cn(editorialCardSurface, "p-3.5")} key={`${content.id}-${code}`}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-[0.86rem] font-[720] text-[#1b3034]">{version.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-[0.66rem] font-[780] tracking-[0.05em] text-[#3f5957] uppercase" dir="ltr" translate="no">{code}</span>
                        <EditorialChip tone={roleTone(content.role)}>{t(`role.${content.role}`)}</EditorialChip>
                      </span>
                    </span>
                    <EditorialChip tone={r.done === r.total ? "green" : "amber"}>
                      {t("review.readinessValue", { done: r.done, total: r.total })}
                    </EditorialChip>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[0.7rem] text-[#526b6f]">
                      {formatDate(submittedAt, locale, { day: "numeric", month: "short", timeZone: "Africa/Casablanca" })}
                    </span>
                    <Link className={cn(editorialSecondaryButton, "min-h-8 px-3")} href={`${pathnames.studioContentEditor(content.slug)}?contentLocale=${code}`}>
                      {t("review.reviewAction")}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}
