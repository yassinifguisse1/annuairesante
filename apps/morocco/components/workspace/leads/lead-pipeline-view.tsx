"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { ArrowRight, GripVertical, LoaderCircle, Rows3 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type DragEvent, useCallback, useEffect, useMemo, useState } from "react";

import { SelectField } from "@/components/ui/select";
import type { LeadStatusTarget } from "@/components/workspace/leads/lead-status-control";
import { LeadViewNav } from "@/components/workspace/leads/lead-view-nav";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { CompanyLeadDto, LeadDto } from "@/convex/leads/validators";
import {
  LEAD_STATUS_KEYS,
  type LeadStatusKey,
  leadSourceLabelKey,
  leadStatusLabelKey,
} from "@/domain/lead-display";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { isLeadStaleError } from "@/lib/lead-errors";
import { cn } from "@/lib/utils";

const COLUMN_PAGE_SIZE = 12;
type PipelineLead = LeadDto | CompanyLeadDto;
type OptimisticMove = {
  lead: PipelineLead;
  fromStatus: LeadStatusKey;
  toStatus: LeadStatusKey;
  phase: "submitting" | "settling";
};
export type PipelineMoveState = Record<string, OptimisticMove>;
type ColumnSnapshots = Record<LeadStatusKey, readonly string[]>;

function emptyColumnSnapshots(): ColumnSnapshots {
  return Object.fromEntries(
    LEAD_STATUS_KEYS.map((status) => [status, [] as readonly string[]]),
  ) as unknown as ColumnSnapshots;
}

export function shouldMovePipelineLead(
  currentStatus: LeadStatusKey,
  nextStatus: LeadStatusKey,
  pending: boolean,
): boolean {
  return !pending && currentStatus !== nextStatus;
}

export function startOptimisticPipelineMove(
  current: PipelineMoveState,
  lead: PipelineLead,
  toStatus: LeadStatusKey,
): PipelineMoveState {
  return {
    ...current,
    [lead.id]: {
      lead,
      fromStatus: lead.status as LeadStatusKey,
      toStatus,
      phase: "submitting",
    },
  };
}

export function settleOptimisticPipelineMove(
  current: PipelineMoveState,
  leadId: string,
): PipelineMoveState {
  const move = current[leadId];
  return move
    ? { ...current, [leadId]: { ...move, phase: "settling" } }
    : current;
}

export function rollbackOptimisticPipelineMove(
  current: PipelineMoveState,
  leadId: string,
): PipelineMoveState {
  if (current[leadId] === undefined) return current;
  const next = { ...current };
  delete next[leadId];
  return next;
}

export type LeadPipelineTarget = LeadStatusTarget;

