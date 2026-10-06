"use client";

import {
  ArrowUpRight,
  FileText,
  Layers,
  PenLine,
  SlidersHorizontal,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

import {
  EDITORIAL_CONTENTS,
  EDITORIAL_LOCALES,
  type EditorialLocale,
  type EditorialWorkflowStatus,
} from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  EditorialPanel,
  EditorialStatCard,
  LocaleReadiness,
  editorialPrimaryButton,
  editorialSecondaryButton,
  primaryVersion,
  roleTone,
} from "./editorial-ui";

const WORKFLOW_STATUSES: EditorialWorkflowStatus[] = [
  "draft",
  "in_review",
  "published",
  "archived",
];

export function EditorialOverview() {
  const t = useTranslations("studio");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";

  const statusCounts: Record<EditorialWorkflowStatus, number> = {
    draft: 0,
    in_review: 0,
    published: 0,
    archived: 0,
  };
  const localePublished: Record<EditorialLocale, number> = { fr: 0, ar: 0, en: 0 };
  const localeMissing: Record<EditorialLocale, number> = { fr: 0, ar: 0, en: 0 };
  const roleCounts = { pillar: 0, cluster: 0, standalone: 0 };

  for (const content of EDITORIAL_CONTENTS) {
    roleCounts[content.role] += 1;
    for (const code of EDITORIAL_LOCALES) {
      const version = content.locales[code];
      if (!version) {
        localeMissing[code] += 1;
        continue;
      }
      statusCounts[version.status] += 1;
      if (version.status === "published") localePublished[code] += 1;
    }
  }

  const reviewQueue = EDITORIAL_CONTENTS.flatMap((content) =>
    EDITORIAL_LOCALES.flatMap((code) => {
      const version = content.locales[code];
      if (!version || version.status !== "in_review") return [];
      return [{ content, code, submittedAt: version.submittedAt ?? content.updatedAt }];
    }),
  )
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, 5);

  const recent = [...EDITORIAL_CONTENTS]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 5);

  const statusIcons = {
    draft: FileText,
    in_review: PenLine,
    published: ArrowUpRight,
    archived: Layers,
  } as const;

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-5 ">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.overview") },
        ]}
      />
      <EditorialHeader
        title={t("overview.title")}
        description={t("overview.description")}
        actions={
          <>
            <Link className={editorialSecondaryButton} href={pathnames.studioReview}>
              <SlidersHorizontal aria-hidden="true" size={15} />
              {t("overview.reviewQueue")}
            </Link>
            <Link
              className={editorialPrimaryButton}
              href={pathnames.studioContentNew}
            >
              {t("overview.createContent")}
            </Link>
          </>
        }
      />

      <section aria-label={t("overview.statusHeading")}>
        <h2 className="sr-only">{t("overview.statusHeading")}</h2>
        <div className="grid grid-cols-2 gap-3 min-[860px]:grid-cols-4">
          {WORKFLOW_STATUSES.map((status) => (
            <EditorialStatCard
              caption={t("overview.localeVersions")}
              icon={statusIcons[status]}
              key={status}
              label={t(`status.${status}`)}
              value={String(statusCounts[status])}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-4 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <EditorialPanel description={t("overview.localeReadinessHint")} title={t("overview.localeReadiness")}>
          <ul className="grid gap-2">
            {EDITORIAL_LOCALES.map((code) => (
              <li
                className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-inset ring-[#142d3214]"
                key={code}
              >
                <span
                  className="text-[0.74rem] font-[780] tracking-[0.06em] text-[#2c4644] uppercase"
                  dir="ltr"
                  translate="no"
                >
                  {code}
                </span>
                <span className="flex items-center gap-2">
                  <EditorialChip dot tone="green">
                    {t("overview.publishedCount", { count: localePublished[code] })}
                  </EditorialChip>
                  <EditorialChip tone="slate">
                    {t("overview.missingCount", { count: localeMissing[code] })}
                  </EditorialChip>
                </span>
              </li>
            ))}
          </ul>
        </EditorialPanel>

        <EditorialPanel description={t("overview.structureHint")} title={t("overview.structure")}>
          <dl className="grid grid-cols-3 gap-2">
            {(["pillar", "cluster", "standalone"] as const).map((role) => (
              <div
                className="rounded-xl bg-white px-3 py-3 text-center ring-1 ring-inset ring-[#142d3214]"
                key={role}
              >
                <dt className="text-[0.7rem] font-[680] text-[#526b6f]">
                  {t(`rolePlural.${role}`)}
                </dt>
                <dd className="mt-1 text-[1.3rem] font-[680] tabular-nums text-[#1b3034]">
                  {roleCounts[role]}
                </dd>
              </div>
            ))}
          </dl>
        </EditorialPanel>
      </div>

      <div className="grid gap-4 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <EditorialPanel
          action={
            <Link
              className="text-[0.76rem] font-[720] text-[#09645f] no-underline hover:underline"
              href={pathnames.studioReview}
            >
              {t("overview.viewAll")}
            </Link>
          }
          title={t("overview.reviewQueueTitle")}
        >
          {reviewQueue.length === 0 ? (
            <p className="rounded-xl bg-white px-3 py-6 text-center text-[0.82rem] text-[#526b6f] ring-1 ring-inset ring-[#142d3214]">
              {t("overview.reviewEmpty")}
            </p>
          ) : (
            <ul className="grid gap-2">
              {reviewQueue.map(({ content, code }) => (
                <li key={`${content.id}-${code}`}>
                  <Link
                    className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 no-underline ring-1 ring-inset ring-[#142d3214] transition-colors hover:bg-[#f4f9f7] focus-visible:outline-2 focus-visible:outline-[#087f7875]"
                    href={pathnames.studioContentEditor(content.slug)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[0.82rem] font-[680] text-[#1b3034]">
                        {primaryVersion(content.locales)?.title ?? content.slug}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className="text-[0.66rem] font-[780] tracking-[0.06em] text-[#3f5957] uppercase"
                          dir="ltr"
                          translate="no"
                        >
                          {code}
                        </span>
                        <EditorialChip tone={roleTone(content.role)}>
                          {t(`role.${content.role}`)}
                        </EditorialChip>
                      </span>
                    </span>
                    <EditorialChip dot tone="amber">
                      {t("status.in_review")}
                    </EditorialChip>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </EditorialPanel>

        <EditorialPanel
          action={
            <Link
              className="text-[0.76rem] font-[720] text-[#09645f] no-underline hover:underline"
              href={pathnames.studioContent}
            >
              {t("overview.viewAll")}
            </Link>
          }
          title={t("overview.recentTitle")}
        >
          <ul className="grid gap-2">
            {recent.map((content) => {
              const version = primaryVersion(content.locales);
              return (
                <li key={content.id}>
                  <Link
                    className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 no-underline ring-1 ring-inset ring-[#142d3214] transition-colors hover:bg-[#f4f9f7] focus-visible:outline-2 focus-visible:outline-[#087f7875]"
                    href={pathnames.studioContentEditor(content.slug)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[0.82rem] font-[680] text-[#1b3034]">
                        {version?.title ?? content.slug}
                      </span>
                      <span className="mt-1 block">
                        <LocaleReadiness compact locales={content.locales} />
                      </span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[0.7rem] text-[#526b6f]">
                      {formatDate(content.updatedAt, locale, {
                        day: "numeric",
                        month: "short",
                        timeZone: "Africa/Casablanca",
                      })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </EditorialPanel>
      </div>

      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}
