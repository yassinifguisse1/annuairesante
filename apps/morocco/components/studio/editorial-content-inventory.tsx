"use client";

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreHorizontal,
  SquarePen,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { SelectField } from "@/components/ui/select";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

import {
  EDITORIAL_AUTHORS,
  EDITORIAL_CONTENTS,
  EDITORIAL_LOCALES,
  type EditorialContentFixture,
  type EditorialLocale,
} from "./editorial-fixtures";
import {
  EditorialBreadcrumb,
  EditorialChip,
  EditorialHeader,
  EditorialIconButton,
  EditorialSearchField,
  LocaleReadiness,
  editorialCardSurface,
  editorialFieldClassName,
  editorialPrimaryButton,
  primaryVersion,
  roleTone,
  visibilityTone,
} from "./editorial-ui";

const PAGE_SIZE = 8;

type LocaleFilter = "all" | "en_missing" | "fr_published" | "ar_published" | "en_published";

function authorName(slug: string) {
  return EDITORIAL_AUTHORS.find((author) => author.slug === slug)?.displayName ?? slug;
}

function pillarTitle(slug: string | null) {
  if (!slug) return null;
  const pillar = EDITORIAL_CONTENTS.find((content) => content.slug === slug);
  return pillar ? primaryVersion(pillar.locales)?.title ?? slug : slug;
}

function hasPublishedLocale(content: EditorialContentFixture, code: EditorialLocale) {
  return content.locales[code]?.status === "published";
}

