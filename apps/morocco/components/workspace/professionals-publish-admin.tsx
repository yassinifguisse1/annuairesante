"use client";

import type { FunctionReturnType } from "convex/server";
import { useMutation, usePaginatedQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { catalogLabel } from "@/components/workspace/catalog-label";
import {
  cardClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

type ReviewItem = FunctionReturnType<
  typeof api.professionals.queries.listProfessionalsPendingReviewAdmin
>["page"][number];

function resolveLocale(value: string): AppLocale {
  return isSupportedLocale(value) ? value : "fr";
}

function headlineForLocale(item: ReviewItem, locale: AppLocale) {
  if (locale === "ar") return item.headlineAr ?? item.headlineFr ?? item.headlineEn;
  if (locale === "en") return item.headlineEn ?? item.headlineFr ?? item.headlineAr;
  return item.headlineFr ?? item.headlineEn ?? item.headlineAr;
}

function joinCatalogLabels(
  rows: ReadonlyArray<{
    nameFr: string;
    nameAr: string;
    nameEn?: string;
  }>,
  locale: AppLocale,
) {
  if (rows.length === 0) return null;
  return rows.map((row) => catalogLabel(row, locale)).join(", ");
}

export function ProfessionalsPublishAdmin({
  reviewerName,
}: {
  reviewerName: string;
}) {
  const t = useTranslations("professionals.admin");
  const localeValue = useLocale();
  const locale = resolveLocale(localeValue);
  const publish = useMutation(api.professionals.mutations.publishProfessional);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const page = usePaginatedQuery(
    api.professionals.queries.listProfessionalsPendingReviewAdmin,
    {},
    { initialNumItems: 10 },
  );

  return (
    <div className="mx-auto grid w-full max-w-[72rem] gap-7">
      <header>
        <Link
          className="text-sm font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={pathnames.workspace.admin}
        >
          {t("backToAdmin")}
        </Link>
        <p className="mt-6 text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,3rem)] leading-[1.04] font-medium tracking-[-0.05em] text-[#171d1f] [text-wrap:balance]">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-[48rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">
          {t("lead", { name: reviewerName })}
        </p>
      </header>

      {notice ? (
        <p
          className="rounded-xl border border-[#087f7830] bg-[#eefaf7] px-4 py-3 text-sm font-semibold text-[#09645f]"
          role="status"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          className="rounded-xl border border-[#9b2c2c33] bg-[#fff5f5] px-4 py-3 text-sm font-semibold text-[#9b2c2c]"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <section aria-labelledby="professional-publish-queue" className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.025em] text-[#171d1f]"
              id="professional-publish-queue"
            >
              {t("queueTitle")}
            </h2>
            <p className="mt-1 text-sm text-[#567176]">{t("queueHelp")}</p>
          </div>
          <p className="text-xs font-bold tracking-[0.06em] text-[#567176] uppercase">
            {t("status.pending_review")}
          </p>
        </div>

        {page.status === "LoadingFirstPage" ? (
          <p className="text-sm text-[#567176]">{t("loading")}</p>
        ) : page.results.length === 0 ? (
          <p className={`${cardClassName} text-sm text-[#567176]`}>{t("empty")}</p>
        ) : (
          <ul className="grid gap-4">
            {page.results.map((item) => {
              const professions = joinCatalogLabels(item.professions, locale);
              const specialties = joinCatalogLabels(item.specialties, locale);
              const services = joinCatalogLabels(item.services, locale);
              const locationCities = joinCatalogLabels(
                item.locations.map((row) => row.city),
                locale,
              );
              const serviceAreaCities = joinCatalogLabels(
                item.serviceAreas
                  .map((row) => row.city)
                  .filter((city): city is NonNullable<typeof city> => city !== undefined),
                locale,
              );
              const headline = headlineForLocale(item, locale);

              return (
                <li className={cardClassName} key={item.professionalId}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 grid gap-2">
                      <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-medium tracking-[-0.03em] text-[#171d1f]">
                        {item.displayName}
                      </h3>
                      {headline ? (
                        <p className="text-sm leading-6 text-[#567176]">{headline}</p>
                      ) : null}
                      <dl className="grid gap-1.5 text-sm text-[#29464b]">
                        <div>
                          <dt className="inline font-bold text-[#567176]">
                            {t("fields.slug")}
                            {": "}
                          </dt>
                          <dd className="inline font-mono text-[0.85rem]">{item.slug}</dd>
                        </div>
                        {professions ? (
                          <div>
                            <dt className="inline font-bold text-[#567176]">
                              {t("fields.profession")}
                              {": "}
                            </dt>
                            <dd className="inline">{professions}</dd>
                          </div>
                        ) : null}
                        {specialties ? (
                          <div>
                            <dt className="inline font-bold text-[#567176]">
                              {t("fields.specialty")}
                              {": "}
                            </dt>
                            <dd className="inline">{specialties}</dd>
                          </div>
                        ) : null}
                        {services ? (
                          <div>
                            <dt className="inline font-bold text-[#567176]">
                              {t("fields.services")}
                              {": "}
                            </dt>
                            <dd className="inline">{services}</dd>
                          </div>
                        ) : null}
                        {locationCities ? (
                          <div>
                            <dt className="inline font-bold text-[#567176]">
                              {t("fields.location")}
                              {": "}
                            </dt>
                            <dd className="inline">{locationCities}</dd>
                          </div>
                        ) : null}
                        {serviceAreaCities ? (
                          <div>
                            <dt className="inline font-bold text-[#567176]">
                              {t("fields.serviceArea")}
                              {": "}
                            </dt>
                            <dd className="inline">{serviceAreaCities}</dd>
                          </div>
                        ) : null}
                        <div>
                          <dt className="inline font-bold text-[#567176]">
                            {t("fields.status")}
                            {": "}
                          </dt>
                          <dd className="inline">{t("status.pending_review")}</dd>
                        </div>
                        <div>
                          <dt className="inline font-bold text-[#567176]">
                            {t("fields.verification")}
                            {": "}
                          </dt>
                          <dd className="inline">
                            {item.verified ? t("verifiedYes") : t("verifiedNo")}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline font-bold text-[#567176]">
                            {t("fields.updatedAt")}
                            {": "}
                          </dt>
                          <dd className="inline">
                            {formatDate(item.updatedAt, locale)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <ApprovalDialog
                      cancelLabel={t("cancel")}
                      confirmLabel={t("confirmPublish")}
                      description={t("publishDialogDescription", {
                        name: item.displayName,
                      })}
                      onConfirm={async () => {
                        setError(null);
                        setNotice(null);
                        try {
                          await publish({
                            professionalId: item.professionalId,
                          });
                          setNotice(
                            t("publishedNotice", { name: item.displayName }),
                          );
                        } catch (caught) {
                          const code = getConvexErrorCode(caught);
                          setError(
                            code === "FORBIDDEN"
                              ? t("errors.forbidden")
                              : code === "ARCHIVED_PROFESSIONAL_IMMUTABLE"
                                ? t("errors.archived")
                                : t("errors.generic"),
                          );
                        }
                      }}
                      title={t("publishDialogTitle")}
                      triggerLabel={t("publish")}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {page.status === "CanLoadMore" ? (
          <button
            className={primaryButtonClassName}
            onClick={() => page.loadMore(10)}
            type="button"
          >
            {t("loadMore")}
          </button>
        ) : null}
        {page.status === "LoadingMore" ? (
          <p className="text-sm text-[#567176]">{t("loadingMore")}</p>
        ) : null}
      </section>
    </div>
  );
}
