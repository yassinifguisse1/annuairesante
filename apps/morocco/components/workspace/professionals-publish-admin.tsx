"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowUpRight, ChevronDown, Stethoscope } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { ReasonConfirmDialog } from "@/components/ui/reason-confirm-dialog";
import { AdminListingCreate } from "@/components/workspace/admin-listing-create";
import { AdminListingStatusFilter } from "@/components/workspace/admin-listing-status-filter";
import { AdminListingsTable } from "@/components/workspace/admin-listings-table";
import { AdminListingRowsSkeleton, AdminReviewRowsSkeleton } from "@/components/loading/admin-skeletons";
import { AdminPageHeading, AdminQueueEmpty, PublicationViewLinks, adminReviewPanelClass, type PublicationView } from "@/components/workspace/admin-review-ui";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import { primaryButtonClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { AdminListingStatusFilter as StatusFilter } from "@/domain/admin-listing";
import { formatDate } from "@/i18n/format";
import { defaultLocale, isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

type ReviewItem = FunctionReturnType<typeof api.professionals.queries.listProfessionalsPendingReviewAdmin>["page"][number];
const publishedHref = { pathname: pathnames.workspaceAdminProfessionals, query: { view: "published" } };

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

export function ProfessionalsPublishAdmin({ canBrowsePublished, view, status = "all" }: {
  canBrowsePublished: boolean;
  view: PublicationView;
  status?: StatusFilter;
}) {
  const t = useTranslations("professionals.admin");
  return (
    <div className="grid gap-5">
      <AdminPageHeading title={t("title")} description={t("intro")} />
      {canBrowsePublished && <AdminListingCreate type="professional" />}
      {canBrowsePublished && (
        <PublicationViewLinks
          label={t("viewsLabel")}
          pathname={pathnames.workspaceAdminProfessionals}
          pendingLabel={t("queueTitle")}
          publishedLabel={t("publishedTitle")}
          view={view}
        />
      )}
      {view === "published" && canBrowsePublished ? <PublishedProfessionals status={status} /> : <PublicationQueue canBrowsePublished={canBrowsePublished} />}
    </div>
  );
}

function PublicationQueue({ canBrowsePublished }: { canBrowsePublished: boolean }) {
  const t = useTranslations("professionals.admin");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : defaultLocale;
  const publish = useMutation(api.professionals.mutations.publishProfessional);
  const requestChanges = useMutation(api.professionals.listingControl.requestProfessionalChanges);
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
        <AdminReviewRowsSkeleton kind="professionals" />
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
                await publish({ professionalId: item.professionalId, expectedRevision: item.revision });
                setNotice(t("publishedNotice", { name: item.displayName }));
              }} onRequestChanges={async (reason) => {
                setNotice("");
                await requestChanges({ professionalId: item.professionalId, reason });
                setNotice(t("changesRequestedNotice", { name: item.displayName }));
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

function PublicationReviewCard({ item, locale, onPublish, onRequestChanges }: {
  item: ReviewItem;
  locale: AppLocale;
  onPublish: () => Promise<void>;
  onRequestChanges: (reason: string) => Promise<void>;
}) {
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
      <div className="flex flex-wrap justify-end gap-2">
        <ReasonConfirmDialog
          cancelLabel={t("cancel")}
          confirmClassName={primaryButtonClassName}
          confirmLabel={t("requestChanges")}
          description={t("requestChangesDescription", { name: item.displayName })}
          getErrorMessage={(caught) => {
            const code = getConvexErrorCode(caught);
            if (code === "FORBIDDEN") return t("errors.forbidden");
            if (code === "STATUS_REASON_REQUIRED" || code === "INVALID_STATUS_REASON") return t("errors.reason");
            return t("errors.generic");
          }}
          maxLength={1_000}
          onConfirm={onRequestChanges}
          reasonError={t("errors.reason")}
          reasonLabel={t("requestChangesReason")}
          title={t("requestChangesTitle")}
          triggerClassName={secondaryButtonClassName}
          triggerLabel={t("requestChanges")}
        />
        <ApprovalDialog
          cancelLabel={t("cancel")}
          confirmLabel={t("confirmPublish")}
          description={t("publishDialogDescription", { name: item.displayName })}
          getErrorMessage={(caught) => {
            const code = getConvexErrorCode(caught);
            if (code === "FORBIDDEN") return t("errors.forbidden");
            if (code === "ARCHIVED_PROFESSIONAL_IMMUTABLE") return t("errors.archived");
            if (code === "PROFESSIONAL_REVIEW_CHANGED") return t("errors.changed");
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

function PublishedProfessionals({ status }: { status: StatusFilter }) {
  const t = useTranslations("professionals.admin");
  const tableLabels = useTranslations("adminListingsTable");
  const page = usePaginatedQuery(
    api.professionals.queries.listProfessionals,
    status === "all" ? {} : { profileStatus: status },
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const table = useAdminTablePages(page);

  return (
    <section aria-labelledby="published-professionals" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#172e32]" id="published-professionals">{t("publishedTitle")}</h2>
        <AdminListingStatusFilter pathname={pathnames.workspaceAdminProfessionals} value={status} />
      </div>
      {page.status === "LoadingFirstPage" ? (
        <AdminListingRowsSkeleton professional published />
      ) : page.status === "Exhausted" && page.results.length === 0 ? (
        <AdminQueueEmpty title={t("publishedEmpty")} description={t("publishedEmptyDescription")} />
      ) : (
        <AdminListingsTable
          label={t("publishedTitle")}
          listings={table.rows}
          pagination={table.pagination}
          showPublishedDate
          showStatus
          getDetailsHref={(item) => pathnames.workspaceAdminProfessionalDetail(item.slug)}
          renderAction={(item) => item.profileStatus === "published" && (
            <Link
              className={`${secondaryButtonClassName} min-h-11 whitespace-nowrap`}
              href={pathnames.professional(item.slug)}
              prefetch={false}
              rel="noopener noreferrer"
              target="_blank"
            >
              {t("viewPublicProfile")}
              <span className="sr-only"> · <bdi>{item.displayName}</bdi> · {tableLabels("opensNewTab")}</span>
              <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
            </Link>
          )}
        />
      )}
    </section>
  );
}
