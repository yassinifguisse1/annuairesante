"use client";

import { usePaginatedQuery } from "convex/react";
import { ArrowUpRight, ChevronRight, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDeferredValue, useState } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { AdminListingCreate } from "@/components/workspace/admin-listing-create";
import { AdminListingStatusFilter } from "@/components/workspace/admin-listing-status-filter";
import { AdminListingsTable } from "@/components/workspace/admin-listings-table";
import { AdminListingRowsSkeleton } from "@/components/loading/admin-skeletons";
import { AdminPageHeading, AdminQueueEmpty, PublicationViewLinks, type PublicationView } from "@/components/workspace/admin-review-ui";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import { fieldClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { AdminListingStatusFilter as StatusFilter } from "@/domain/admin-listing";
import { Link } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { pathnames } from "@/routing/pathnames";

const publishedHref = { pathname: pathnames.workspaceAdminCompanies, query: { view: "published" } };

function companyDetailHref(slug: string, published: boolean) {
  return {
    pathname: pathnames.workspaceAdminCompanyDetail(slug),
    query: published ? { view: "published" } : undefined,
  };
}

export function CompaniesPublicationQueue({ canBrowsePublished, view, status = "all" }: Readonly<{
  canBrowsePublished: boolean;
  view: PublicationView;
  status?: StatusFilter;
}>) {
  const t = useTranslations("companyPublication");
  const [search, setSearch] = useState("");
  const term = useDeferredValue(search.trim());
  const published = view === "published";
  const title = t(published ? "publishedTitle" : "queue");

  return (
    <div className="grid gap-5">
      <AdminPageHeading title={t("title")} description={t("intro")} />
      {canBrowsePublished && <AdminListingCreate type="company" />}
      {canBrowsePublished && (
        <PublicationViewLinks
          label={t("viewsLabel")}
          pathname={pathnames.workspaceAdminCompanies}
          pendingLabel={t("queue")}
          publishedLabel={t("publishedTitle")}
          view={view}
        />
      )}
      <section aria-labelledby="company-review-queue" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#172e32]" id="company-review-queue">{title}</h2>
            <p className="mt-1 text-sm text-[#50676b]">{t(published ? "publishedDescription" : "queueDescription")}</p>
          </div>
          <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
          {published && <AdminListingStatusFilter pathname={pathnames.workspaceAdminCompanies} value={status} />}
          <label className="grid w-full max-w-sm gap-1.5 text-sm font-semibold text-[#345459]">
            {t(published ? "searchPublished" : "search")}
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#50676b]" size={18} />
              <input
                className={`${fieldClassName} ps-10`}
                maxLength={160}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("searchPlaceholder")}
                type="search"
                value={search}
              />
            </span>
          </label>
          </div>
        </div>
        <CompanyQueueResults
          canBrowsePublished={canBrowsePublished}
          key={JSON.stringify([view, term, status])}
          onClear={() => setSearch("")}
          search={term}
          status={status}
          title={title}
          view={view}
        />
      </section>
    </div>
  );
}

function CompanyQueueResults({ canBrowsePublished, search, status, title, view, onClear }: Readonly<{
  canBrowsePublished: boolean;
  search: string;
  status: StatusFilter;
  title: string;
  view: PublicationView;
  onClear: () => void;
}>) {
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const published = view === "published";
  const canQuery = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const args = {
    ...(published && status !== "all" ? { profileStatus: status } : {}),
    ...(search ? { search } : {}),
  };
  const page = usePaginatedQuery(
    published ? api.companies.queries.listCompanies : api.companies.queries.listCompaniesPendingReviewAdmin,
    canQuery ? args : "skip",
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const table = useAdminTablePages(page);

  if (page.status === "LoadingFirstPage") {
    return <AdminListingRowsSkeleton published={published} />;
  }

  if (page.status === "Exhausted" && page.results.length === 0) {
    return (
      <EmptyCompanyQueue
        canBrowsePublished={canBrowsePublished}
        isSearching={Boolean(search)}
        onClear={onClear}
        published={published}
      />
    );
  }

  return (
    <AdminListingsTable
      getDetailsHref={(company) => companyDetailHref(company.slug, published)}
      label={title}
      listings={table.rows}
      pagination={table.pagination}
      showPublishedDate={published}
      showStatus={published}
      renderAction={(company) => (!published || company.profileStatus === "published") && (
        <CompanyQueueAction name={company.displayName} published={published} slug={company.slug} />
      )}
    />
  );
}

function EmptyCompanyQueue({ canBrowsePublished, isSearching, onClear, published }: Readonly<{
  canBrowsePublished: boolean;
  isSearching: boolean;
  onClear: () => void;
  published: boolean;
}>) {
  const t = useTranslations("companyPublication");
  const emptyTitle = published ? "publishedEmptyTitle" : "emptyTitle";
  const emptyDescription = published ? "publishedEmptyDescription" : "emptyDescription";
  return (
    <AdminQueueEmpty
      title={t(isSearching ? "noMatches" : emptyTitle)}
      description={t(isSearching ? "noMatchesDescription" : emptyDescription)}
    >
      {isSearching ? (
        <button className={`${secondaryButtonClassName} mt-2`} onClick={onClear} type="button">
          {t("clearSearch")}
        </button>
      ) : !published && canBrowsePublished && (
        <Link className={`${secondaryButtonClassName} mt-2`} href={publishedHref} scroll={false}>
          {t("browsePublished")}
        </Link>
      )}
    </AdminQueueEmpty>
  );
}

function CompanyQueueAction({ name, published, slug }: Readonly<{
  name: string;
  published: boolean;
  slug: string;
}>) {
  const t = useTranslations("companyPublication");
  const tableLabels = useTranslations("adminListingsTable");
  return (
    <Link
      className={`${secondaryButtonClassName} min-h-11 whitespace-nowrap`}
      href={published ? pathnames.company(slug) : companyDetailHref(slug, published)}
      prefetch={false}
      {...(published ? { rel: "noopener noreferrer", target: "_blank" } : {})}
    >
      {t(published ? "viewPublished" : "review")}
      <span className="sr-only">
        {" · "}<bdi>{name}</bdi>{published && ` · ${tableLabels("opensNewTab")}`}
      </span>
      {published
        ? <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
        : <ChevronRight aria-hidden="true" className="shrink-0 rtl:rotate-180" size={17} />}
    </Link>
  );
}
