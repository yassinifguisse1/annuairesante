"use client";

import { CornerDownRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import { EDITORIAL_CONTENTS } from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  EditorialIconButton,
  LocaleReadiness,
  editorialCardSurface,
  primaryVersion,
  visibilityTone,
} from "./editorial-ui";

export function EditorialPillars() {
  const t = useTranslations("studio");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";

  const pillars = EDITORIAL_CONTENTS.filter((content) => content.role === "pillar");

  function clustersOf(pillarSlug: string) {
    return EDITORIAL_CONTENTS.filter(
      (content) => content.role === "cluster" && content.primaryPillarSlug === pillarSlug,
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.pillars") },
        ]}
      />
      <EditorialHeader title={t("pillars.title")} description={t("pillars.description")} />

      <p className="text-[0.76rem] font-[640] text-[#526b6f]">
        {t("pillars.count", { count: pillars.length })}
      </p>

      <ul className="grid gap-3">
        {pillars.map((pillar) => {
          const version = primaryVersion(pillar.locales);
          const clusters = clustersOf(pillar.slug);
          return (
            <li className={cn(editorialCardSurface, "overflow-hidden")} key={pillar.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-[#087f7875]">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <EditorialChip tone="violet">{t("role.pillar")}</EditorialChip>
                      <span className="truncate text-[0.92rem] font-[720] text-[#1b3034]">
                        {version?.title ?? pillar.slug}
                      </span>
                    </span>
                    <span className="mt-1 block truncate font-mono text-[0.62rem] text-[#526b6f]" dir="ltr" translate="no">
                      {pillar.slug}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <LocaleReadiness compact locales={pillar.locales} />
                    <EditorialChip tone="teal">
                      {t("pillars.clusterCount", { count: clusters.length })}
                    </EditorialChip>
                    {version ? (
                      <EditorialChip dot tone={visibilityTone(version.visibility)}>
                        {t(`visibility.${version.visibility}`)}
                      </EditorialChip>
                    ) : null}
                    <span className="text-[0.7rem] text-[#526b6f]">
                      {formatDate(pillar.updatedAt, locale, { day: "numeric", month: "short", timeZone: "Africa/Casablanca" })}
                    </span>
                    <EditorialIconButton
                      href={pathnames.studioContentEditor(pillar.slug)}
                      label={t("inventory.actions.open")}
                    >
                      <CornerDownRight aria-hidden="true" className="rtl:rotate-180" />
                    </EditorialIconButton>
                  </span>
                </summary>
                <div className="border-t border-[#142d3212] bg-white px-4 py-3">
                  <p className="mb-2 text-[0.72rem] font-[720] tracking-[0.05em] text-[#526b6f] uppercase">
                    {t("pillars.clusterTree")}
                  </p>
                  {clusters.length === 0 ? (
                    <p className="text-[0.8rem] text-[#526b6f]">{t("pillars.noClusters")}</p>
                  ) : (
                    <ul className="grid gap-1.5">
                      {clusters.map((cluster) => {
                        const clusterVersion = primaryVersion(cluster.locales);
                        return (
                          <li className="flex items-center gap-2" key={cluster.id}>
                            <CornerDownRight aria-hidden="true" className="text-[#9aaba8] rtl:rotate-180" size={14} />
                            <Link
                              className="truncate text-[0.82rem] font-[620] text-[#29464b] no-underline hover:text-[#09645f]"
                              href={pathnames.studioContentEditor(cluster.slug)}
                            >
                              {clusterVersion?.title ?? cluster.slug}
                            </Link>
                            <LocaleReadiness compact locales={cluster.locales} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}
