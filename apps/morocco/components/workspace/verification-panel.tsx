"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useQuery } from "convex/react";
import { Archive, ChevronDown, Clock3, History, LockKeyhole, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { VerificationPanelSkeleton } from "@/components/loading/account-skeletons";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import {
  OwnerVerificationForm,
  VerificationEvidenceList,
  WithdrawVerificationRequest,
  type VerificationData,
  type VerificationRequest,
  type VerificationTarget,
} from "@/components/workspace/verification-request-form";
import { WorkspaceDataTable, workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  CompanyMemberRole,
  ProfessionalMemberRole,
} from "@/domain/provider-team-permissions";
import type { ListingVerificationStatus, VerificationRequestStatus } from "@/domain/verification";
import { formatDate } from "@/i18n/format";
import { cn } from "@/lib/utils";

const requestColumn = createColumnHelper<VerificationRequest>();
const historyColumnClasses = {
  requestedLevel: "w-full sm:w-[46%]",
  status: "sm:w-[26%]",
  updatedAt: "hidden whitespace-nowrap sm:table-cell sm:w-[18%]",
  actions: "w-px text-end",
};
const requestStatusClasses: Record<VerificationRequestStatus, string> = {
  draft: "border-transparent bg-[#edf3f1] text-[#345459]",
  pending_review: "border-transparent bg-[#eef6ff] text-[#1d4f91]",
  needs_more_information: "border-transparent bg-[#fff1dc] text-[#805020]",
  approved: "border-transparent bg-[#e2f1eb] text-[#0f6b54]",
  rejected: "border-transparent bg-[#fdecec] text-[#9b2c2c]",
  withdrawn: "border-transparent bg-[#edf3f1] text-[#345459]",
};

export function ProfessionalVerificationPanel({
  professionalId,
  membershipRole,
  verificationStatus,
}: {
  professionalId: Id<"professionals">;
  membershipRole: ProfessionalMemberRole | null;
  verificationStatus: ListingVerificationStatus;
}) {
  const data = useQuery(
    api.verification.queries.getMyProfessionalVerification,
    membershipRole !== null ? { professionalId } : "skip",
  );
  return (
    <VerificationPanel
      data={data}
      fallbackStatus={verificationStatus}
      loading={data === undefined && membershipRole !== null}
      target={{ kind: "professional", professionalId }}
    />
  );
}

export function CompanyVerificationPanel({
  companyId,
  membershipRole,
  verificationStatus,
}: {
  companyId: Id<"companies">;
  membershipRole: CompanyMemberRole | null;
  verificationStatus: ListingVerificationStatus;
}) {
  const data = useQuery(
    api.verification.queries.getMyCompanyVerification,
    membershipRole !== null ? { companyId } : "skip",
  );
  return (
    <VerificationPanel
      data={data}
      fallbackStatus={verificationStatus}
      loading={data === undefined && membershipRole !== null}
      target={{ kind: "company", companyId }}
    />
  );
}

function VerificationPanel({ data, fallbackStatus, loading, target }: {
  data: VerificationData | undefined;
  fallbackStatus: ListingVerificationStatus;
  loading: boolean;
  target: VerificationTarget;
}) {
  const t = useTranslations("verification");
  const listingStatus = data?.verificationStatus ?? fallbackStatus;
  const open = data?.requests.find((request) =>
    request.status === "draft" || request.status === "pending_review" || request.status === "needs_more_information"
  );
  const isOwner = data?.isOwner === true;
  const isArchived = data?.isArchived === true;
  const verified = listingStatus === "professional_verified" || listingStatus === "company_verified";
  const pending = open?.status === "pending_review";
  const canEdit = isOwner && !isArchived && !verified && !pending;
  const history = data?.requests.filter((request) => request !== open) ?? [];

  return (
    <div className="@container grid min-w-0 gap-5">
      <Card className="border-[#153b3a] bg-[#153b3a] text-white">
        <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#ffffff26] bg-[#ffffff12] text-[#ade5cd]">
            <ShieldCheck aria-hidden="true" className="size-6" />
          </span>
          <div className="min-w-0 flex-1 basis-44">
            <CardTitle className="text-[1.05rem]">{t("workspace.listingStatus")}</CardTitle>
            <CardDescription className="text-[#d0e5df]">{t(`listingStatusHelp.${listingStatus}`)}</CardDescription>
          </div>
          <Badge className={cn("min-h-7 border-[#ffffff35] text-white", verified && "border-transparent bg-[#c7f3dc] text-[#153b3a]")}>
            <span aria-hidden="true" className={cn("size-1.5 rounded-full bg-[#c0d0cb]", verified && "bg-[#086d64]")} />
            {t(`listingStatus.${listingStatus}`)}
          </Badge>
        </CardContent>
      </Card>

      <div aria-live="polite" className="sr-only">
        {pending ? t("workspace.pendingTitle") : null}
      </div>

      {loading ? (
        <VerificationPanelSkeleton />
      ) : null}

      {canEdit ? (
        <OwnerVerificationForm
          key={open?.status === "needs_more_information" ? open.requestId : "draft"}
          listingStatus={listingStatus}
          openRequest={open}
          target={target}
        />
      ) : null}

      {!loading && isArchived ? (
        <Card>
          <CardContent className="flex items-start gap-3">
            <span className={overviewIconClass}><Archive aria-hidden="true" size={18} /></span>
            <div className="grid gap-1">
              <CardTitle>{t("workspace.archivedTitle")}</CardTitle>
              <CardDescription>{t("workspace.archivedNotice")}</CardDescription>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {open && !canEdit ? (
        <ActiveVerificationRequest canWithdraw={isOwner && !isArchived} kind={target.kind} request={open} />
      ) : null}

      {!loading && !isOwner ? (
        <Card>
          <CardContent className="flex items-start gap-3">
            <span className={overviewIconClass}><LockKeyhole aria-hidden="true" size={18} /></span>
            <div className="grid gap-1">
              <CardTitle>{t("workspace.ownerOnlyTitle")}</CardTitle>
              <CardDescription>{t("ownerOnly")}</CardDescription>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {data ? <VerificationHistory kind={target.kind} requests={history} /> : null}
    </div>
  );
}

function ActiveVerificationRequest({ canWithdraw, kind, request }: Readonly<{
  canWithdraw: boolean;
  kind: VerificationTarget["kind"];
  request: VerificationRequest;
}>) {
  const t = useTranslations("verification");
  const pending = request.status === "pending_review";

  return (
    <Card>
      <CardHeader className="flex items-start gap-3">
        <span className={overviewIconClass}><Clock3 aria-hidden="true" size={18} /></span>
        <div className="grid gap-1">
          <CardTitle>{t(pending ? "workspace.pendingTitle" : "activeRequest")}</CardTitle>
          {pending ? <CardDescription>{t("workspace.pendingHelp")}</CardDescription> : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-3">
        <RequestDetails kind={kind} request={request} />
        {canWithdraw ? (
          <div className="justify-self-start"><WithdrawVerificationRequest kind={kind} requestId={request.requestId} /></div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function RequestStatusBadge({ status }: { status: VerificationRequestStatus }) {
  const t = useTranslations("verification");

  return (
    <Badge className={cn("max-w-full py-1.5 leading-snug", requestStatusClasses[status])}>
      {t(`status.${status}`)}
    </Badge>
  );
}

function VerificationRequestDate({ locale, value }: { locale: string; value: number }) {
  return (
    <time className="text-[#50676b] tabular-nums" dateTime={new Date(value).toISOString()}>
      <bdi>{formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}</bdi>
    </time>
  );
}

function VerificationHistory({ kind, requests }: {
  kind: VerificationTarget["kind"];
  requests: VerificationRequest[];
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const columns = useMemo(() => [
    requestColumn.accessor("requestedLevel", {
      header: t("requestedLevel"),
      cell: ({ row, getValue }) => (
        <div>
          <p className="font-semibold" id={`verification-level-${row.id}`}>{t(`levels.${getValue()}`)}</p>
          <p className="mt-0.5 text-xs sm:hidden"><VerificationRequestDate locale={locale} value={row.original.updatedAt} /></p>
        </div>
      ),
    }),
    requestColumn.accessor("status", {
      header: t("requestStatus"),
      cell: ({ getValue }) => <RequestStatusBadge status={getValue()} />,
    }),
    requestColumn.accessor("updatedAt", {
      header: t("lastUpdated"),
      cell: ({ getValue }) => <VerificationRequestDate locale={locale} value={getValue()} />,
    }),
    requestColumn.display({
      id: "actions",
      header: () => <span className="sr-only">{t("viewRequest")}</span>,
    }),
  ], [locale, t]);

  function renderRowActions(request: VerificationRequest) {
    const id = request.requestId;
    const expanded = expandedId === id;
    return (
      <button
        aria-controls={expanded ? `verification-details-${id}` : undefined}
        aria-describedby={`verification-level-${id}`}
        aria-expanded={expanded}
        className={workspaceTableActionClass}
        onClick={() => setExpandedId(expanded ? null : id)}
        type="button"
      >
        <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">{t(expanded ? "hideRequest" : "viewRequest")}</span>
        <ChevronDown aria-hidden="true" className={cn("shrink-0", expanded && "rotate-180")} size={16} />
      </button>
    );
  }

  // The workspace query supplies the history in most-recently-updated order.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: requests,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (request) => request.requestId,
  });

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex items-center gap-3 border-b border-[#dce6e3] p-4 sm:px-5">
        <span className={overviewIconClass}><History aria-hidden="true" size={18} /></span>
        <CardTitle>{t("requestHistory")}</CardTitle>
      </CardHeader>
      <WorkspaceDataTable
        columnClasses={historyColumnClasses}
        empty={<p className="text-center text-sm text-[#50676b]">{t("emptyHistory")}</p>}
        label={t("requestHistory")}
        renderRowActions={renderRowActions}
        renderRowDetails={(request) => expandedId === request.requestId ? (
          <div className="rounded-xl border border-[#dce6e3] bg-white p-4" id={`verification-details-${request.requestId}`}>
            <RequestDetails kind={kind} request={request} />
          </div>
        ) : null}
        table={table}
      />
    </Card>
  );
}

function RequestDetails({ kind, request }: {
  kind: VerificationTarget["kind"];
  request: VerificationRequest;
}) {
  const t = useTranslations("verification");
  const fields = [
    { label: t("yourStatement"), value: request.applicantStatement },
    { label: t("informationRequested"), value: request.requestedInfoMessage },
    { label: t("yourResponse"), value: request.applicantResponse },
    { label: t("decisionReason"), value: request.decisionReason },
  ];

  return (
    <article className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-[#142d32]">{t(`levels.${request.requestedLevel}`)}</span>
        <RequestStatusBadge status={request.status} />
      </div>
      {request.status !== "pending_review" ? (
        <p className="text-sm leading-relaxed text-[#50676b]">{t(`statusHelp.${request.status}`)}</p>
      ) : null}
      <dl className="grid gap-3">
        {fields.map(({ label, value }) => value ? (
          <div key={label}>
            <dt className="text-xs font-semibold text-[#50676b]">{label}</dt>
            <dd className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#29464b]" dir="auto">{value}</dd>
          </div>
        ) : null)}
      </dl>
      {request.evidence?.length ? <VerificationEvidenceList evidence={request.evidence} kind={kind} /> : null}
    </article>
  );
}
