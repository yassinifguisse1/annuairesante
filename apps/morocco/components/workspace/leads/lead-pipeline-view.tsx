"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ChevronRight, GripVertical } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type PointerEvent, type RefObject } from "react";

import { LeadStageCardsSkeleton } from "@/components/loading/lead-skeletons";
import { Card, CardContent } from "@/components/ui/card";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { LeadAssigneeName } from "@/components/workspace/leads/lead-assignment";
import { LeadEquipmentBadge } from "@/components/workspace/leads/lead-equipment";
import { LeadFollowUpSummary } from "@/components/workspace/leads/lead-follow-up-summary";
import { LeadStatusBadge } from "@/components/workspace/leads/lead-status-badge";
import { LeadStatusControl } from "@/components/workspace/leads/lead-status-control";
import { useLeadStatusUpdate } from "@/components/workspace/leads/use-lead-status-update";
import { useProviderLeadPage } from "@/components/workspace/leads/use-provider-lead-page";
import { useWorkspaceTablePages } from "@/components/workspace/use-workspace-table-pages";
import { countryConfig } from "@/config/country";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import { LEAD_STATUS_KEYS, type LeadAssignmentScope, type LeadStatusFilter, type LeadSubject } from "@/domain/lead-display";
import { formatDate, formatNumber } from "@/i18n/format";
import { getLocaleDirection } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const PIPELINE_PAGE_SIZE = 6;
type StageCount = { count: number; capped: boolean };
type DraggedLead = Pick<LeadDto, "id" | "status" | "contactName" | "message">;

// The status menu provides keyboard access. Announce the saved result for both inputs.
const pointerAccessibility = {
  restoreFocus: false,
  announcements: {
    onDragStart: () => undefined,
    onDragOver: () => undefined,
    onDragEnd: () => undefined,
    onDragCancel: () => undefined,
  },
};

// dnd-kit's horizontal auto-scroll assumes a nonnegative scrollLeft.
function useRtlBoardAutoScroll(board: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = board.current;
    if (!enabled || !element || element.scrollWidth <= element.clientWidth) return;

    let direction = 0;
    let timer: number | undefined;
    const trackPointer = (event: globalThis.PointerEvent) => {
      const { bottom, left, right, top } = element.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      let nextDirection = 0;
      if (x >= left && x <= right && y >= top && y <= bottom) {
        if (x < left + 40) nextDirection = -1;
        else if (x > right - 40) nextDirection = 1;
      }
      if (nextDirection === direction) return;
      window.clearInterval(timer);
      direction = nextDirection;
      if (direction) timer = window.setInterval(() => element.scrollBy(direction * 12, 0), 16);
    };

    window.addEventListener("pointermove", trackPointer, { passive: true });
    return () => {
      window.removeEventListener("pointermove", trackPointer);
      window.clearInterval(timer);
    };
  }, [board, enabled]);
}

