"use client";

import type { FunctionReturnType } from "convex/server";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { SelectField } from "@/components/ui/select";
import { catalogLabel } from "@/components/workspace/catalog-label";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminOperationsHeader,
  AdminQueueLoading,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { ProfessionalsPublishAdmin } from "@/components/workspace/professionals-publish-admin";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { useSlicedPagination } from "@/components/workspace/use-sliced-pagination";

export const ADMIN_PROVIDER_PAGE_SIZE = 10;
const PROFILE_STATUSES = ["draft", "pending_review", "published", "suspended", "archived"] as const;

type Access = FunctionReturnType<typeof api.adminProviders.queries.getAdminProviderAccess>;
export type AdminProviderInventoryFilters = {
  search?: string;
  profileStatus?: (typeof PROFILE_STATUSES)[number];
  verificationStatus?: string;
  catalogSlug?: string;
};

function resolveLocale(value: string): AppLocale {
  return isSupportedLocale(value) ? value : "fr";
}

export function AdminProfessionalInventory({
  access,
  filters,
}: {
  access: Access;
  filters: AdminProviderInventoryFilters;
}) {
  if (!access.canReadInventory) {
    return <ProfessionalsPublishAdmin reviewerName={access.displayName} />;
  }
  return <ProfessionalInventoryView access={access} filters={filters} />;
}

export function AdminCompanyInventory({
  access,
  filters,
}: {
  access: Access;
  filters: AdminProviderInventoryFilters;
}) {
  return <CompanyInventoryView access={access} filters={filters} />;
}

function ProfessionalInventoryView({
  access,
  filters,
}: {
  access: Access;
  filters: AdminProviderInventoryFilters;
}) {
  const page = usePaginatedQuery(
    api.adminProviders.queries.listAdminProfessionals,
    {
      ...(filters.search ? { search: filters.search } : {}),
      ...(filters.profileStatus ? { profileStatus: filters.profileStatus } : {}),
      ...(filters.verificationStatus
        ? { verificationStatus: filters.verificationStatus as "unverified" | "identity_verified" | "professional_verified" }
        : {}),
      ...(filters.catalogSlug ? { professionSlug: filters.catalogSlug } : {}),
    },
    { initialNumItems: ADMIN_PROVIDER_PAGE_SIZE },
  );
  return (
    <InventoryShell
      access={access}
      catalogParam="professionSlug"
      filters={filters}
      kind="professional"
      loadMore={() => page.loadMore(ADMIN_PROVIDER_PAGE_SIZE)}
      paginationStatus={page.status}
      rows={page.results}
    />
  );
}

function CompanyInventoryView({
  access,
  filters,
}: {
  access: Access;
  filters: AdminProviderInventoryFilters;
}) {
  const page = usePaginatedQuery(
    api.adminProviders.queries.listAdminCompanies,
    {
      ...(filters.search ? { search: filters.search } : {}),
      ...(filters.profileStatus ? { profileStatus: filters.profileStatus } : {}),
      ...(filters.verificationStatus
        ? { verificationStatus: filters.verificationStatus as "unverified" | "identity_verified" | "company_verified" }
        : {}),
      ...(filters.catalogSlug ? { categorySlug: filters.catalogSlug } : {}),
    },
    { initialNumItems: ADMIN_PROVIDER_PAGE_SIZE },
  );
  return (
    <InventoryShell
      access={access}
      catalogParam="categorySlug"
      filters={filters}
      kind="company"
      loadMore={() => page.loadMore(ADMIN_PROVIDER_PAGE_SIZE)}
      paginationStatus={page.status}
      rows={page.results}
    />
  );
}