export function LeadPipelineView({
  target,
  providerName,
  inboxHref,
  pipelineHref,
  buildDetailHref,
  heading,
  showAssignment = false,
}: {
  target: LeadPipelineTarget;
  providerName: string;
  inboxHref: string;
  pipelineHref: string;
  buildDetailHref: (leadId: string) => string;
  heading?: string;
  showAssignment?: boolean;
}) {
  const t = useTranslations("leadsInbox");
  const updateProfessional = useMutation(api.leads.mutations.updateProfessionalLeadStatus);
  const updateCompany = useMutation(api.leads.mutations.updateCompanyLeadStatus);
  const [moves, setMoves] = useState<PipelineMoveState>({});
  const [snapshots, setSnapshots] = useState<ColumnSnapshots>(emptyColumnSnapshots);
  const [activeLead, setActiveLead] = useState<PipelineLead | null>(null);
  const [overStatus, setOverStatus] = useState<LeadStatusKey | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const reportSnapshot = useCallback((status: LeadStatusKey, ids: readonly string[]) => {
    setSnapshots((current) => {
      const previous = current[status];
      if (previous.length === ids.length && previous.every((id, index) => id === ids[index])) return current;
      return { ...current, [status]: ids };
    });
  }, []);

  const effectiveMoves = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(moves).filter(
          ([id, move]) =>
            move.phase !== "settling" || snapshots[move.fromStatus].includes(id),
        ),
      ) as PipelineMoveState,
    [moves, snapshots],
  );

  const moveLead = useCallback(async (lead: PipelineLead, nextStatus: LeadStatusKey) => {
    const currentStatus = lead.status as LeadStatusKey;
    if (!shouldMovePipelineLead(currentStatus, nextStatus, Boolean(effectiveMoves[lead.id]))) return;

    setAnnouncement(t("movingLead", { name: lead.contactName, status: t(leadStatusLabelKey(nextStatus) as never) }));
    setMoves((current) => startOptimisticPipelineMove(current, lead, nextStatus));
    try {
      if (target.type === "professional") {
        await updateProfessional({ professionalId: target.professionalId, leadId: lead.id, newStatus: nextStatus, expectedUpdatedAt: lead.updatedAt });
      } else {
        await updateCompany({ companyId: target.companyId, leadId: lead.id, newStatus: nextStatus, expectedUpdatedAt: lead.updatedAt });
      }
      setMoves((current) => settleOptimisticPipelineMove(current, lead.id));
      setAnnouncement(t("movedLead", { name: lead.contactName, status: t(leadStatusLabelKey(nextStatus) as never) }));
    } catch (error) {
      setMoves((current) => rollbackOptimisticPipelineMove(current, lead.id));
      setAnnouncement(isLeadStaleError(error) ? t("conflict") : t("updateError"));
    }
  }, [effectiveMoves, t, target, updateCompany, updateProfessional]);

  const loadedCount = useMemo(
    () => LEAD_STATUS_KEYS.reduce((total, status) => total + snapshots[status].length, 0),
    [snapshots],
  );

  function beginDrag(event: DragEvent<HTMLButtonElement>, lead: PipelineLead) {
    if (effectiveMoves[lead.id]) return event.preventDefault();
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", lead.id);
    setActiveLead(lead);
    setAnnouncement(t("dragStarted", { name: lead.contactName }));
  }
  function finishDrag() {
    setActiveLead(null);
    setOverStatus(null);
  }
  function dropOn(status: LeadStatusKey) {
    const lead = activeLead;
    finishDrag();
    if (lead) void moveLead(lead, status);
  }

  return (
    <div className="grid w-full min-w-0 gap-5">
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.64rem] font-[760] tracking-[0.12em] text-[#087f78] uppercase">{providerName}</p>
          <h1 className="mt-1 text-balance font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.65rem,4vw,2.2rem)] font-[650] tracking-[-0.04em] text-[#171d1f]">
            {heading ?? t("pipelineHeading")}
          </h1>
          <p className="mt-1 max-w-[44rem] text-sm leading-6 text-[#60777b]">{t("pipelineSubtitle")}</p>
        </div>
        <LeadViewNav active="pipeline" inboxHref={inboxHref} pipelineHref={pipelineHref} />
      </header>

      <div className="flex items-center gap-2 text-xs font-[650] text-[#60777b]">
        <Rows3 aria-hidden="true" size={15} />
        <span>{t("loadedCount", { count: loadedCount })}</span>
      </div>
      <p aria-live="polite" className="sr-only" role="status">{announcement}</p>

      <section aria-label={t("pipelineBoardLabel")} className="min-w-0">
        <div className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-4 [scrollbar-width:thin] min-[760px]:mx-0 min-[760px]:px-0">
          {LEAD_STATUS_KEYS.map((status) => (
            <LeadPipelineColumn
              activeLead={activeLead}
              buildDetailHref={buildDetailHref}
              key={status}
              moves={effectiveMoves}
              onDragEnd={finishDrag}
              onDragStart={beginDrag}
              onDrop={dropOn}
              onMove={moveLead}
              onOverStatus={setOverStatus}
              onSnapshot={reportSnapshot}
              over={overStatus === status}
              showAssignment={showAssignment}
              status={status}
              target={target}
            />
          ))}
        </div>
      </section>

      {activeLead ? (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-[#087f7840] bg-white px-3 py-2 text-sm font-[720] text-[#29464b] shadow-[0_12px_32px_rgba(35,65,67,0.18)]" data-lead-drag-overlay="true">
          <GripVertical size={16} /><span className="truncate">{activeLead.contactName}</span>
        </div>
      ) : null}
    </div>
  );
}