export function LeadPipelineView({
  assignmentScope,
  buildDetailHref,
  counts,
  provider,
  search,
  statusFilter,
  subject,
}: {
  assignmentScope: LeadAssignmentScope | undefined;
  buildDetailHref: (leadId: string) => string;
  counts: Readonly<Record<LeadStatus, StageCount>> | undefined;
  provider: LeadProviderRef;
  search: string | undefined;
  statusFilter: Exclude<LeadStatusFilter, "spam">;
  subject: LeadSubject | undefined;
}) {
  const t = useTranslations("leadsInbox");
  const rtl = getLocaleDirection(useLocale()) === "rtl";
  const dndId = useId();
  const board = useRef<HTMLElement>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const updateStatus = useLeadStatusUpdate(provider);
  const [announcement, setAnnouncement] = useState("");
  const [activeLead, setActiveLead] = useState<DraggedLead | null>(null);
  const [movingLeadId, setMovingLeadId] = useState<LeadDto["id"] | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const moveMessage = movingLeadId ? t("savingStatus") : announcement;
  const allStages = statusFilter === "all";
  const stages = allStages ? LEAD_STATUS_KEYS : [statusFilter];
  useRtlBoardAutoScroll(board, rtl && activeLead !== null);

  const detectStage: CollisionDetection = (args) => {
    const pointer = args.pointerCoordinates;
    const bounds = board.current?.getBoundingClientRect();
    if (!pointer || !bounds || pointer.x < bounds.left || pointer.x > bounds.right) return [];
    return pointerWithin(args);
  };

  function announceMove(name: string, status: LeadStatus) {
    setAnnouncement(t("statusMoved", { name, status: t(`status.${status}`) }));
  }

  function startDrag({ active }: DragStartEvent) {
    const lead = active.data.current?.lead as DraggedLead | undefined;
    setAnnouncement("");
    setDropError(null);
    setActiveLead(lead ?? null);
  }

  async function dropLead({ over }: DragEndEvent) {
    setActiveLead(null);
    const status = LEAD_STATUS_KEYS.find((stage) => stage === over?.id);
    if (!allStages || movingLeadId || !activeLead || !status || status === activeLead.status) return;

    setMovingLeadId(activeLead.id);
    setAnnouncement("");
    const failure = await updateStatus(activeLead, status);
    setMovingLeadId(null);
    if (failure) {
      setDropError(failure);
      return;
    }
    announceMove(activeLead.contactName, status);
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <output className={cn("mb-2 text-sm text-[#09645f]", !moveMessage && "sr-only")}>{moveMessage}</output>
      {allStages && !moveMessage && <p className="mb-2 text-sm text-[#50676b]">{t("pipelineDragHint")}</p>}
      {dropError && <p className="mb-2 text-sm text-[#942529]" role="alert">{dropError}</p>}
      <DndContext
        accessibility={pointerAccessibility}
        autoScroll={{ canScroll: (element) => !rtl || element !== board.current }}
        collisionDetection={detectStage}
        id={dndId}
        onDragCancel={() => setActiveLead(null)}
        onDragEnd={dropLead}
        onDragStart={startDrag}
        sensors={sensors}
      >
        <section
          aria-label={t("pipelineLabel")}
          className={cn(
            "grid min-h-0 min-w-0 gap-3 rounded-lg pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09645f] sm:h-[min(60dvh,36rem)] min-[960px]:h-auto min-[960px]:flex-1",
            allStages && "sm:grid-flow-col sm:auto-cols-[minmax(12.75rem,1fr)] sm:overflow-x-auto sm:overflow-y-hidden sm:overscroll-x-contain",
            allStages && !activeLead && "sm:snap-x",
          )}
          ref={board}
          tabIndex={allStages ? 0 : undefined}
        >
          {stages.map((stage) => (
            <LeadPipelineStage
              assignmentScope={assignmentScope}
              buildDetailHref={buildDetailHref}
              count={counts?.[stage]}
              dragSource={activeLead?.status}
              expanded={!allStages}
              key={stage}
              movingLeadId={movingLeadId}
              onMove={announceMove}
              provider={provider}
              search={search}
              stage={stage}
              subject={subject}
            />
          ))}
        </section>
        <DragOverlay dropAnimation={null}>
          {activeLead && (
            <Card aria-hidden="true" className="cursor-grabbing rounded-lg border-[#09645f] shadow-lg">
              <CardContent className="grid gap-2 px-3 py-3">
                <bdi className="line-clamp-2 font-semibold wrap-anywhere text-[#174940]">{activeLead.contactName}</bdi>
                <p className="line-clamp-2 text-sm wrap-anywhere text-[#50676b]" dir="auto">{activeLead.message}</p>
              </CardContent>
            </Card>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function LeadPipelineStage({
  assignmentScope,
  buildDetailHref,
  count,
  dragSource,
  expanded,
  movingLeadId,
  onMove,
  provider,
  search,
  stage,
  subject,
}: {
  assignmentScope: LeadAssignmentScope | undefined;
  buildDetailHref: (leadId: string) => string;
  count: StageCount | undefined;
  dragSource: LeadStatus | undefined;
  expanded: boolean;
  movingLeadId: LeadDto["id"] | null;
  onMove: (name: string, status: LeadStatus) => void;
  provider: LeadProviderRef;
  search: string | undefined;
  stage: LeadStatus;
  subject: LeadSubject | undefined;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { isOver, setNodeRef } = useDroppable({ id: stage, disabled: expanded });
  const { leads, onLoadMore, paginationStatus } = useProviderLeadPage(provider, stage, search, PIPELINE_PAGE_SIZE, assignmentScope, subject);
  const { rows, pagination } = useWorkspaceTablePages(
    { results: leads, status: paginationStatus, loadMore: onLoadMore },
    PIPELINE_PAGE_SIZE,
    JSON.stringify([search, assignmentScope, subject]),
  );
  const loading = paginationStatus === "LoadingFirstPage";
  const countLabel = count === undefined ? undefined : formatNumber(count.count, locale);
  const page = pagination.page;

  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [assignmentScope, page, search, subject]);

  function handleMove(name: string, status: LeadStatus) {
    onMove(name, status);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    });
  }

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex min-h-0 min-w-0 snap-start flex-col rounded-xl border border-[#dce6e3] bg-[#f2f7f4]",
        isOver && dragSource !== stage && "border-[#09645f] bg-[#e2f1eb] ring-1 ring-inset ring-[#09645f]",
      )}
      ref={setNodeRef}
    >
      <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#dce6e3] px-3 py-3">
        <h2
          className="rounded-full focus:outline-2 focus:outline-offset-2 focus:outline-[#09645f]"
          id={headingId}
          ref={heading}
          tabIndex={-1}
        >
          <LeadStatusBadge status={stage} />
        </h2>
        {countLabel !== undefined && (
          <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold tabular-nums text-[#345459]">
            <bdi>{count?.capped ? t("cappedCount", { count: countLabel }) : countLabel}</bdi>
          </span>
        )}
      </div>

      <div
        aria-busy={loading || pagination.loading || undefined}
        aria-labelledby={headingId}
        className="min-h-0 max-h-[min(55dvh,24rem)] min-w-0 flex-1 overflow-y-auto p-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09645f] sm:max-h-none sm:overscroll-y-contain"
        ref={list}
        role="group"
        tabIndex={rows.length > 0 ? 0 : undefined}
      >
        {loading ? (
          <>
            <span className="sr-only" role="status">{t("loading")}</span>
            <div aria-hidden="true"><LeadStageCardsSkeleton /></div>
          </>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#bed1c8] px-3 py-5 text-center text-sm text-[#50676b]">
            {t("emptyStage")}
          </p>
        ) : (
          <ul className={cn("grid min-w-0 gap-2", expanded && "md:grid-cols-2 lg:grid-cols-3")}>
            {rows.map((lead) => (
              <li key={lead.id} className="min-w-0">
                <PipelineLeadCard
                  dragEnabled={!expanded}
                  href={buildDetailHref(lead.id)}
                  lead={lead}
                  movingLeadId={movingLeadId}
                  onUpdated={(status) => handleMove(lead.contactName, status)}
                  provider={provider}
                  showAssignee={assignmentScope !== undefined}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {(page > 1 || pagination.next || pagination.loading) && (
        <div className="shrink-0 border-t border-[#dce6e3] px-2.5 py-2">
          <AdminTablePagination {...pagination} compact />
        </div>
      )}
    </section>
  );
}

function PipelineLeadCard({
  dragEnabled,
  href,
  lead,
  movingLeadId,
  onUpdated,
  provider,
  showAssignee,
}: {
  dragEnabled: boolean;
  href: string;
  lead: LeadDto;
  movingLeadId: LeadDto["id"] | null;
  onUpdated: (status: LeadStatus) => void;
  provider: LeadProviderRef;
  showAssignee: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("leadsInbox");
  const movePending = movingLeadId === lead.id;
  const { isDragging, listeners, setNodeRef } = useDraggable({
    id: lead.id,
    data: { lead },
    disabled: !dragEnabled || movingLeadId !== null,
  });

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || event.target.closest("select, button, label")) return;
    if (event.pointerType !== "mouse" && !event.target.closest("[data-drag-handle]")) return;
    listeners?.onPointerDown?.(event);
  }

  return (
    <Card
      className={cn("h-full rounded-lg", dragEnabled && "cursor-grab", isDragging && "opacity-40", movePending && "cursor-wait")}
      onPointerDown={dragEnabled ? startDrag : undefined}
      ref={setNodeRef}
    >
      <CardContent className="grid min-w-0 gap-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1">
          {dragEnabled && (
            <span aria-hidden="true" className="grid size-11 shrink-0 touch-none place-items-center rounded-md text-[#50676b] hover:bg-[#edf4f0]" data-drag-handle="">
              <GripVertical size={18} />
            </span>
          )}
          <Link
            className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-md font-semibold text-[#174940] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
            draggable={dragEnabled ? false : undefined}
            href={href}
            prefetch={false}
          >
            <bdi className="line-clamp-2 min-w-0 wrap-anywhere">{lead.contactName}</bdi>
            <ChevronRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
          </Link>
        </div>
        <p className="line-clamp-2 min-w-0 text-sm leading-relaxed wrap-anywhere text-[#50676b]" dir="auto">{lead.message}</p>
        <LeadEquipmentBadge lead={lead} />
        <time
          className="text-xs tabular-nums text-[#50676b]"
          dateTime={new Date(lead.createdAt).toISOString()}
          title={t("received")}
        >
          <bdi>{formatDate(lead.createdAt, locale, { dateStyle: "medium", timeZone: countryConfig.timeZone })}</bdi>
        </time>
        {showAssignee && (
          <p className="text-xs leading-relaxed text-[#50676b]">
            <span className="font-semibold">{t("assignment.assignee")}</span>{" · "}
            <LeadAssigneeName assignment={lead.assignment} />
          </p>
        )}
        {lead.nextFollowUp && <LeadFollowUpSummary className="rounded-md bg-[#f2f7f4] p-2" followUp={lead.nextFollowUp} />}
        <div className="border-t border-[#e4ede8] pt-2">
          <LeadStatusControl compact disabled={movePending} lead={lead} onUpdated={onUpdated} provider={provider} />
        </div>
      </CardContent>
    </Card>
  );
}