export function EditorialContentInventory() {
  const t = useTranslations("studio");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";

  const [search, setSearch] = useState("");
  const [role, setRole] = useState<"all" | "pillar" | "cluster" | "standalone">("all");
  const [status, setStatus] = useState<
    "all" | "draft" | "in_review" | "published" | "archived"
  >("all");
  const [localeReadiness, setLocaleReadiness] = useState<LocaleFilter>("all");
  const [indexability, setIndexability] = useState<"all" | "index" | "noindex">("all");
  const [author, setAuthor] = useState<"all" | string>("all");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return EDITORIAL_CONTENTS.filter((content) => {
      if (role !== "all" && content.role !== role) return false;
      if (author !== "all" && content.authorSlug !== author) return false;
      if (status !== "all") {
        const hasStatus = EDITORIAL_LOCALES.some(
          (code) => content.locales[code]?.status === status,
        );
        if (!hasStatus) return false;
      }
      if (indexability !== "all") {
        const version = primaryVersion(content.locales);
        if (!version || version.visibility !== indexability) return false;
      }
      if (localeReadiness === "en_missing" && content.locales.en !== null) return false;
      if (localeReadiness === "fr_published" && !hasPublishedLocale(content, "fr")) return false;
      if (localeReadiness === "ar_published" && !hasPublishedLocale(content, "ar")) return false;
      if (localeReadiness === "en_published" && !hasPublishedLocale(content, "en")) return false;
      if (query) {
        const title = primaryVersion(content.locales)?.title.toLowerCase() ?? "";
        if (!title.includes(query) && !content.slug.includes(query)) return false;
      }
      return true;
    });
  }, [search, role, status, localeReadiness, indexability, author]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const allSelectedOnPage =
    pageRows.length > 0 && pageRows.every((row) => selected.has(row.id));

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(0);
    };
  }

  function toggleRow(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllOnPage() {
    setSelected((current) => {
      const next = new Set(current);
      if (allSelectedOnPage) pageRows.forEach((row) => next.delete(row.id));
      else pageRows.forEach((row) => next.add(row.id));
      return next;
    });
  }

  const authorOptions = [
    { value: "all", label: t("inventory.filters.allAuthors") },
    ...EDITORIAL_AUTHORS.map((a) => ({ value: a.slug, label: a.displayName })),
  ];

  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-4">
      <EditorialBreadcrumb
        items={[
          { label: t("breadcrumb.studio"), href: pathnames.studio },
          { label: t("nav.content") },
        ]}
      />
      <EditorialHeader
        title={t("inventory.title")}
        description={t("inventory.description")}
        actions={
          <Link className={editorialPrimaryButton} href={pathnames.studioContentNew}>
            {t("overview.createContent")}
          </Link>
        }
      />

      {/* Filters */}
      <section aria-label={t("inventory.filters.label")} className="grid gap-2.5">
        <div className="grid gap-2.5 lg:grid-cols-[minmax(12rem,1.4fr)_repeat(2,minmax(8rem,1fr))]">
          <EditorialSearchField
            label={t("inventory.filters.search")}
            name="q"
            onChange={resetPage(setSearch)}
            placeholder={t("inventory.filters.searchPlaceholder")}
            defaultValue={search}
          />
          <SelectField
            dir={locale === "ar" ? "rtl" : "ltr"}
            aria-label={t("inventory.filters.role")}
            className={editorialFieldClassName}
            onValueChange={resetPage((value) => setRole(value as typeof role))}
            options={[
              { value: "all", label: t("inventory.filters.allRoles") },
              { value: "pillar", label: t("role.pillar") },
              { value: "cluster", label: t("role.cluster") },
              { value: "standalone", label: t("role.standalone") },
            ]}
            value={role}
          />
          <SelectField
            dir={locale === "ar" ? "rtl" : "ltr"}
            aria-label={t("inventory.filters.status")}
            className={editorialFieldClassName}
            onValueChange={resetPage((value) => setStatus(value as typeof status))}
            options={[
              { value: "all", label: t("inventory.filters.allStatuses") },
              { value: "draft", label: t("status.draft") },
              { value: "in_review", label: t("status.in_review") },
              { value: "published", label: t("status.published") },
              { value: "archived", label: t("status.archived") },
            ]}
            value={status}
          />
        </div>
        <div className="grid gap-2.5 lg:grid-cols-3">
          <SelectField
            dir={locale === "ar" ? "rtl" : "ltr"}
            aria-label={t("inventory.filters.localeReadiness")}
            className={editorialFieldClassName}
            onValueChange={resetPage((value) => setLocaleReadiness(value as LocaleFilter))}
            options={[
              { value: "all", label: t("inventory.filters.allLocales") },
              { value: "en_missing", label: t("inventory.filters.enMissing") },
              { value: "fr_published", label: t("inventory.filters.frPublished") },
              { value: "ar_published", label: t("inventory.filters.arPublished") },
              { value: "en_published", label: t("inventory.filters.enPublished") },
            ]}
            value={localeReadiness}
          />
          <SelectField
            dir={locale === "ar" ? "rtl" : "ltr"}
            aria-label={t("inventory.filters.indexability")}
            className={editorialFieldClassName}
            onValueChange={resetPage((value) => setIndexability(value as typeof indexability))}
            options={[
              { value: "all", label: t("inventory.filters.allIndexability") },
              { value: "index", label: t("visibility.index") },
              { value: "noindex", label: t("visibility.noindex") },
            ]}
            value={indexability}
          />
          <SelectField
            dir={locale === "ar" ? "rtl" : "ltr"}
            aria-label={t("inventory.filters.author")}
            className={editorialFieldClassName}
            onValueChange={resetPage((value) => setAuthor(value))}
            options={authorOptions}
            value={author}
          />
        </div>
      </section>

      <p aria-live="polite" className="text-[0.76rem] font-[640] text-[#526b6f]">
        {t("inventory.resultCount", { count: filtered.length })}
        {selected.size > 0 ? ` · ${t("inventory.selectedCount", { count: selected.size })}` : ""}
      </p>

      {/* Desktop table */}
      <div className={cn(editorialCardSurface, "hidden overflow-hidden md:block")}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-[0.76rem]">
            <caption className="sr-only">{t("inventory.title")}</caption>
            <thead>
              <tr className="border-b border-[#142d3212] text-[0.6rem] font-[760] tracking-[0.07em] text-[#526b6f] uppercase">
                <th className="w-10 px-3 py-2.5" scope="col">
                  <label className="flex items-center justify-center">
                    <span className="sr-only">{t("inventory.selectAll")}</span>
                    <input
                      checked={allSelectedOnPage}
                      className="size-4 accent-[#087f78]"
                      onChange={toggleAllOnPage}
                      type="checkbox"
                    />
                  </label>
                </th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.content")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.role")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.pillar")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.locales")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.indexability")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.author")}</th>
                <th className="px-3 py-2.5 text-start" scope="col">{t("inventory.columns.updated")}</th>
                <th className="px-3 py-2.5 text-end" scope="col">{t("inventory.columns.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((content) => {
                const version = primaryVersion(content.locales);
                const parent = pillarTitle(content.primaryPillarSlug);
                return (
                  <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f7faf9]" key={content.id}>
                    <td className="px-3 py-2.5">
                      <label className="flex items-center justify-center">
                        <span className="sr-only">{content.slug}</span>
                        <input
                          checked={selected.has(content.id)}
                          className="size-4 accent-[#087f78]"
                          onChange={() => toggleRow(content.id)}
                          type="checkbox"
                        />
                      </label>
                    </td>
                    <th className="max-w-64 px-3 py-2.5 text-start" scope="row">
                      <Link
                        className="block truncate font-[700] text-[#1b3034] no-underline hover:text-[#09645f]"
                        href={pathnames.studioContentEditor(content.slug)}
                      >
                        {version?.title ?? content.slug}
                      </Link>
                      <span className="mt-0.5 block truncate font-mono text-[0.62rem] font-normal text-[#526b6f]" dir="ltr" translate="no">
                        {content.slug}
                      </span>
                    </th>
                    <td className="px-3 py-2.5">
                      <EditorialChip tone={roleTone(content.role)}>{t(`role.${content.role}`)}</EditorialChip>
                    </td>
                    <td className="max-w-40 px-3 py-2.5 text-[#526b6f]">
                      <span className="block truncate">{parent ?? t("inventory.none")}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <LocaleReadiness compact locales={content.locales} />
                    </td>
                    <td className="px-3 py-2.5">
                      {version ? (
                        <EditorialChip dot tone={visibilityTone(version.visibility)}>
                          {t(`visibility.${version.visibility}`)}
                        </EditorialChip>
                      ) : (
                        <span className="text-[#526b6f]">{t("inventory.none")}</span>
                      )}
                    </td>
                    <td className="max-w-36 px-3 py-2.5 text-[#526b6f]">
                      <span className="block truncate">{authorName(content.authorSlug)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#526b6f]">
                      {formatDate(content.updatedAt, locale, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "Africa/Casablanca",
                      })}
                    </td>
                    <td className="px-3 py-2.5">
                      <RowActions content={content} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

      </div>

      {/* Mobile cards */}
      <ul className="grid gap-3 md:hidden">
        {pageRows.map((content) => {
          const version = primaryVersion(content.locales);
          return (
            <li className={cn(editorialCardSurface, "p-3.5")} key={content.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    className="block truncate text-[0.86rem] font-[720] text-[#1b3034] no-underline"
                    href={pathnames.studioContentEditor(content.slug)}
                  >
                    {version?.title ?? content.slug}
                  </Link>
                  <span className="mt-0.5 block truncate font-mono text-[0.62rem] text-[#526b6f]" dir="ltr" translate="no">
                    {content.slug}
                  </span>
                </div>
                <EditorialChip tone={roleTone(content.role)}>{t(`role.${content.role}`)}</EditorialChip>
              </div>
              <div className="mt-3">
                <LocaleReadiness locales={content.locales} />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[0.7rem] text-[#526b6f]">
                  {authorName(content.authorSlug)} ·{" "}
                  {formatDate(content.updatedAt, locale, {
                    day: "numeric",
                    month: "short",
                    timeZone: "Africa/Casablanca",
                  })}
                </span>
                <RowActions content={content} />
              </div>
            </li>
          );
        })}
      </ul>
      {filtered.length === 0 ? (
        <p className={cn(editorialCardSurface, "px-4 py-10 text-center text-[0.85rem] text-[#526b6f]")}>
          {t("inventory.empty")}
        </p>
      ) : null}
        <InventoryPagination
          from={filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1}
          hasNext={safePage < pageCount - 1}
          hasPrevious={safePage > 0}
          onNext={() => setPage(safePage + 1)}
          onPrevious={() => setPage(safePage - 1)}
          to={safePage * PAGE_SIZE + pageRows.length}
          total={filtered.length}
        />
      <p className="text-[0.72rem] text-[#526b6f]">{t("fixtureNotice")}</p>
    </div>
  );
}

function RowActions({ content }: { content: EditorialContentFixture }) {
  const t = useTranslations("studio");
  const canPreview = EDITORIAL_LOCALES.some(
    (code) => content.locales[code]?.status === "published",
  );
  return (
    <div className="flex items-center justify-end gap-1.5">
      <EditorialIconButton
        href={pathnames.studioContentEditor(content.slug)}
        label={t("inventory.actions.open")}
      >
        <SquarePen aria-hidden="true" />
      </EditorialIconButton>
      {canPreview ? (
        <EditorialIconButton
          href={pathnames.guide(content.slug)}
          label={t("inventory.actions.preview")}
        >
          <Eye aria-hidden="true" />
        </EditorialIconButton>
      ) : (
        <EditorialIconButton disabled label={t("inventory.actions.previewUnavailable")}>
          <Eye aria-hidden="true" />
        </EditorialIconButton>
      )}
      <EditorialIconButton disabled label={t("inventory.actions.more")}>
        <MoreHorizontal aria-hidden="true" />
      </EditorialIconButton>
    </div>
  );
}

function InventoryPagination({
  from,
  to,
  total,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
}: {
  from: number;
  to: number;
  total: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const t = useTranslations("studio");
  return (
    <nav
      aria-label={t("inventory.pagination.label")}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-[#142d3212] px-4 py-2.5"
    >
      <p className="text-[0.72rem] font-[680] tabular-nums text-[#526b6f]">
        {t("inventory.pagination.showing", { from, to, total })}
      </p>
      <div className="flex gap-1.5">
        <EditorialIconButton
          disabled={!hasPrevious}
          label={t("inventory.pagination.previous")}
          onClick={onPrevious}
        >
          <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
        </EditorialIconButton>
        <EditorialIconButton
          disabled={!hasNext}
          label={t("inventory.pagination.next")}
          onClick={onNext}
        >
          <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
        </EditorialIconButton>
      </div>
    </nav>
  );
}