function LeadPipelineColumn({
  target, status, buildDetailHref, showAssignment, moves, activeLead, over,
  onMove, onSnapshot, onDragStart, onDragEnd, onOverStatus, onDrop,
}: {
  target: LeadPipelineTarget;
  status: LeadStatusKey;
  buildDetailHref: (leadId: string) => string;
  showAssignment: boolean;
  moves: PipelineMoveState;
  activeLead: PipelineLead | null;
  over: boolean;
  onMove: (lead: PipelineLead, status: LeadStatusKey) => Promise<void>;
  onSnapshot: (status: LeadStatusKey, ids: readonly string[]) => void;
  onDragStart: (event: DragEvent<HTMLButtonElement>, lead: PipelineLead) => void;
  onDragEnd: () => void;
  onOverStatus: (status: LeadStatusKey | null) => void;
  onDrop: (status: LeadStatusKey) => void;
}) {
  const t = useTranslations("leadsInbox");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const professional = usePaginatedQuery(
    api.leads.queries.listProfessionalLeads,
    target.type === "professional" ? { professionalId: target.professionalId, locale, status } : "skip",
    { initialNumItems: COLUMN_PAGE_SIZE },
  );
  const company = usePaginatedQuery(
    api.leads.queries.listCompanyLeads,
    target.type === "company" ? { companyId: target.companyId, locale, status } : "skip",
    { initialNumItems: COLUMN_PAGE_SIZE },
  );
  const page = target.type === "professional" ? professional : company;
  const rawIds = useMemo(() => page.results.map((lead) => lead.id), [page.results]);
  useEffect(() => onSnapshot(status, rawIds), [onSnapshot, rawIds, status]);

  const visibleLeads = useMemo(() => {
    const rows = page.results.filter((lead) => {
      const move = moves[lead.id];
      return move === undefined || move.toStatus === status;
    });
    const present = new Set(rows.map((lead) => lead.id));
    for (const move of Object.values(moves)) {
      if (move.toStatus === status && !present.has(move.lead.id)) rows.unshift(move.lead);
    }
    return rows;
  }, [moves, page.results, status]);
  const canDrop = activeLead !== null && activeLead.status !== status;

  return (
    <section
      aria-label={t("pipelineColumnLabel", { status: t(leadStatusLabelKey(status) as never), count: visibleLeads.length })}
      className={cn(
        "flex w-[17.5rem] shrink-0 snap-start flex-col rounded-xl border bg-[#f7faf8] p-2.5 transition-[border-color,background-color,box-shadow] motion-reduce:transition-none sm:w-[18.5rem]",
        over && canDrop ? "border-[#087f78] bg-[#edf9f5] shadow-[inset_0_0_0_2px_rgba(8,127,120,0.09)]" : "border-[#142d3214]",
      )}
      data-lead-column={status}
      onDragEnter={() => { if (canDrop) onOverStatus(status); }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onOverStatus(null); }}
      onDragOver={(event) => {
        if (!canDrop) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        onOverStatus(status);
      }}
      onDrop={(event) => { event.preventDefault(); onDrop(status); }}
    >
      <header className="flex min-h-10 items-center justify-between gap-3 px-1.5">
        <h2 className="text-sm font-[760] text-[#1b3034]">{t(leadStatusLabelKey(status) as never)}</h2>
        <span className="inline-grid min-w-6 place-items-center rounded-md bg-white px-1.5 py-1 text-[0.68rem] font-[760] tabular-nums text-[#60777b] shadow-[0_0_0_1px_rgba(20,45,50,0.08)]">{visibleLeads.length}</span>
      </header>

      <div className="mt-1 min-h-24 flex-1 rounded-lg">
        {page.status === "LoadingFirstPage" ? <PipelineSkeleton /> : visibleLeads.length === 0 ? (
          <div className="grid min-h-24 place-items-center rounded-lg border border-dashed border-[#142d3220] bg-white/70 px-3 text-center text-xs text-[#6b8185]">
            {over && canDrop ? t("dropHere") : t("columnEmpty")}
          </div>
        ) : (
          <ul className="grid list-none gap-2 p-0">
            {visibleLeads.map((lead) => (
              <li key={lead.id}>
                <PipelineCard
                  buildDetailHref={buildDetailHref}
                  displayStatus={status}
                  lead={lead}
                  locale={locale}
                  onDragEnd={onDragEnd}
                  onDragStart={onDragStart}
                  onMove={onMove}
                  pending={Boolean(moves[lead.id])}
                  showAssignment={showAssignment}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {page.status === "CanLoadMore" || page.status === "LoadingMore" ? (
        <button aria-busy={page.status === "LoadingMore" || undefined} className={`${secondaryButtonClassName} mt-2 w-full`} disabled={page.status === "LoadingMore"} onClick={() => page.loadMore(COLUMN_PAGE_SIZE)} type="button">
          {page.status === "LoadingMore" ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={15} /> : null}
          {page.status === "LoadingMore" ? t("loadingMore") : t("loadMore")}
        </button>
      ) : null}
    </section>
  );
}

function PipelineCard({
  lead, displayStatus, locale, buildDetailHref, showAssignment, pending,
  onMove, onDragStart, onDragEnd,
}: {
  lead: PipelineLead;
  displayStatus: LeadStatusKey;
  locale: string;
  buildDetailHref: (leadId: string) => string;
  showAssignment: boolean;
  pending: boolean;
  onMove: (lead: PipelineLead, status: LeadStatusKey) => Promise<void>;
  onDragStart: (event: DragEvent<HTMLButtonElement>, lead: PipelineLead) => void;
  onDragEnd: () => void;
}) {
  const t = useTranslations("leadsInbox");
  const contact = lead.contactEmail ?? lead.contactPhone;
  return (
    <article aria-busy={pending || undefined} className={cn("group min-w-0 rounded-lg border border-[#142d3214] bg-white p-3 shadow-[0_1px_2px_rgba(35,65,67,0.05)] transition-[border-color,box-shadow,opacity] hover:border-[#087f7838] hover:shadow-[0_4px_12px_rgba(35,65,67,0.08)] motion-reduce:transition-none", pending && "opacity-65")} data-lead-card={lead.id}>
      <div className="flex min-w-0 items-start gap-2">
        <button
          aria-label={t("dragHandle", { name: lead.contactName })}
          className="-ms-1 inline-grid size-11 shrink-0 cursor-grab touch-manipulation place-items-center rounded-md text-[#789095] hover:bg-[#eef6f3] hover:text-[#087f78] active:cursor-grabbing active:scale-[0.96] focus-visible:outline-3 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={pending}
          draggable={!pending}
          onDragEnd={onDragEnd}
          onDragStart={(event) => onDragStart(event, lead)}
          title={t("dragHandle", { name: lead.contactName })}
          type="button"
        >
          <GripVertical aria-hidden="true" size={17} />
        </button>
        <div className="min-w-0 flex-1 pt-1">
          <Link className="block truncate rounded-sm text-sm font-[740] text-[#1b3034] no-underline hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]" dir="auto" href={buildDetailHref(lead.id)}>{lead.contactName}</Link>
          {contact ? <p className="mt-0.5 truncate text-[0.7rem] text-[#6b8185]" dir="auto">{contact}</p> : null}
        </div>
      </div>
      <p className="mt-2.5 line-clamp-2 break-words text-[0.8rem] leading-5 text-[#405b60]" dir="auto">{lead.message}</p>
      <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[0.68rem] text-[#6b8185]">
        <span className="truncate">{t(leadSourceLabelKey(lead.source) as never)}</span><span aria-hidden="true">·</span>
        <time className="shrink-0 tabular-nums" dateTime={new Date(lead.createdAt).toISOString()}>{formatDate(lead.createdAt, locale, { day: "numeric", month: "short", timeZone: "Africa/Casablanca" })}</time>
      </p>
      {showAssignment && "assignment" in lead ? <PipelineAssignmentSummary assignment={lead.assignment} /> : null}
      <div className="mt-2.5 flex items-center gap-2 border-t border-[#142d3210] pt-2.5">
        <SelectField
          aria-label={t("moveLeadTo", { name: lead.contactName })}
          className="min-h-11 rounded-md border border-[#142d321c] bg-[#fbfcfb] px-2.5 text-xs hover:border-[#087f7859] focus-visible:ring-3 focus-visible:ring-[#087f7820]"
          contentClassName="min-w-[12rem] rounded-xl"
          disabled={pending}
          onValueChange={(value) => void onMove(lead, value as LeadStatusKey)}
          options={LEAD_STATUS_KEYS.map((status) => ({ value: status, label: t(leadStatusLabelKey(status) as never) }))}
          value={displayStatus}
        />
        <ArrowRight aria-hidden="true" className="shrink-0 text-[#87a0a4] rtl:-scale-x-100" size={14} />
      </div>
    </article>
  );
}

function PipelineAssignmentSummary({ assignment }: { assignment: CompanyLeadDto["assignment"] }) {
  const t = useTranslations("leadsInbox");
  const provider = useTranslations("provider");
  return (
    <p className="mt-2 truncate text-[0.7rem] font-[650] text-[#48666b]">
      {assignment === null ? t("unassigned") : t("assignedTo", { name: assignment.assignee.displayName, role: provider(`role.${assignment.assignee.role}`) })}
    </p>
  );
}

function PipelineSkeleton() {
  const t = useTranslations("leadsInbox");
  return (
    <div aria-busy="true" aria-live="polite" className="grid gap-2" role="status">
      <span className="sr-only">{t("loading")}</span>
      {Array.from({ length: 3 }, (_, index) => <span className="block h-28 animate-pulse rounded-lg bg-[#e9efed] motion-reduce:animate-none" key={index} />)}
    </div>
  );
}
