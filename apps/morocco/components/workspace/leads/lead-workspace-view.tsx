"use client";

import { useQuery } from "convex/react";
import { ArrowLeft, Columns3, Inbox, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardDescription } from "@/components/ui/card";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { LeadExportButton, type LeadExportFeedback } from "@/components/workspace/leads/lead-export-button";
import { LeadInboxView } from "@/components/workspace/leads/lead-inbox-view";
import { LeadPipelineView } from "@/components/workspace/leads/lead-pipeline-view";
import { ManualLeadDialog } from "@/components/workspace/leads/manual-lead-dialog";
import { ProviderFollowUpReminders } from "@/components/workspace/leads/provider-follow-up-reminders";
import { fieldClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import {
  isLeadAssignmentScope,
  isLeadStatusFilter,
  isLeadSubject,
  LEAD_ASSIGNMENT_SCOPES,
  LEAD_STATUS_FILTERS,
  LEAD_SUBJECTS,
  leadRouteHref,
  type LeadRouteSelection,
  type LeadStatusFilter,
  type LeadView,
} from "@/domain/lead-display";
import { formatNumber } from "@/i18n/format";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const viewOptions = [
  { value: "inbox", label: "viewInbox", Icon: Inbox },
  { value: "pipeline", label: "viewPipeline", Icon: Columns3 },
] as const;

type LeadCounts = {
  counts: Record<LeadStatus, { count: number; capped: boolean }>;
  total: { count: number; capped: boolean };
  spam: { count: number; capped: boolean };
};

type LeadWorkspaceViewProps = {
  backHref: string | null;
  canAssign: boolean;
  detailHref: (leadId: string) => string;
  inboxHref: string;
  provider: LeadProviderRef;
  providerName: string;
  selection: LeadRouteSelection;
};

export function LeadWorkspaceView({
  backHref,
  canAssign,
  detailHref,
  inboxHref,
  provider,
  providerName,
  selection,
}: LeadWorkspaceViewProps) {
  const t = useTranslations("leadsInbox");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [actionFeedback, setActionFeedback] = useState<LeadExportFeedback | null>(null);
  const search = searchValue || undefined;

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchValue(searchDraft.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  function clearSearch() {
    setSearchDraft("");
    setSearchValue("");
  }

  const { assignmentScope, statusFilter, subject, view } = selection;
  const counts = useQuery(api.leads.queries.getLeadCounts, {
    provider,
    ...(search === undefined ? {} : { search }),
    ...(assignmentScope === undefined ? {} : { assignmentScope }),
    ...(subject === undefined ? {} : { subject }),
  });
  const buildDetailHref = useCallback(
    (leadId: string) => leadRouteHref(detailHref(leadId), {
      ...(assignmentScope === undefined ? {} : { assignmentScope }),
      ...(subject === undefined ? {} : { subject }),
      statusFilter, view,
    }),
    [assignmentScope, detailHref, statusFilter, subject, view],
  );

  return (
    <div className={cn(
      "grid w-full min-w-0 gap-5",
      view === "pipeline" && "min-[960px]:h-[max(36rem,var(--workspace-content-height))] min-[960px]:grid-rows-[auto_auto_minmax(0,1fr)]",
    )}>
      <div className="grid gap-3">
        {backHref && (
          <Link className={cn(secondaryButtonClassName, "justify-self-start rounded-lg px-3.5 text-[#09645f]")} href={backHref}>
            <ArrowLeft aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
            {t("back")}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <DashboardHeading title={t("heading")} type={providerName} />
          <div className="flex flex-wrap items-center gap-2">
            <LeadExportButton
              assignmentScope={assignmentScope}
              onFeedback={setActionFeedback}
              provider={provider}
              providerName={providerName}
              statusFilter={statusFilter}
              subject={subject}
            />
            {(provider.kind === "professional" || canAssign) && (
              <ManualLeadDialog
                onCreated={() =>
                  setActionFeedback({ kind: "status", message: t("manual.created") })
                }
                provider={provider}
              />
            )}
          </div>
        </div>
        {actionFeedback && (
          <p
            className={cn(
              "text-sm font-semibold",
              actionFeedback.kind === "error" ? "text-[#9b2c2c]" : "text-[#09645f]",
            )}
            role={actionFeedback.kind === "error" ? "alert" : "status"}
          >
            {actionFeedback.message}
          </p>
        )}
      </div>

      {/* Sales members have no overview page: their reminders sit above the inbox (S11b). */}
      {provider.kind === "company" && !canAssign && view !== "pipeline" && (
        <ProviderFollowUpReminders leadHref={buildDetailHref} provider={provider} slug="" />
      )}

      <LeadWorkspaceToolbar
        canAssign={canAssign}
        counts={counts}
        inboxHref={inboxHref}
        onClear={clearSearch}
        onSearchChange={setSearchDraft}
        searchDraft={searchDraft}
        selection={selection}
        showSubject={provider.kind === "company"}
      />

      {view === "pipeline" && statusFilter !== "spam" ? (
        <LeadPipelineView
          assignmentScope={assignmentScope}
          buildDetailHref={buildDetailHref}
          counts={counts?.counts}
          provider={provider}
          search={search}
          statusFilter={statusFilter}
          subject={subject}
        />
      ) : (
        <LeadInboxView
          assignmentScope={assignmentScope}
          buildDetailHref={buildDetailHref}
          provider={provider}
          search={search}
          statusFilter={statusFilter}
          subject={subject}
        />
      )}
    </div>
  );
}

function LeadWorkspaceToolbar({
  canAssign,
  counts,
  inboxHref,
  onClear,
  onSearchChange,
  searchDraft,
  selection,
  showSubject,
}: {
  canAssign: boolean;
  counts: LeadCounts | undefined;
  inboxHref: string;
  onClear: () => void;
  onSearchChange: (value: string) => void;
  searchDraft: string;
  selection: LeadRouteSelection;
  showSubject: boolean;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const router = useRouter();
  const searchId = useId();
  const filterId = useId();
  const scopeId = useId();
  const subjectId = useId();
  const searchInput = useRef<HTMLInputElement>(null);

  function viewHref(view: LeadView) {
    return leadRouteHref(inboxHref, { ...selection, view });
  }

  function filterHref(statusFilter: LeadStatusFilter) {
    return leadRouteHref(inboxHref, {
      ...selection,
      statusFilter,
      ...(statusFilter === "spam" ? { view: "inbox" as const } : {}),
    });
  }

  const filters = LEAD_STATUS_FILTERS.map((filter) => {
    const label = filter === "all" ? t("filterAll") : filter === "spam" ? t("spam.filter") : t(`status.${filter}`);
    const tally = filter === "all" ? counts?.total : filter === "spam" ? counts?.spam : counts?.counts[filter];
    const value = tally === undefined ? undefined : formatNumber(tally.count, locale);
    const count = value !== undefined && tally?.capped ? t("cappedCount", { count: value }) : value;
    return { filter, label, count };
  });

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-4 bg-[#f2f8f5] p-3 sm:p-4 lg:flex lg:items-end lg:justify-between">
        <div className="grid gap-2">
          <nav aria-label={t("views")} className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[#d7e6df] bg-[#e9f2ed] p-1 sm:w-fit">
            {viewOptions.map(({ value, label, Icon }) => {
              const active = selection.view === value;
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#09645f] sm:min-w-32 sm:px-4",
                    active ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/60",
                  )}
                  href={viewHref(value)}
                  key={value}
                  prefetch={false}
                  scroll={false}
                >
                  <Icon aria-hidden="true" className="shrink-0" size={16} />
                  {t(label)}
                </Link>
              );
            })}
          </nav>
          <CardDescription className="px-0.5">{t("subtitle")}</CardDescription>
        </div>

        <div className="grid min-w-0 gap-3 sm:flex sm:items-end lg:justify-end">
          {showSubject && (
            <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b] sm:w-44">
              <label htmlFor={subjectId}>{t("subject.label")}</label>
              <select
                className={cn(fieldClassName, "min-h-11 bg-white")}
                id={subjectId}
                onChange={(event) => {
                  const { value } = event.currentTarget;
                  router.push(leadRouteHref(inboxHref, {
                    ...(selection.assignmentScope === undefined ? {} : { assignmentScope: selection.assignmentScope }),
                    ...(isLeadSubject(value) ? { subject: value } : {}),
                    statusFilter: selection.statusFilter,
                    view: selection.view,
                  }), { scroll: false });
                }}
                value={selection.subject ?? "all"}
              >
                <option value="all">{t("subject.all")}</option>
                {LEAD_SUBJECTS.map((value) => <option key={value} value={value}>{t(`subject.${value}`)}</option>)}
              </select>
            </div>
          )}
          {selection.assignmentScope !== undefined && (canAssign ? (
            <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b] sm:w-36">
              <label htmlFor={scopeId}>{t("scope.label")}</label>
              <select
                className={cn(fieldClassName, "min-h-11 bg-white")}
                id={scopeId}
                onChange={(event) => {
                  const assignmentScope = event.currentTarget.value;
                  if (isLeadAssignmentScope(assignmentScope)) {
                    router.push(leadRouteHref(inboxHref, { ...selection, assignmentScope }), { scroll: false });
                  }
                }}
                value={selection.assignmentScope}
              >
                {LEAD_ASSIGNMENT_SCOPES.map((scope) => <option key={scope} value={scope}>{t(`scope.${scope}`)}</option>)}
              </select>
            </div>
          ) : (
            <p className="flex min-h-11 items-center text-sm font-semibold text-[#29464b]">{t("scope.mine")}</p>
          ))}
          <div className="grid min-w-0 gap-1.5 sm:flex-1 lg:w-64">
            <label className="text-sm font-semibold text-[#29464b]" htmlFor={searchId}>{t("searchLabel")}</label>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#50676b]" size={17} />
              <input
                autoComplete="off"
                className={cn(fieldClassName, "min-h-11 bg-white px-11 [&::-webkit-search-cancel-button]:appearance-none")}
                dir="auto"
                id={searchId}
                maxLength={160}
                onChange={(event) => onSearchChange(event.currentTarget.value)}
                placeholder={t("searchPlaceholder")}
                ref={searchInput}
                type="search"
                value={searchDraft}
              />
              {searchDraft && (
                <Button
                  aria-label={t("clearSearch")}
                  className="absolute inset-e-0 top-1/2 w-11 -translate-y-1/2 px-0"
                  onClick={() => {
                    onClear();
                    searchInput.current?.focus();
                  }}
                  variant="ghost"
                >
                  <X aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-1.5 border-t border-[#dce6e3] p-3 sm:px-4 lg:hidden">
        <label className="text-sm font-semibold text-[#29464b]" htmlFor={filterId}>{t("filterLabel")}</label>
        <select
          className={cn(fieldClassName, "min-h-11 bg-white")}
          id={filterId}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isLeadStatusFilter(value)) router.push(filterHref(value), { scroll: false });
          }}
          value={selection.statusFilter}
        >
          {filters.map(({ filter, label, count }) => (
            <option key={filter} value={filter}>
              {count === undefined ? label : label + " (" + count + ")"}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label={t("filterLabel")} className="hidden flex-wrap gap-1 border-t border-[#dce6e3] px-4 py-2.5 lg:flex">
        {filters.map(({ filter, label, count }) => {
          const active = filter === selection.statusFilter;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#09645f]",
                active ? "bg-[#e2f1eb] text-[#09645f]" : "text-[#345459] hover:bg-[#f4f8f7]",
              )}
              href={filterHref(filter)}
              key={filter}
              prefetch={false}
              scroll={false}
            >
              {label}
              {count !== undefined && (
                <span className="rounded-md bg-[#edf4f0] px-1.5 py-0.5 text-xs tabular-nums text-[#345459]">
                  <bdi>{count}</bdi>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </Card>
  );
}
