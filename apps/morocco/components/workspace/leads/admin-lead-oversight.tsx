"use client";

import type { FunctionReturnType } from "convex/server";
import { usePaginatedQuery, useQuery } from "convex/react";
import { Filter, Search, X } from "lucide-react";
import { useDeferredValue, useId, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { AdminLeadDetailSkeleton } from "@/components/loading/lead-skeletons";
import { LoadingRegion, Skeleton, SkeletonCard, TableSkeleton } from "@/components/loading/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AdminPageHeading, AdminQueueEmpty } from "@/components/workspace/admin-review-ui";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AdminLeadFilters, AdminLeadOversightRow } from "@/convex/leads/adminValidators";
import { LEAD_STATUSES, type LeadStatus, type LeadTargetType } from "@/convex/leads/validators";
import { formatDate, formatNumber, formatPercent } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { leadCalendarDate, parseLeadLocalDateTime } from "@/lib/lead-calendar";
import { cn } from "@/lib/utils";

type LeadStats = FunctionReturnType<typeof api.leads.adminQueries.getAdminLeadOversightStats>;
type ProviderOption = FunctionReturnType<typeof api.leads.adminQueries.searchAdminLeadProviders>[number];
type CityOption = FunctionReturnType<typeof api.leads.adminQueries.searchAdminLeadCities>[number];

type FilterDates = { from: string; to: string };
type FilterErrors = { date?: boolean; provider?: boolean; city?: boolean };

const dateOptions = { dateStyle: "medium", timeStyle: "short", timeZone: countryConfig.timeZone } as const;
const oversightFieldClassName = cn(fieldClassName, "border-[#788b86] placeholder:text-[#50676b] hover:border-[#5e7772]");

function offsetDate(value: string, days: number) {
  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dateRange({ from, to }: FilterDates) {
  const fromAt = parseLeadLocalDateTime(from + "T00:00");
  const toAt = parseLeadLocalDateTime(offsetDate(to, 1) + "T00:00");
  return fromAt !== null && toAt !== null && fromAt >= 0 && from <= to ? { fromAt, toAt } : null;
}

function Time({ value, locale }: { value: number; locale: AppLocale }) {
  return <time dateTime={new Date(value).toISOString()}><bdi>{formatDate(value, locale, dateOptions)}</bdi></time>;
}

export function AdminLeadOversight({ locale, initialObservedAt }: {
  locale: AppLocale;
  initialObservedAt: number;
}) {
  const t = useTranslations("adminLeads");
  const statusText = useTranslations("leadsInbox");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const canSubscribe = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const today = leadCalendarDate(initialObservedAt);
  const firstDay = offsetDate(today, -29);
  const [applied, setApplied] = useState<{ filters: AdminLeadFilters; observedAt: number }>(() => ({
    filters: dateRange({ from: firstDay, to: today })!,
    observedAt: initialObservedAt,
  }));
  const [targetType, setTargetType] = useState<LeadTargetType | "">("");
  const [stage, setStage] = useState<LeadStatus | "">("");
  const [provider, setProvider] = useState<ProviderOption | null>(null);
  const [city, setCity] = useState<CityOption | null>(null);
  const [providerTerm, setProviderTerm] = useState("");
  const [cityTerm, setCityTerm] = useState("");
  const [dates, setDates] = useState<FilterDates>({ from: firstDay, to: today });
  const [filterErrors, setFilterErrors] = useState<FilterErrors>({});
  const [selectedLead, setSelectedLead] = useState<Id<"leads"> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const providerSearch = useDeferredValue(providerTerm.trim());
  const citySearch = useDeferredValue(cityTerm.trim());
  const providers = useQuery(api.leads.adminQueries.searchAdminLeadProviders,
    canSubscribe && provider === null && providerSearch.length >= 2
      ? { term: providerSearch, ...(targetType === "" ? {} : { targetType }) } : "skip",
  );
  const cities = useQuery(api.leads.adminQueries.searchAdminLeadCities,
    canSubscribe && city === null && citySearch.length >= 2
      ? { term: citySearch, locale } : "skip",
  );
  const stats = useQuery(api.leads.adminQueries.getAdminLeadOversightStats, canSubscribe ? applied : "skip");
  const page = usePaginatedQuery(api.leads.adminQueries.listAdminLeadOversight,
    canSubscribe ? { filters: applied.filters, locale } : "skip",
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const { rows, pagination } = useAdminTablePages(page);
  const pending = page.status === "LoadingFirstPage" || (page.status === "LoadingMore" && page.results.length === 0);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const range = dateRange(dates);
    const providerUnselected = provider === null && providerTerm.trim() !== "";
    const cityUnselected = city === null && cityTerm.trim() !== "";
    setFilterErrors({ date: range === null, provider: providerUnselected, city: cityUnselected });
    if (range === null || providerUnselected || cityUnselected) return;
    setApplied({
      filters: {
        ...range,
        ...(targetType === "" ? {} : { targetType }),
        ...(stage === "" ? {} : { status: stage }),
        ...(provider === null ? {} : { provider: provider.provider }),
        ...(city === null ? {} : { cityId: city.id }),
      },
      observedAt: Date.now(),
    });
  }

  function resetFilters() {
    setTargetType("");
    setStage("");
    setProvider(null);
    setCity(null);
    setProviderTerm("");
    setCityTerm("");
    setDates({ from: firstDay, to: today });
    setFilterErrors({});
    setApplied({ filters: dateRange({ from: firstDay, to: today })!, observedAt: Date.now() });
  }

  function openDetails(id: Id<"leads">) {
    setSelectedLead(id);
    dialog.current?.showModal();
  }

  return (
    <div className="grid min-w-0 gap-6">
      <AdminPageHeading title={t("title")} description={t("intro")} />
      <Card>
        <CardContent className="p-4 sm:p-5">
          <form aria-labelledby="lead-filter-title" onSubmit={applyFilters}>
            <h2 className="mb-4 flex items-center gap-2 font-semibold" id="lead-filter-title">
              <Filter aria-hidden="true" className="text-[#09645f]" size={16} />{t("filters")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 @4xl/admin:grid-cols-3">
              <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold">
                {t("providerType")}
                <select className={oversightFieldClassName} value={targetType} onChange={(event) => {
                  const value = event.currentTarget.value as LeadTargetType | "";
                  setTargetType(value);
                  if (provider && value && provider.provider.kind !== value) {
                    setProvider(null);
                    setProviderTerm("");
                  }
                }}>
                  <option value="">{t("allTypes")}</option>
                  <option value="professional">{t("professional")}</option>
                  <option value="company">{t("company")}</option>
                </select>
              </label>
              <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold">
                {t("status")}
                <select className={oversightFieldClassName} value={stage} onChange={(event) => setStage(event.currentTarget.value as LeadStatus | "")}>
                  <option value="">{t("allStatuses")}</option>
                  {LEAD_STATUSES.map((status) => <option key={status} value={status}>{statusText(`status.${status}`)}</option>)}
                </select>
              </label>
              <FilterPicker
                label={t("provider")} placeholder={t("providerPlaceholder")} term={providerTerm}
                setTerm={(term) => { setProviderTerm(term); setFilterErrors((errors) => ({ ...errors, provider: false })); }}
                {...(filterErrors.provider ? { error: t("selectProvider") } : {})}
                selection={provider?.displayName} clear={() => { setProvider(null); setProviderTerm(""); }}
                options={providers?.map((option) => ({
                  key: option.provider.id,
                  label: option.displayName,
                  hint: `${t(option.provider.kind)} · ${option.slug}`,
                  select: () => { setProvider(option); setFilterErrors((errors) => ({ ...errors, provider: false })); },
                }))}
              />
              <FilterPicker
                label={t("city")} placeholder={t("cityPlaceholder")} term={cityTerm}
                setTerm={(term) => { setCityTerm(term); setFilterErrors((errors) => ({ ...errors, city: false })); }}
                {...(filterErrors.city ? { error: t("selectCity") } : {})}
                description={t("cityHelp")} selection={city?.name} clear={() => { setCity(null); setCityTerm(""); }}
                options={cities?.map((option) => ({
                  key: option.id, label: option.name, hint: option.slug,
                  select: () => { setCity(option); setFilterErrors((errors) => ({ ...errors, city: false })); },
                }))}
              />
              <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold">
                {t("from")}
                <input required aria-describedby={filterErrors.date ? "lead-date-help lead-date-error" : "lead-date-help"} aria-invalid={filterErrors.date || undefined} className={oversightFieldClassName} type="date"
                  value={dates.from} onChange={(event) => {
                    setDates({ ...dates, from: event.currentTarget.value });
                    setFilterErrors((errors) => ({ ...errors, date: false }));
                  }} />
              </label>
              <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold">
                {t("to")}
                <input required aria-describedby={filterErrors.date ? "lead-date-help lead-date-error" : "lead-date-help"} aria-invalid={filterErrors.date || undefined} className={oversightFieldClassName} type="date"
                  value={dates.to} onChange={(event) => {
                    setDates({ ...dates, to: event.currentTarget.value });
                    setFilterErrors((errors) => ({ ...errors, date: false }));
                  }} />
              </label>
            </div>
            <div className="mt-3 grid gap-3">
              <p className="text-xs text-[#50676b]" id="lead-date-help">{t("dateHelp")}</p>
              {filterErrors.date && <p className="text-sm font-semibold text-[#9b2c2c]" id="lead-date-error" role="alert">{t("invalidDates")}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="submit">{t("apply")}</Button>
                <Button variant="outline" onClick={resetFilters}>{t("reset")}</Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <LeadStatistics locale={locale} stats={stats} />

      <section aria-labelledby="admin-oversight-list" className="grid min-w-0 gap-3">
        <h2 className="text-lg font-semibold" id="admin-oversight-list">{t("listTitle")}</h2>
        {pending ? (
          <LoadingRegion name="admin-lead-results" label={t("loading")}>
            <TableSkeleton columns={[{ width: "35%" }, { width: "25%" }, { width: "25%" }, { width: "15%" }]} footer />
          </LoadingRegion>
        ) : rows.length === 0 ? (
          <Card>
            <CardContent className="grid justify-items-start gap-3 p-0">
              <div className="w-full"><AdminQueueEmpty title={t("emptyTitle")} description={t("emptyDescription")} /></div>
              {page.status === "CanLoadMore" && <Button className="mb-4 ms-4" variant="outline" onClick={() => page.loadMore(ADMIN_TABLE_PAGE_SIZE)}>{t("more")}</Button>}
            </CardContent>
          </Card>
        ) : (
          <>
            <Card className="hidden @3xl/admin:block">
              <Table scrollLabel={t("listTitle")}>
                <TableHeader className="bg-[#f4f8f7]">
                  <TableRow>
                    <TableHead scope="col">{t("provider")}</TableHead>
                    <TableHead scope="col">{t("city")}</TableHead>
                    <TableHead scope="col">{t("status")}</TableHead>
                    <TableHead scope="col">{t("received")}</TableHead>
                    <TableHead scope="col"><span className="sr-only">{t("details")}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell><ProviderName row={row} /></TableCell>
                      <TableCell><bdi>{row.city?.name ?? t("noCity")}</bdi></TableCell>
                      <TableCell><LeadStatusBadge status={row.status} /></TableCell>
                      <TableCell className="whitespace-nowrap"><Time value={row.createdAt} locale={locale} /></TableCell>
                      <TableCell><Button variant="ghost" onClick={() => openDetails(row.id)} aria-haspopup="dialog">{t("details")}</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
            <ul className="grid gap-2 @3xl/admin:hidden">
              {rows.map((row) => (
                <li key={row.id}>
                  <Card>
                    <CardContent className="grid gap-2 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <ProviderName row={row} />
                        <LeadStatusBadge status={row.status} />
                      </div>
                      <p className="flex flex-wrap gap-x-3 text-xs text-[#50676b]">
                        <bdi>{row.city?.name ?? t("noCity")}</bdi><Time value={row.createdAt} locale={locale} />
                      </p>
                      <Button className="justify-self-start" variant="outline" onClick={() => openDetails(row.id)} aria-haspopup="dialog">{t("details")}</Button>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
            <AdminTablePagination {...pagination} />
          </>
        )}
      </section>
      <dialog
        aria-labelledby="admin-lead-detail-heading"
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-[#dce6e3] bg-white p-4 text-[#142d32] shadow-xl backdrop:bg-[#142d3266] sm:p-6"
        onClose={() => setSelectedLead(null)} ref={dialog}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold" id="admin-lead-detail-heading">{t("detailTitle")}</h2>
          <Button variant="ghost" onClick={() => dialog.current?.close()}><X aria-hidden="true" />{t("close")}</Button>
        </div>
        {canSubscribe && selectedLead !== null && <LeadDetail leadId={selectedLead} locale={locale} />}
      </dialog>
    </div>
  );
}

function FilterPicker({
  label, placeholder, term, setTerm, selection, options, description, error, clear,
}: {
  label: string;
  placeholder: string;
  term: string;
  setTerm: (term: string) => void;
  selection: string | undefined;
  options: { key: string; label: string; hint: string; select: () => void }[] | undefined;
  description?: string;
  error?: string;
  clear: () => void;
}) {
  const t = useTranslations("adminLeads");
  const input = useRef<HTMLInputElement>(null);
  const selectedValue = useRef<HTMLButtonElement>(null);
  const fieldId = useId();
  const helpId = useId();
  const errorId = useId();
  const selectedId = useId();
  const describedBy = [description && helpId, error && errorId].filter(Boolean).join(" ") || undefined;
  const search = term.trim();
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label className="text-sm font-semibold" htmlFor={fieldId}>{label}</label>
      {selection === undefined ? (
        <div className="relative min-w-0">
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-4 text-[#09645f]" size={16} />
          <input
            ref={input} aria-describedby={describedBy} aria-invalid={Boolean(error) || undefined} autoComplete="off"
            dir="auto" id={fieldId} className={cn(oversightFieldClassName, "ps-9")}
            maxLength={100} type="search" placeholder={placeholder} value={term}
            onChange={(event) => setTerm(event.currentTarget.value)}
            onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
          />
        </div>
      ) : (
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[#dce6e3] bg-[#f2f8f5] ps-3">
          <bdi className="min-w-0 break-words text-sm font-semibold" id={selectedId}>{selection}</bdi>
          <button
            aria-label={t("remove", { label })} aria-describedby={selectedId} className="grid min-h-12 min-w-12 place-items-center rounded-xl text-[#09645f] hover:bg-white focus-visible:outline-2"
            id={fieldId} ref={selectedValue} type="button"
            onClick={() => { clear(); requestAnimationFrame(() => input.current?.focus()); }}
          ><X size={16} aria-hidden="true" /></button>
        </div>
      )}
      {description && <p className="text-xs text-[#50676b]" id={helpId}>{description}</p>}
      {error && <p className="text-xs font-semibold text-[#9b2c2c]" id={errorId} role="alert">{error}</p>}
      {selection === undefined && search !== "" && (
        search.length < 2 || options === undefined || options.length === 0 ? (
          <p className="text-xs text-[#50676b]" role="status">
            {search.length < 2 ? t("searchMore") : options === undefined ? t("searching") : t("noMatches")}
          </p>
        ) : (
          <ul aria-label={label} className="max-h-44 divide-y divide-[#dce6e3] overflow-y-auto rounded-xl border border-[#dce6e3] bg-white">
            {options.map((option) => (
              <li key={option.key}>
                <button className="grid min-h-11 w-full min-w-0 gap-0.5 px-3 py-2 text-start text-sm hover:bg-[#edf6f1] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09645f]"
                  type="button" onClick={() => { option.select(); requestAnimationFrame(() => selectedValue.current?.focus()); }}>
                  <bdi className="break-words font-semibold">{option.label}</bdi>
                  <bdi className="break-words text-xs text-[#50676b]">{option.hint}</bdi>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

function LeadStatistics({ locale, stats }: { locale: AppLocale; stats: LeadStats | undefined }) {
  const t = useTranslations("adminLeads");
  const statusText = useTranslations("leadsInbox");
  if (stats === undefined) {
    return (
      <LoadingRegion name="admin-lead-statistics" label={t("loading")} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonCard className="grid gap-2 p-4" key={index}><Skeleton className="h-3.5 w-32" /><Skeleton className="h-8 w-10" /></SkeletonCard>
        ))}
      </LoadingRegion>
    );
  }
  const won = stats.statuses.find(({ status }) => status === "won")?.count ?? 0;
  const lost = stats.statuses.find(({ status }) => status === "lost")?.count ?? 0;
  const count = (value: number) => `${formatNumber(value, locale)}${stats.capped ? "+" : ""}`;
  const conversion = !stats.capped && won + lost > 0 ? formatPercent(won / (won + lost), locale) : "—";
  const metrics = [
    { label: t("total"), value: count(stats.total) },
    { label: t("unattended"), value: count(stats.unattended), help: t("unattendedHelp", { at: formatDate(stats.observedAt, locale, dateOptions) }) },
    { label: t("converted"), value: count(won) },
    { label: t("conversion"), value: conversion, help: t("conversionHelp") },
  ];
  const maxMonth = Math.max(1, ...stats.volumes.map(({ count }) => count));
  const maxStatus = Math.max(1, ...stats.statuses.map(({ count }) => count));
  return (
    <section aria-label={t("statistics")} className="grid min-w-0 gap-4">
      {stats.capped && <p className="rounded-xl border border-[#e7c48a] bg-[#fff6e8] p-3 text-sm text-[#68430d]">{t("partialStats", { examined: stats.examined })}</p>}
      <dl className="grid grid-cols-2 gap-3 @4xl/admin:grid-cols-4">
        {metrics.map(({ label, value, help }) => (
          <div className="grid content-start gap-1 rounded-2xl border border-[#dce6e3] bg-white p-4 shadow-sm" key={label}>
            <dt className="text-sm font-semibold">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums sm:text-3xl"><bdi>{value}</bdi></dd>
            {help && <dd className="text-xs text-[#50676b]">{help}</dd>}
          </div>
        ))}
      </dl>
      <div className="grid min-w-0 gap-3 @3xl/admin:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("distribution")}</CardTitle></CardHeader>
          <CardContent>
            <ul className="grid gap-3">
              {stats.statuses.map(({ status, count: num }) => (
                <StatBar key={status} label={statusText(`status.${status}`)} value={count(num)} width={100 * num / maxStatus} />
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("volumes")}</CardTitle><CardDescription>{t("volumesHelp")}</CardDescription></CardHeader>
          <CardContent>
            {stats.volumes.length === 0 ? <CardDescription>{t("emptyVolumes")}</CardDescription> : (
              <ul className="grid gap-3">
                {stats.volumes.map(({ month, count: num }) => (
                  <StatBar key={month} label={formatDate(month, locale, { month: "short", year: "numeric", timeZone: "UTC" })}
                    value={count(num)} width={100 * num / maxMonth} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <SpamStatistics locale={locale} stats={stats} />
    </section>
  );
}

/** Spam counts only: administrators never see the contents of Leads marked as spam. */
function SpamStatistics({ locale, stats }: { locale: AppLocale; stats: LeadStats }) {
  const t = useTranslations("adminLeads");
  const { spam } = stats;
  const count = (value: number, capped: boolean) => `${formatNumber(value, locale)}${capped ? "+" : ""}`;
  const months = [...new Set([...stats.volumes, ...spam.volumes].map(({ month }) => month))].sort((a, b) => a - b);
  const valid = new Map(stats.volumes.map(({ month, count: num }) => [month, num]));
  const marked = new Map(spam.volumes.map(({ month, count: num }) => [month, num]));
  return (
    <Card aria-labelledby="admin-lead-spam-title" role="region">
      <CardHeader>
        <CardTitle><h3 id="admin-lead-spam-title">{t("spam.title")}</h3></CardTitle>
        <CardDescription>{t("spam.description")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="grid grid-cols-3 gap-3">
          {[
            { label: t("spam.valid"), value: count(stats.total, stats.capped) },
            { label: t("spam.marked"), value: count(spam.total, spam.capped) },
            { label: t("spam.suspected"), value: count(spam.suspected, spam.capped), help: t("spam.suspectedHelp") },
          ].map(({ label, value, help }) => (
            <div className="grid content-start gap-1" key={label}>
              <dt className="text-sm font-semibold">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums"><bdi>{value}</bdi></dd>
              {help && <dd className="text-xs text-[#50676b]">{help}</dd>}
            </div>
          ))}
        </dl>
        {months.length > 0 && (
          <Table scrollLabel={t("spam.byMonth")}>
            <TableHeader className="bg-[#f4f8f7]">
              <TableRow>
                <TableHead scope="col">{t("spam.month")}</TableHead>
                <TableHead scope="col">{t("spam.valid")}</TableHead>
                <TableHead scope="col">{t("spam.marked")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {months.map((month) => (
                <TableRow key={month}>
                  <TableCell>{formatDate(month, locale, { month: "short", year: "numeric", timeZone: "UTC" })}</TableCell>
                  <TableCell className="tabular-nums">{formatNumber(valid.get(month) ?? 0, locale)}</TableCell>
                  <TableCell className="tabular-nums">{formatNumber(marked.get(month) ?? 0, locale)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function StatBar({ label, value, width }: { label: string; value: string; width: number }) {
  return (
    <li className="grid gap-1">
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
        <span>{label}</span><bdi className="font-semibold tabular-nums">{value}</bdi>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[#edf3f1]">
        <div className="h-full rounded-full bg-[#087f78]" style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

function ProviderName({ row }: { row: AdminLeadOversightRow }) {
  const t = useTranslations("adminLeads");
  return (
    <div className="min-w-0">
      <bdi className="block break-words font-semibold">{row.provider?.displayName ?? t("unknownProvider")}</bdi>
      <span className="text-xs text-[#50676b]">{t(row.targetType)}</span>
    </div>
  );
}

function LeadDetail({ leadId, locale }: { leadId: Id<"leads">; locale: AppLocale }) {
  const t = useTranslations("adminLeads");
  const leadText = useTranslations("leadsInbox");
  const detail = useQuery(api.leads.adminQueries.getAdminLeadOversightDetail, { leadId, locale });
  if (detail === undefined) return <AdminLeadDetailSkeleton label={t("loading")} />;
  if (detail === null) return <p className="mt-3 text-sm text-[#50676b]">{t("detailMissing")}</p>;
  const { lead, statusHistory } = detail;
  const facts = [
    { label: t("provider"), value: <ProviderName row={lead} /> },
    { label: t("status"), value: <LeadStatusBadge status={lead.status} /> },
    { label: t("city"), value: <bdi>{lead.city?.name ?? t("noCity")}</bdi> },
    { label: t("source"), value: leadText(`source.${lead.source}`) },
    { label: t("received"), value: <Time value={lead.createdAt} locale={locale} /> },
    { label: t("updated"), value: <Time value={lead.updatedAt} locale={locale} /> },
    ...(lead.assignment === null ? [] : [{ label: t("assignment"), value: t(lead.assignment) }]),
  ];
  return (
    <>
      <dl className="mt-4 grid gap-4 rounded-xl bg-[#f4f8f7] p-4 min-[400px]:grid-cols-2">
        {facts.map(({ label, value }) => (
          <div className="grid min-w-0 gap-1" key={label}>
            <dt className="text-xs font-semibold text-[#50676b]">{label}</dt><dd className="break-words text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="admin-lead-activity-heading" className="mt-5">
        <h3 className="font-semibold" id="admin-lead-activity-heading">{t("activity")}</h3>
        <p className="mt-1 text-sm text-[#50676b]">{statusHistory.length === 0 ? t("noActivity") : t("activityHelp")}</p>
        {statusHistory.length > 0 && (
          <ol className="mt-2 divide-y divide-[#dce6e3]">
            {statusHistory.map(({ previousStatus, status, createdAt }, index) => (
              <li className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm" key={`${createdAt}-${index}`}>
                <span className="font-medium">{t("transition", { before: leadText(`status.${previousStatus}`), after: leadText(`status.${status}`) })}</span>
                <span className="text-[#50676b]"><Time value={createdAt} locale={locale} /></span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
