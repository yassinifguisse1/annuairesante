"use client";

import { FilterX, LoaderCircle, Search } from "lucide-react";
import { usePaginatedQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";

import {
  AdminEmptyState,
  AdminFilterBar,
  AdminOperationsHeader,
  AdminQueueLoading,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;
const controlClass =
  "min-h-11 w-full rounded-xl border border-[#142d3220] bg-white px-3 text-sm text-[#173d3d] outline-none transition-[border-color,box-shadow] focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820]";
const primaryButton =
  "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-[#087f78] px-4 text-sm font-[740] text-white transition-colors hover:bg-[#066e68] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:opacity-60";
const secondaryButton =
  "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl border border-[#142d3220] bg-white px-4 text-sm font-[700] text-[#29464b] transition-colors hover:bg-[#f3f7f6] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]";

function dateBoundary(value: string, endOfDay: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
  const milliseconds = date.getTime();
  return Number.isFinite(milliseconds) ? milliseconds : undefined;
}

function messageKey(value: string) {
  return value.replaceAll(".", "_");
}

export function AdminAuditLog() {
  const t = useTranslations("adminSecurity.audit");
  const common = useTranslations("adminSecurity.common");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentFrom = searchParams.get("from") ?? "";
  const currentTo = searchParams.get("to") ?? "";
  const [from, setFrom] = useState(currentFrom);
  const [to, setTo] = useState(currentTo);
  const fromOccurredAt = dateBoundary(currentFrom, false);
  const toOccurredAt = dateBoundary(currentTo, true);
  const queryArgs = {
    ...(fromOccurredAt === undefined ? {} : { fromOccurredAt }),
    ...(toOccurredAt === undefined ? {} : { toOccurredAt }),
  };
  const audit = usePaginatedQuery(
    api.authorization.queries.listAuditEvents,
    queryArgs,
    { initialNumItems: PAGE_SIZE },
  );
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [locale],
  );

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (from) params.set("from", from);
    else params.delete("from");
    if (to) params.set("to", to);
    else params.delete("to");
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  function clearFilters() {
    setFrom("");
    setTo("");
    const params = new URLSearchParams(searchParams.toString());
    params.delete("from");
    params.delete("to");
    router.replace(params.size > 0 ? `?${params.toString()}` : "?", {
      scroll: false,
    });
  }

  const actorLabel = (event: (typeof audit.results)[number]) =>
    event.actor.kind === "user"
      ? event.actor.label
      : event.actor.kind === "system"
        ? t("systemActor")
        : t("unknownActor");
  const actionLabel = (action: string) =>
    t(`actions.${messageKey(action)}` as never);
  const sourceLabel = (source: string) =>
    t(`sources.${messageKey(source)}` as never);
  const resourceLabel = (event: (typeof audit.results)[number]) => {
    if (event.resourceType === "role") return event.role?.name ?? t("unknownResource");
    if (event.resourceType === "permission") return event.permissionKey ?? t("unknownResource");
    if (event.resourceType === "invitation") return t("administrativeInvitation");
    return event.targetLabel ?? t("unknownResource");
  };

  return (
    <div className="mx-auto grid w-full max-w-[92rem] gap-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <AdminOperationsHeader
        aside={<AdminStatusBadge status="active">{common("readOnly")}</AdminStatusBadge>}
        description={t("description")}
        eyebrow={common("security")}
        title={t("title")}
      />

      <AdminFilterBar label={t("filtersLabel")}>
        <form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end" onSubmit={applyFilters}>
          <label className="grid gap-1.5 text-sm font-[690] text-[#29464b]">
            <span>{t("fromDate")}</span>
            <input className={controlClass} max={to || undefined} name="from" onChange={(event) => setFrom(event.target.value)} type="date" value={from} />
          </label>
          <label className="grid gap-1.5 text-sm font-[690] text-[#29464b]">
            <span>{t("toDate")}</span>
            <input className={controlClass} min={from || undefined} name="to" onChange={(event) => setTo(event.target.value)} type="date" value={to} />
          </label>
          <div className="flex flex-wrap gap-2 md:justify-end">
            <button className={primaryButton} type="submit"><Search aria-hidden="true" size={16} />{t("applyFilters")}</button>
            <button className={secondaryButton} onClick={clearFilters} type="button"><FilterX aria-hidden="true" size={16} />{t("clearFilters")}</button>
          </div>
        </form>
        <p className="text-xs leading-5 text-[#6b8185]">{t("filterHint")}</p>
      </AdminFilterBar>

      {audit.status === "LoadingFirstPage" ? (
        <AdminQueueLoading label={t("loading")} />
      ) : audit.results.length === 0 ? (
        <AdminEmptyState description={t("emptyDescription")} title={t("emptyTitle")} />
      ) : (
        <section aria-labelledby="audit-list-title" className={cn(adminOperationsSurface, "overflow-hidden")}>
          <h2 className="sr-only" id="audit-list-title">{t("events")}</h2>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-start text-sm">
              <thead className="bg-[#f7f9f8] text-[0.65rem] tracking-[0.08em] text-[#657b7f] uppercase">
                <tr>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("timestamp")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("actor")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("action")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("resourceType")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("resource")}</th>
                  <th className="px-4 py-3 font-[760]" scope="col">{t("context")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142d3212]">
                {audit.results.map((event, index) => (
                  <tr key={`${event.occurredAt}:${event.action}:${index}`}>
                    <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs font-[640] tabular-nums text-[#526b6f]"><time dateTime={new Date(event.occurredAt).toISOString()}>{dateFormatter.format(event.occurredAt)}</time></td>
                    <td className="max-w-48 px-4 py-3.5 align-top font-[690] text-[#29464b]">{actorLabel(event)}</td>
                    <td className="max-w-64 px-4 py-3.5 align-top font-[700] text-[#173d3d]">{actionLabel(event.action)}</td>
                    <td className="px-4 py-3.5 align-top text-[#526b6f]">{t(`resourceTypes.${event.resourceType}` as never)}</td>
                    <td className="max-w-60 break-words px-4 py-3.5 align-top text-[#29464b]" dir="auto">{event.permissionKey ? <code className="break-all text-[0.72rem]" dir="ltr" translate="no">{event.permissionKey}</code> : resourceLabel(event)}</td>
                    <td className="max-w-64 px-4 py-3.5 align-top text-xs leading-5 text-[#60777b]">
                      <p>{sourceLabel(event.source)}</p>
                      {event.targetLabel && event.resourceType !== "worker" && event.resourceType !== "ownership" ? <p className="mt-1" dir="auto">{t("target", { target: event.targetLabel })}</p> : null}
                      {event.role ? <code className="mt-1 block break-all" dir="ltr" translate="no">{event.role.key}</code> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ol className="divide-y divide-[#142d3212] lg:hidden">
            {audit.results.map((event, index) => (
              <li className="grid gap-3 p-4" key={`${event.occurredAt}:${event.action}:${index}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-[720] leading-5 text-[#173d3d]">{actionLabel(event.action)}</h2>
                    <p className="mt-1 text-xs font-[630] text-[#60777b]">{actorLabel(event)}</p>
                  </div>
                  <AdminStatusBadge status="inactive">{t(`resourceTypes.${event.resourceType}` as never)}</AdminStatusBadge>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs font-[720] text-[#60777b]">{t("resource")}</dt><dd className="mt-0.5 break-words text-[#29464b]" dir="auto">{event.permissionKey ? <code className="break-all text-xs" dir="ltr" translate="no">{event.permissionKey}</code> : resourceLabel(event)}</dd></div>
                  <div><dt className="text-xs font-[720] text-[#60777b]">{t("timestamp")}</dt><dd className="mt-0.5 tabular-nums text-[#29464b]"><time dateTime={new Date(event.occurredAt).toISOString()}>{dateFormatter.format(event.occurredAt)}</time></dd></div>
                </dl>
                <details className="rounded-xl bg-[#f5f8f7] px-3 py-2 text-sm text-[#526b6f]">
                  <summary className="min-h-8 cursor-pointer touch-manipulation py-1 font-[700] text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]">{t("details")}</summary>
                  <div className="grid gap-1.5 border-t border-[#142d3212] pt-2 text-xs">
                    <p>{sourceLabel(event.source)}</p>
                    {event.targetLabel ? <p dir="auto">{t("target", { target: event.targetLabel })}</p> : null}
                    {event.role ? <code className="break-all" dir="ltr" translate="no">{event.role.key}</code> : null}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </section>
      )}

      {audit.status === "CanLoadMore" || audit.status === "LoadingMore" ? (
        <div className="flex justify-center">
          <button aria-busy={audit.status === "LoadingMore" || undefined} className={secondaryButton} disabled={audit.status === "LoadingMore"} onClick={() => audit.loadMore(PAGE_SIZE)} type="button">
            {audit.status === "LoadingMore" ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={16} /> : null}
            {audit.status === "LoadingMore" ? t("loadingMore") : t("loadMore")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
