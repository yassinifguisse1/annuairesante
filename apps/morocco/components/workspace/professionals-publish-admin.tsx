"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowUpRight, ChevronDown, Stethoscope } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { AdminPageHeading, AdminQueueEmpty, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { defaultLocale, isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

type ReviewItem = FunctionReturnType<typeof api.professionals.queries.listProfessionalsPendingReviewAdmin>["page"][number];
type QueueView = "pending" | "published";
const publishedHref = { pathname: pathnames.workspaceAdminProfessionals, query: { view: "published" } };
const viewLinkClass = "flex min-h-11 items-center justify-center rounded-lg px-3 py-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]";

function joinCatalogLabels(rows: ReadonlyArray<{ nameFr: string; nameAr: string; nameEn?: string }>, locale: AppLocale) {
  return rows.map((row) => catalogLabel(row, locale)).join(", ");
}

function ItemIcon() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ecf6f3] text-[#09645f]">
      <Stethoscope aria-hidden="true" size={20} />
    </span>
  );
}

function ListingDate({ value, locale }: { value: number; locale: string }) {
  const t = useTranslations("professionals.admin");
  return <span className="text-sm text-[#50676b]">{t("updated", { date: formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" }) })}</span>;
}

export function ProfessionalsPublishAdmin({ canBrowsePublished, view }: { canBrowsePublished: boolean; view: QueueView }) {
  const t = useTranslations("professionals.admin");
  return (
    <div className="grid gap-5">
      <AdminPageHeading title={t("title")} description={t("intro")} />
      {canBrowsePublished && (
        <nav aria-label={t("viewsLabel")} className="grid w-full max-w-md grid-cols-2 gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1">
          <Link aria-current={view === "pending" ? "page" : undefined} className={`${viewLinkClass} ${view === "pending" ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70"}`} href={pathnames.workspaceAdminProfessionals} scroll={false}>{t("queueTitle")}</Link>
          <Link aria-current={view === "published" ? "page" : undefined} className={`${viewLinkClass} ${view === "published" ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70"}`} href={publishedHref} scroll={false}>{t("publishedTitle")}</Link>
        </nav>
      )}
      {view === "published" && canBrowsePublished ? <PublishedProfessionals /> : <PublicationQueue canBrowsePublished={canBrowsePublished} />}
    </div>
  );
}

function PublicationQueue({ canBrowsePublished }: { canBrowsePublished: boolean }) {
  const t = useTranslations("professionals.admin");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : defaultLocale;
  const publish = useMutation(api.professionals.mutations.publishProfessional);
  const [notice, setNotice] = useState("");
  const page = usePaginatedQuery(api.professionals.queries.listProfessionalsPendingReviewAdmin, {}, { initialNumItems: 10 });

  return (
    <section aria-labelledby="professional-publish-queue" className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1">
        <div>
          <h2 className="text-lg font-semibold text-[#172e32]" id="professional-publish-queue">{t("queueTitle")}</h2>
          <p className="mt-0.5 text-sm leading-6 text-[#456267]">{t("queueHelp")}</p>
        </div>
        {page.results.length > 0 && <p className="text-sm text-[#50676b]">{t("loaded", { count: page.results.length })}</p>}
      </div>
      {notice && <p className="rounded-xl border border-[#087f7830] bg-[#eefaf7] px-4 py-3 text-sm font-semibold text-[#09645f]" role="status">{notice}</p>}
      {page.status === "LoadingFirstPage" ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">{t("loading")}</p>
      ) : page.results.length === 0 ? (
        <AdminQueueEmpty title={t("empty")} description={t("emptyDescription")}>
          {canBrowsePublished && <Link className={`${secondaryButtonClassName} mt-2`} href={publishedHref} scroll={false}>{t("browsePublished")}</Link>}
        </AdminQueueEmpty>
      ) : (
        <ul className="grid gap-3">
          {page.results.map((item) => (
            <li key={item.professionalId}>
              <PublicationReviewCard item={item} locale={locale} onPublish={async () => {
                setNotice("");
                await publish({ professionalId: item.professionalId });
                setNotice(t("publishedNotice", { name: item.displayName }));
              }} />
            </li>
          ))}
        </ul>
      )}
      {page.status === "CanLoadMore" && <button className={`${secondaryButtonClassName} w-fit`} onClick={() => page.loadMore(10)} type="button">{t("loadMore")}</button>}
      {page.status === "LoadingMore" && <p className="text-sm text-[#50676b]" role="status">{t("loadingMore")}</p>}
    </section>
  );
}

function PublicationReviewCard({ item, locale, onPublish }: { item: ReviewItem; locale: AppLocale; onPublish: () => Promise<void> }) {
  const t = useTranslations("professionals.admin");
  const headlines = { fr: item.headlineFr, ar: item.headlineAr, en: item.headlineEn };
  const headline = headlines[locale] ?? headlines.fr ?? headlines.en ?? headlines.ar;
  const profession = joinCatalogLabels(item.professions, locale);
  const details = [
    { key: "slug", value: item.slug },
    { key: "specialty", value: joinCatalogLabels(item.specialties, locale) },
    { key: "services", value: joinCatalogLabels(item.services, locale) },
    { key: "location", value: joinCatalogLabels(item.locations.map((row) => row.city), locale) },
    { key: "serviceArea", value: joinCatalogLabels(item.serviceAreas.flatMap((row) => row.city ? [row.city] : []), locale) },
    { key: "verification", value: t(item.verified ? "verifiedYes" : "verifiedNo") },
  ] as const;

  return (
    <article className={`${adminReviewPanelClass} space-y-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <ItemIcon />
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-[#172e32] wrap-anywhere"><bdi>{item.displayName}</bdi></h3>
            {profession && <p className="text-sm text-[#345459] wrap-anywhere">{profession}</p>}
            <ListingDate locale={locale} value={item.updatedAt} />
          </div>
        </div>
        <span className="rounded-full bg-[#fff1dc] px-3 py-1 text-xs font-semibold text-[#805020]">{t("status.pending_review")}</span>
      </div>
      {headline && <p className="text-sm leading-6 text-[#345459] wrap-anywhere" dir="auto">{headline}</p>}
      <details className="group rounded-xl border border-[#dce6e3] bg-[#f4f8f7]">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold text-[#09645f] focus-visible:outline-2 focus-visible:outline-[#09645f] [&::-webkit-details-marker]:hidden">
          {t("listingDetails")}
          <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" size={16} />
        </summary>
        <dl className="grid gap-3 border-t border-[#dce6e3] p-3 text-sm sm:grid-cols-2">
          {details.filter(({ value }) => value).map(({ key, value }) => (
            <div className="min-w-0" key={key}>
              <dt className="text-xs font-semibold text-[#50676b]">{t(`fields.${key}`)}</dt>
              <dd className="mt-1 text-[#243e42] wrap-anywhere"><bdi>{value}</bdi></dd>
            </div>
          ))}
        </dl>
      </details>
      <div className="flex justify-end">
        <ApprovalDialog
          cancelLabel={t("cancel")}
          confirmLabel={t("confirmPublish")}
          description={t("publishDialogDescription", { name: item.displayName })}
          getErrorMessage={(caught) => {
            const code = getConvexErrorCode(caught);
            if (code === "FORBIDDEN") return t("errors.forbidden");
            if (code === "ARCHIVED_PROFESSIONAL_IMMUTABLE") return t("errors.archived");
            return t("errors.generic");
          }}
          onConfirm={onPublish}
          title={t("publishDialogTitle")}
          triggerLabel={t("publish")}
        />
      </div>
    </article>
  );
}

function PublishedProfessionals() {
  const t = useTranslations("professionals.admin");
  const locale = useLocale();
  const page = usePaginatedQuery(api.professionals.queries.listProfessionals, { profileStatus: "published" }, { initialNumItems: 10 });

  return (
    <section aria-labelledby="published-professionals" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#172e32]" id="published-professionals">{t("publishedTitle")}</h2>
        {page.results.length > 0 && <p className="text-sm text-[#50676b]">{t("loaded", { count: page.results.length })}</p>}
      </div>
      {page.status === "LoadingFirstPage" ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">{t("loading")}</p>
      ) : page.results.length === 0 ? (
        <AdminQueueEmpty title={t("publishedEmpty")} description={t("publishedEmptyDescription")} />
      ) : (
        <ul className={`${adminReviewPanelClass} divide-y divide-[#dce6e3]`}>
          {page.results.map((item) => (
            <li className="flex flex-wrap items-center justify-between gap-3 p-4" key={item._id}>
              <div className="flex min-w-0 items-center gap-3">
                <ItemIcon />
                <div className="min-w-0">
                  <h3 className="font-semibold text-[#172e32] wrap-anywhere"><bdi>{item.displayName}</bdi></h3>
                  <ListingDate locale={locale} value={item.updatedAt} />
                </div>
              </div>
              <Link href={pathnames.professional(item.slug)} className={secondaryButtonClassName}>
                {t("viewPublicProfile")}
                <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {page.status === "CanLoadMore" && <button className={`${secondaryButtonClassName} w-fit`} onClick={() => page.loadMore(10)} type="button">{t("loadMore")}</button>}
      {page.status === "LoadingMore" && <p className="text-sm text-[#50676b]" role="status">{t("loadingMore")}</p>}
    </section>
  );
}