function InventoryShell({
  kind,
  access,
  filters,
  rows,
  paginationStatus,
  loadMore,
  catalogParam,
}: {
  kind: "professional" | "company";
  access: Access;
  filters: AdminProviderInventoryFilters;
  rows: ReadonlyArray<{
    id: string;
    slug: string;
    displayName: string;
    profileStatus: (typeof PROFILE_STATUSES)[number];
    verificationStatus: "unverified" | "identity_verified" | "professional_verified" | "company_verified";
    primaryCity: { slug: string; nameFr: string; nameAr: string; nameEn?: string } | null;
    profession?: { slug: string; nameFr: string; nameAr: string; nameEn?: string } | null;
    primaryCategory?: { slug: string; nameFr: string; nameAr: string; nameEn?: string } | null;
    createdAt: number;
  }>;
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore: () => void;
  catalogParam: "professionSlug" | "categorySlug";
}) {
  const t = useTranslations("adminProviders");
  const locale = resolveLocale(useLocale());
  const professions = useQuery(api.taxonomies.queries.listActiveProfessions);
  const categories = useQuery(api.taxonomies.queries.listActiveCompanyCategories);
  const counts = useQuery(api.adminProviders.queries.getAdminProviderCounts);
  const pagination = useSlicedPagination(
    [kind, filters.search, filters.profileStatus, filters.verificationStatus, filters.catalogSlug].join("|"),
    rows.length,
    ADMIN_PROVIDER_PAGE_SIZE,
    paginationStatus,
    loadMore,
  );
  const start = pagination.start;
  const pageRows = rows.slice(start, start + ADMIN_PROVIDER_PAGE_SIZE);
  const hasNext = pagination.hasNext;
  const isLoadingMore = pagination.isLoadingMore;
  const resetHref = kind === "professional" ? pathnames.workspaceAdminProfessionals : pathnames.workspaceAdminCompanies;
  const catalogOptions = (kind === "professional" ? professions ?? [] : categories ?? []).map((item) => ({
    value: item.slug,
    label: catalogLabel(item, locale),
  }));
  const verificationOptions = kind === "professional"
    ? (["unverified", "identity_verified", "professional_verified"] as const)
    : (["unverified", "identity_verified", "company_verified"] as const);

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-5">
      <AdminOperationsHeader
        aside={counts ? <p className="text-sm font-[740] tabular-nums text-[#526b6f]">{t("total", { count: kind === "professional" ? counts.professionals : counts.companies })}</p> : null}
        description={kind === "professional" ? t("professionalsLead") : t("companiesLead")}
        eyebrow={kind === "professional" ? t("professionalsEyebrow") : t("companiesEyebrow")}
        title={kind === "professional" ? t("professionalsTitle") : t("companiesTitle")}
      />
      <form aria-label={t("filtersLabel")} method="get">
        <AdminFilterBar label={t("filtersLabel")}>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[minmax(12rem,1.3fr)_repeat(3,minmax(9rem,1fr))_auto_auto] lg:items-end">
            <label className="grid gap-1.5 text-xs font-[740] text-[#526b6f]">
              {t("search")}
              <input className={fieldClassName} defaultValue={filters.search ?? ""} maxLength={64} minLength={2} name="search" placeholder={t("searchPlaceholder")} type="search" />
            </label>
            <label className="grid gap-1.5 text-xs font-[740] text-[#526b6f]">
              {t("profileStatus")}
              <SelectField className={fieldClassName} defaultValue={filters.profileStatus ?? ""} name="profileStatus" options={[{ value: "", label: t("all") }, ...PROFILE_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))]} />
            </label>
            <label className="grid gap-1.5 text-xs font-[740] text-[#526b6f]">
              {t("verification")}
              <SelectField className={fieldClassName} defaultValue={filters.verificationStatus ?? ""} name="verificationStatus" options={[{ value: "", label: t("all") }, ...verificationOptions.map((value) => ({ value, label: t(`verificationStatus.${value}`) }))]} />
            </label>
            <label className="grid gap-1.5 text-xs font-[740] text-[#526b6f]">
              {kind === "professional" ? t("profession") : t("category")}
              <SelectField className={fieldClassName} defaultValue={filters.catalogSlug ?? ""} name={catalogParam} options={[{ value: "", label: t("all") }, ...catalogOptions]} />
            </label>
            <button className={`${primaryButtonClassName} active:scale-[0.96]`} type="submit">{t("apply")}</button>
            <Link className={`${secondaryButtonClassName} active:scale-[0.96]`} href={resetHref}>{t("reset")}</Link>
          </div>
        </AdminFilterBar>
      </form>
      <nav aria-label={t("profileStatus")} className="flex flex-wrap gap-2">
        {[{ value: "", label: t("all") }, ...PROFILE_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))].map((tab) => {
          const params = new URLSearchParams();
          if (filters.search) params.set("search", filters.search);
          if (tab.value) params.set("profileStatus", tab.value);
          if (filters.verificationStatus) params.set("verificationStatus", filters.verificationStatus);
          if (filters.catalogSlug) params.set(catalogParam, filters.catalogSlug);
          const active = (filters.profileStatus ?? "") === tab.value;
          return (
            <Link aria-current={active ? "page" : undefined} className={`${active ? primaryButtonClassName : secondaryButtonClassName} min-h-10 px-3 text-[0.78rem]`} href={`${resetHref}${params.size ? `?${params}` : ""}`} key={tab.value || "all"}>
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {paginationStatus === "LoadingFirstPage" ? (
        <AdminQueueLoading label={t("loading")} />
      ) : pageRows.length === 0 ? (
        <AdminEmptyState description={kind === "professional" ? t("emptyProfessionals") : t("emptyCompanies")} title={t("emptyTitle")} />
      ) : (
        <>
          <div className={`${adminOperationsSurface} hidden overflow-hidden md:block`}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start text-[0.76rem]">
                <caption className="sr-only">{kind === "professional" ? t("professionalsTitle") : t("companiesTitle")}</caption>
                <thead>
                  <tr className="border-b border-[#142d3212] text-[0.61rem] font-[760] tracking-[0.075em] text-[#60777b] uppercase">
                    <th className="px-4 py-3 text-start" scope="col">{kind === "professional" ? t("professionalsTitle") : t("companiesTitle")}</th>
                    <th className="px-3 py-3 text-start" scope="col">{kind === "professional" ? t("profession") : t("category")}</th>
                    <th className="px-3 py-3 text-start" scope="col">{t("profileStatus")}</th>
                    <th className="px-3 py-3 text-start" scope="col">{t("verification")}</th>
                    <th className="px-3 py-3 text-start" scope="col">{t("location")}</th>
                    <th className="px-3 py-3 text-start" scope="col">{t("created")}</th>
                    <th className="px-4 py-3 text-end" scope="col">{t("open")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => {
                    const catalog = kind === "professional" ? row.profession : row.primaryCategory;
                    const href = kind === "professional" ? pathnames.workspaceAdminProfessional(row.slug) : pathnames.workspaceAdminCompany(row.slug);
                    return (
                      <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f8fbfa]" key={row.slug}>
                        <th className="max-w-56 px-4 py-3 text-start" scope="row">
                          <span className="block truncate font-[720] text-[#1b3034]">{row.displayName}</span>
                          <span className="mt-0.5 block truncate font-mono text-[0.64rem] font-normal text-[#7a8d90]" dir="ltr" translate="no">{row.slug}</span>
                        </th>
                        <td className="px-3 py-3 text-[#526b6f]">{catalog ? catalogLabel(catalog, locale) : t("none")}</td>
                        <td className="px-3 py-3"><AdminStatusBadge status={row.profileStatus}>{t(`status.${row.profileStatus}`)}</AdminStatusBadge></td>
                        <td className="px-3 py-3"><AdminStatusBadge status={row.verificationStatus}>{t(`verificationStatus.${row.verificationStatus}`)}</AdminStatusBadge></td>
                        <td className="px-3 py-3 text-[#526b6f]">{row.primaryCity ? catalogLabel(row.primaryCity, locale) : t("none")}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-[#526b6f]">{formatDate(row.createdAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })}</td>
                        <td className="px-4 py-3 text-end">
                          <div className="flex flex-wrap justify-end gap-2">
                            <Link className={`${secondaryButtonClassName} min-h-10 px-3`} href={href}>{t("open")}</Link>
                            {row.profileStatus === "pending_review" && kind === "professional" && access.canPublishProfessionals ? (
                              <PublishControl name={row.displayName} professionalId={row.id as Id<"professionals">} />
                            ) : null}
                            {row.profileStatus === "pending_review" && kind === "company" && access.canPublishCompanies ? (
                              <PublishControl companyId={row.id as Id<"companies">} name={row.displayName} />
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <InventoryPagination from={start + 1} hasNext={hasNext} hasPrevious={pagination.hasPrevious} isLoadingMore={isLoadingMore} onNext={pagination.goNext} onPrevious={pagination.goPrevious} to={start + pageRows.length} withDivider />
          </div>
          <ul className="grid gap-3 md:hidden">
            {pageRows.map((row) => {
              const catalog = kind === "professional" ? row.profession : row.primaryCategory;
              const href = kind === "professional" ? pathnames.workspaceAdminProfessional(row.slug) : pathnames.workspaceAdminCompany(row.slug);
              return (
                <li className={`${adminOperationsSurface} p-4`} key={row.slug}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-[740] text-[#1b3034]">{row.displayName}</h3>
                      <p className="mt-1 text-xs text-[#526b6f]">{catalog ? catalogLabel(catalog, locale) : t("none")}</p>
                    </div>
                    <AdminStatusBadge status={row.profileStatus}>{t(`status.${row.profileStatus}`)}</AdminStatusBadge>
                  </div>
                  <p className="mt-3 text-xs text-[#60777b]">{t(`verificationStatus.${row.verificationStatus}`)} · {row.primaryCity ? catalogLabel(row.primaryCity, locale) : t("none")}</p>
                  <div className="mt-4"><Link className={secondaryButtonClassName} href={href}>{t("open")}</Link></div>
                </li>
              );
            })}
          </ul>
          <div className={`${adminOperationsSurface} md:hidden`}>
            <InventoryPagination from={start + 1} hasNext={hasNext} hasPrevious={pagination.hasPrevious} isLoadingMore={isLoadingMore} onNext={pagination.goNext} onPrevious={pagination.goPrevious} to={start + pageRows.length} />
          </div>
        </>
      )}
    </div>
  );
}

function PublishControl({
  name,
  professionalId,
  companyId,
}: {
  name: string;
  professionalId?: Id<"professionals">;
  companyId?: Id<"companies">;
}) {
  const t = useTranslations("adminProviders");
  const publishProfessional = useMutation(api.professionals.mutations.publishProfessional);
  const publishCompany = useMutation(api.companies.mutations.publishCompany);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid gap-2">
      <ApprovalDialog
        cancelLabel={t("cancel")}
        confirmLabel={t("confirmPublish")}
        description={t("publishDialogDescription", { name })}
        onConfirm={async () => {
          setError(null);
          try {
            if (professionalId) await publishProfessional({ professionalId });
            if (companyId) await publishCompany({ companyId });
          } catch (caught) {
            const code = getConvexErrorCode(caught);
            setError(code === "FORBIDDEN" ? t("errors.forbidden") : t("errors.generic"));
          }
        }}
        title={t("publishDialogTitle")}
        triggerLabel={t("publish")}
      />
      {error ? <p className="text-xs font-semibold text-[#9b2c2c]">{error}</p> : null}
    </div>
  );
}

function InventoryPagination({
  from,
  to,
  hasPrevious,
  hasNext,
  isLoadingMore,
  onPrevious,
  onNext,
  withDivider = false,
}: {
  from: number;
  to: number;
  hasPrevious: boolean;
  hasNext: boolean;
  isLoadingMore: boolean;
  onPrevious: () => void;
  onNext: () => void;
  withDivider?: boolean;
}) {
  const t = useTranslations("adminProviders");
  return (
    <nav aria-label={t("pagination.label")} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${withDivider ? "border-t border-[#142d3212]" : ""}`}>
      <p className="text-xs font-[700] tabular-nums text-[#60777b]">{t("pagination.showing", { from, to })}</p>
      <div className="flex gap-2">
        <button aria-label={t("pagination.previousAria")} className={`${secondaryButtonClassName} min-h-10 px-3`} disabled={!hasPrevious} onClick={onPrevious} type="button">
          <ChevronLeft aria-hidden="true" className="rtl:rotate-180" size={16} />
          {t("pagination.previous")}
        </button>
        <button aria-busy={isLoadingMore || undefined} aria-label={t("pagination.nextAria")} className={`${secondaryButtonClassName} min-h-10 px-3`} disabled={!hasNext || isLoadingMore} onClick={onNext} type="button">
          {isLoadingMore ? t("loadingMore") : t("pagination.next")}
          <ChevronRight aria-hidden="true" className="rtl:rotate-180" size={16} />
        </button>
      </div>
    </nav>
  );
}
