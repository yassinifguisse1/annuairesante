"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { ChevronDown, FileText } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { ReasonConfirmDialog } from "@/components/ui/reason-confirm-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  dangerButtonClassName,
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminOperationsHeader,
  AdminQueueLoading,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  canRevokeCurrentListingVerification,
  groupVerificationRequestsByListing,
  isCurrentVerificationRequest,
} from "@/domain/verification";
import { formatDate } from "@/i18n/format";
import { usePathname, useRouter } from "@/i18n/navigation";
import { verificationErrorMessageKey } from "@/lib/verification-errors";

function tx(t: (key: never) => string, key: string) {
  return t(key as never);
}

type RequestType = "professional" | "company";
type StatusFilter =
  | "pending_review"
  | "needs_more_information"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "all";
type AdminEvidence = {
  evidenceId: string;
  fileName: string;
  kind: string;
  contentType: string;
  byteSize: number;
  uploadedAt: number;
};
type AdminRevocationEvent = {
  previousStatus:
    | "identity_verified"
    | "professional_verified"
    | "company_verified";
  newStatus: "unverified";
  reason: string;
  createdAt: number;
  actorDisplayName?: string;
};
type AdminRequest = {
  type: RequestType;
  requestId: string;
  professionalId?: string;
  companyId?: string;
  requestedLevel: "identity" | "professional" | "company";
  status:
    | "draft"
    | "pending_review"
    | "needs_more_information"
    | "approved"
    | "rejected"
    | "withdrawn";
  displayName: string;
  submitterDisplayName: string;
  submitterAccountEmail: string;
  listingVerificationStatus:
    | "unverified"
    | "identity_verified"
    | "professional_verified"
    | "company_verified";
  listingRevocationEvents: AdminRevocationEvent[];
  applicantStatement: string;
  submittedAt?: number;
  requestedInfoMessage?: string;
  applicantResponse?: string;
  evidence: AdminEvidence[];
};

const STATUS_FILTERS: StatusFilter[] = [
  "all",
  "pending_review",
  "needs_more_information",
  "approved",
  "rejected",
  "withdrawn",
];

export function VerificationAdmin() {
  const t = useTranslations("verification.admin");
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requestedType = searchParams.get("type");
  const requestedStatus = searchParams.get("status");
  const type: RequestType =
    requestedType === "company" ? "company" : "professional";
  const status: StatusFilter = STATUS_FILTERS.includes(
    requestedStatus as StatusFilter,
  )
    ? (requestedStatus as StatusFilter)
    : "pending_review";

  function updateFilters(nextType: RequestType, nextStatus: StatusFilter) {
    const params = new URLSearchParams();
    params.set("type", nextType);
    params.set("status", nextStatus);
    router.replace(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="mx-auto grid w-full  gap-5">
      <AdminOperationsHeader description={t("lead")} eyebrow={t("eyebrow")} title={t("title")} />

      <AdminFilterBar label={t("filters")}>
        <div className="grid gap-3 min-[640px]:grid-cols-2">
        <label className="grid gap-1.5" htmlFor="admin-verification-type">
          <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("typeFilter")}
          </span>
          <Select
            onValueChange={(value: RequestType) => updateFilters(value, status)}
            value={type}
          >
            <SelectTrigger
              className={`${fieldClassName} group/select`}
              id="admin-verification-type"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="professional">
                {t("type.professional")}
              </SelectItem>
              <SelectItem value="company">{t("type.company")}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="grid gap-1.5" htmlFor="admin-verification-status">
          <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("statusFilter")}
          </span>
          <Select
            onValueChange={(value: StatusFilter) => updateFilters(type, value)}
            value={status}
          >
            <SelectTrigger
              className={`${fieldClassName} group/select`}
              id="admin-verification-status"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`status.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        </div>
      </AdminFilterBar>

      {type === "professional" ? (
        <ProfessionalVerificationQueue status={status} />
      ) : (
        <CompanyVerificationQueue status={status} />
      )}
    </div>
  );
}

function ProfessionalVerificationQueue({ status }: { status: StatusFilter }) {
  const requestInformation = useMutation(
    api.verification.mutations.requestProfessionalVerificationInformation,
  );
  const reject = useMutation(
    api.verification.mutations.rejectProfessionalVerification,
  );
  const approve = useMutation(
    api.verification.mutations.approveProfessionalVerification,
  );
  const revoke = useMutation(
    api.verification.mutations.revokeProfessionalVerification,
  );
  const page = usePaginatedQuery(
    api.verification.queries.listProfessionalVerificationsAdmin,
    status === "all" ? {} : { status },
    { initialNumItems: 10 },
  );
  return (
    <VerificationQueue
      kind="professional"
      loadMore={() => page.loadMore(10)}
      paginationStatus={page.status}
      rows={page.results}
      onApprove={async (row) => {
        if (row.type !== "professional") return;
        await approve({
          requestId: row.requestId as Id<"professionalVerificationRequests">,
        });
      }}
      onReject={async (row, reason) => {
        if (row.type !== "professional") return;
        await reject({
          requestId: row.requestId as Id<"professionalVerificationRequests">,
          reason,
        });
      }}
      onRequestInformation={async (row, info) => {
        if (row.type !== "professional") return;
        await requestInformation({
          requestId: row.requestId as Id<"professionalVerificationRequests">,
          message: info,
        });
      }}
      onRevoke={async (listing, reason) => {
        if (listing.professionalId === undefined) return;
        await revoke({
          professionalId: listing.professionalId as Id<"professionals">,
          reason,
        });
      }}
    />
  );
}

function CompanyVerificationQueue({ status }: { status: StatusFilter }) {
  const requestInformation = useMutation(
    api.verification.mutations.requestCompanyVerificationInformation,
  );
  const reject = useMutation(
    api.verification.mutations.rejectCompanyVerification,
  );
  const approve = useMutation(
    api.verification.mutations.approveCompanyVerification,
  );
  const revoke = useMutation(
    api.verification.mutations.revokeCompanyVerification,
  );
  const page = usePaginatedQuery(
    api.verification.queries.listCompanyVerificationsAdmin,
    status === "all" ? {} : { status },
    { initialNumItems: 10 },
  );
  return (
    <VerificationQueue
      kind="company"
      loadMore={() => page.loadMore(10)}
      paginationStatus={page.status}
      rows={page.results}
      onApprove={async (row) => {
        if (row.type !== "company") return;
        await approve({
          requestId: row.requestId as Id<"companyVerificationRequests">,
        });
      }}
      onReject={async (row, reason) => {
        if (row.type !== "company") return;
        await reject({
          requestId: row.requestId as Id<"companyVerificationRequests">,
          reason,
        });
      }}
      onRequestInformation={async (row, info) => {
        if (row.type !== "company") return;
        await requestInformation({
          requestId: row.requestId as Id<"companyVerificationRequests">,
          message: info,
        });
      }}
      onRevoke={async (listing, reason) => {
        if (listing.companyId === undefined) return;
        await revoke({
          companyId: listing.companyId as Id<"companies">,
          reason,
        });
      }}
    />
  );
}

export function VerificationQueue({
  kind,
  rows,
  paginationStatus,
  loadMore,
  onApprove,
  onReject,
  onRequestInformation,
  onRevoke,
}: {
  kind: RequestType;
  rows: AdminRequest[];
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore: () => void;
  onApprove: (row: AdminRequest) => Promise<void>;
  onReject: (row: AdminRequest, reason: string) => Promise<void>;
  onRequestInformation: (row: AdminRequest, message: string) => Promise<void>;
  onRevoke: (
    listing: {
      professionalId?: string;
      companyId?: string;
    },
    reason: string,
  ) => Promise<void>;
}) {
  const t = useTranslations("verification.admin");
  const dateLocale = useLocale();
  const groups = groupVerificationRequestsByListing(rows);

  return (
    <section aria-labelledby="verification-queue-title" className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-lg font-[740] tracking-[-0.025em] text-[#1b3034]" id="verification-queue-title">{t("queueTitle")}</h2><p className="mt-1 text-xs leading-5 text-[#60777b]">{t("queueHelp")}</p></div>
        {rows.length > 0 ? <p className="text-xs font-[700] tabular-nums text-[#60777b]">{t("loadedCount", { count: rows.length })}</p> : null}
      </div>
      {paginationStatus === "LoadingFirstPage" ? (
        <AdminQueueLoading label={t("loading")} />
      ) : rows.length === 0 ? (
        <AdminEmptyState description={t("emptyDescription")} title={t("emptyTitle")} />
      ) : (
        <div className="grid gap-3">{groups.map((group) => (
          <ListingVerificationGroup
            dateLocale={dateLocale}
            key={group.listingId}
            kind={kind}
            onApprove={onApprove}
            onReject={onReject}
            onRequestInformation={onRequestInformation}
            onRevoke={onRevoke}
            rows={group.rows}
          />
        ))}</div>
      )}
      {paginationStatus === "CanLoadMore" ? (
        <button className={`${secondaryButtonClassName} justify-self-center active:scale-[0.96]`} onClick={loadMore} type="button">
          {t("loadMore")}
        </button>
      ) : null}
      {paginationStatus === "LoadingMore" ? (
        <p className="text-sm text-[#567176]">{t("loadingMore")}</p>
      ) : null}
    </section>
  );
}

function ListingVerificationGroup({
  rows,
  kind,
  dateLocale,
  onApprove,
  onReject,
  onRequestInformation,
  onRevoke,
}: {
  rows: AdminRequest[];
  kind: RequestType;
  dateLocale: string;
  onApprove: (row: AdminRequest) => Promise<void>;
  onReject: (row: AdminRequest, reason: string) => Promise<void>;
  onRequestInformation: (row: AdminRequest, message: string) => Promise<void>;
  onRevoke: (
    listing: {
      professionalId?: string;
      companyId?: string;
    },
    reason: string,
  ) => Promise<void>;
}) {
  const t = useTranslations("verification.admin");
  const [error, setError] = useState<string | null>(null);
  const [revoked, setRevoked] = useState(false);
  const listing = rows[0];
  if (listing === undefined) return null;
  const canRevoke = canRevokeCurrentListingVerification(
    listing.listingVerificationStatus,
  );
  const currentHeadingId = `current-verification-${listing.requestId}`;
  const historyHeadingId = `verification-history-${listing.requestId}`;

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(t(verificationErrorMessageKey(caught)));
      throw caught;
    }
  }

  return (
    <article className="grid gap-4">
      <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-2xl font-medium tracking-[-0.03em] text-[#171d1f]">
        {listing.displayName}
      </h3>
      <section aria-labelledby={currentHeadingId} className={`${adminOperationsSurface} p-4 sm:p-5`}>
        <h4
          className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase"
          id={currentHeadingId}
        >
          {t("currentVerification")}
        </h4>
        <p className="mt-2 text-lg font-semibold text-[#171d1f]">
          <span className="sr-only">{t("currentVerificationStatus")} </span>
          {tx(t, `listingStatus.${listing.listingVerificationStatus}`)}
        </p>
        {listing.listingRevocationEvents.length > 0 ? (
          <ol className="mt-4 grid gap-2">
            {listing.listingRevocationEvents.map((event) => (
              <li
                className="text-sm leading-6 text-[#29464b]"
                key={`${event.createdAt}-${event.reason}`}
              >
                <p>
                  {t("revocationEventSummary", {
                    previous: tx(t, `listingStatus.${event.previousStatus}`),
                    next: tx(t, `listingStatus.${event.newStatus}`),
                  })}
                </p>
                <p>
                  {t("revokedOn", { date: formatDate(event.createdAt, dateLocale) })}
                  {event.actorDisplayName
                    ? ` · ${event.actorDisplayName}`
                    : ""}
                </p>
                <p>{event.reason}</p>
              </li>
            ))}
          </ol>
        ) : null}
        {canRevoke ? (
          <div className="mt-4">
            <ReasonConfirmDialog
              cancelLabel={t("cancel")}
              confirmClassName={dangerButtonClassName}
              confirmLabel={t("confirmRevocation")}
              description={t("revokeDialogDescription")}
              onConfirm={async (revocationReason) => {
                await run(() =>
                  onRevoke(
                    {
                      ...(listing.professionalId === undefined
                        ? {}
                        : { professionalId: listing.professionalId }),
                      ...(listing.companyId === undefined
                        ? {}
                        : { companyId: listing.companyId }),
                    },
                    revocationReason,
                  ),
                );
                setRevoked(true);
              }}
              reasonError={t("errors.text")}
              reasonLabel={t("revocationReasonLabel")}
              title={t("revokeDialogTitle")}
              triggerClassName={dangerButtonClassName}
              triggerLabel={t("revokeCurrent")}
            />
          </div>
        ) : null}
        {revoked ? (
          <p className="mt-3 text-sm font-semibold text-[#0f6b54]" role="status">
            {t("revoked")}
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 text-sm font-semibold text-[#9b2c2c]" role="alert">
            {error}
          </p>
        ) : null}
      </section>
      <section aria-labelledby={historyHeadingId} className="grid gap-3">
        <h4
          className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase"
          id={historyHeadingId}
        >
          {t("verificationHistory")}
        </h4>
        {rows.map((row) => (
          <RequestReviewCard
            dateLocale={dateLocale}
            key={row.requestId}
            kind={kind}
            onApprove={() => onApprove(row)}
            onReject={(reason) => onReject(row, reason)}
            onRequestInformation={(message) => onRequestInformation(row, message)}
            row={row}
          />
        ))}
      </section>
    </article>
  );
}

function RequestReviewCard({
  row,
  kind,
  dateLocale,
  onApprove,
  onReject,
  onRequestInformation,
}: {
  row: AdminRequest;
  kind: RequestType;
  dateLocale: string;
  onApprove: () => Promise<void>;
  onReject: (reason: string) => Promise<void>;
  onRequestInformation: (message: string) => Promise<void>;
}) {
  const t = useTranslations("verification.admin");
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const open =
    row.status === "pending_review" || row.status === "needs_more_information";
  const currentlyActive = isCurrentVerificationRequest(
    row.requestedLevel,
    row.listingVerificationStatus,
  );

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(t(verificationErrorMessageKey(caught)));
      throw caught;
    }
  }

  return (
    <details className={`${adminOperationsSurface} group overflow-hidden`}>
      <summary className="grid min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 marker:content-none hover:bg-[#f8fbfa] focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-[#087f7875] sm:grid-cols-[minmax(10rem,1.2fr)_minmax(9rem,1fr)_9rem_2rem] [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-[740] text-[#1b3034]">{tx(t, `levels.${row.requestedLevel}`)}</span>
        <span className="min-w-0 truncate text-xs font-[650] text-[#526b6f]">{row.submitterDisplayName}</span>
        <AdminStatusBadge status={row.status}>{tx(t, `status.${row.status}`)}</AdminStatusBadge>
        <ChevronDown aria-hidden="true" className="justify-self-end text-[#60777b] transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" size={17} strokeWidth={1.8} />
      </summary>
      <div className="grid gap-5 border-t border-[#142d320f] bg-[#fbfcfa] p-4 sm:p-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(17rem,0.65fr)]">
      <div className="min-w-0">
      {row.status === "approved" ? (
        <p className="mt-2 text-sm font-semibold text-[#29464b]">
          {currentlyActive ? t("currentlyActive") : t("historicalApproval")}
        </p>
      ) : null}
      <dl className="mt-4 grid gap-3 text-sm min-[640px]:grid-cols-2">
        <div>
          <dt className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("submitter")}
          </dt>
          <dd>{row.submitterDisplayName}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("accountEmail")}
          </dt>
          <dd>{row.submitterAccountEmail}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("requestedLevel")}
          </dt>
          <dd>{tx(t, `levels.${row.requestedLevel}`)}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("submittedAt")}
          </dt>
          <dd>
            {row.submittedAt
              ? formatDate(row.submittedAt, dateLocale)
              : t("notSubmitted")}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-sm leading-6 text-[#29464b]">
        <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
          {t("statement")}
        </strong>
        {row.applicantStatement}
      </p>
      {row.requestedInfoMessage ? (
        <p className="mt-3 text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("informationRequest")}
          </strong>
          {row.requestedInfoMessage}
        </p>
      ) : null}
      {row.applicantResponse ? (
        <p className="mt-3 text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("applicantResponse")}
          </strong>
          {row.applicantResponse}
        </p>
      ) : null}
      <section className="mt-5" aria-label={t("evidence")}>
      <p className="text-[0.65rem] font-[760] tracking-[0.08em] text-[#60777b] uppercase">{t("evidence")}</p>
      <ul className="mt-2 grid gap-2">
        {row.evidence.map((file) => (
          <li className="flex items-center gap-3 rounded-[0.75rem] bg-white p-3 ring-1 ring-inset ring-[#142d3212]" key={file.evidenceId}>
            <FileText aria-hidden="true" className="shrink-0 text-[#087f78]" size={18} strokeWidth={1.8} />
            <div className="min-w-0 flex-1">
            <a
              aria-label={t("openEvidence", { name: file.fileName })}
              className="block truncate text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={`/api/verification-evidence/${kind}/${file.evidenceId}`}
            >
              {file.fileName}
            </a>
            <p className="mt-0.5 text-[0.68rem] text-[#6b8185]">{file.contentType} · {new Intl.NumberFormat(dateLocale, { style: "unit", unit: "kilobyte", maximumFractionDigits: 0 }).format(file.byteSize / 1024)}</p>
            </div>
          </li>
        ))}
      </ul>
      </section>
      </div>
      <aside aria-label={t("reviewActions")} className="h-fit rounded-[0.9rem] bg-white p-4 ring-1 ring-inset ring-[#142d3212] xl:sticky xl:top-4">
      <p className="text-sm font-[760] text-[#1b3034]">{t("reviewActions")}</p>
      {open && row.status === "pending_review" ? (
        <div className="mt-5 grid gap-3">
          <label className="grid gap-1.5" htmlFor={`info-${row.requestId}`}>
            <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
              {t("requestInformationLabel")}
            </span>
            <textarea
              className={`${fieldClassName} min-h-24 py-3`}
              id={`info-${row.requestId}`}
              onChange={(event) => setMessage(event.target.value)}
              value={message}
            />
          </label>
          <button
            className={secondaryButtonClassName}
            onClick={() => {
              void run(() => onRequestInformation(message)).catch(() => undefined);
            }}
            type="button"
          >
            {t("requestInformation")}
          </button>
          <ApprovalDialog
            cancelLabel={t("cancel")}
            confirmLabel={t("confirmApproval")}
            description={t("approvalDialogDescription", { name: row.displayName })}
            onConfirm={() => run(onApprove)}
            title={t("approvalDialogTitle")}
            triggerLabel={t("approve")}
          />
        </div>
      ) : null}
      {open ? (
        <div className="mt-4 grid gap-3">
          <label className="grid gap-1.5" htmlFor={`reject-${row.requestId}`}>
            <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
              {t("rejectionReasonLabel")}
            </span>
            <textarea
              className={`${fieldClassName} min-h-24 py-3`}
              id={`reject-${row.requestId}`}
              onChange={(event) => setReason(event.target.value)}
              value={reason}
            />
          </label>
          <button
            className={secondaryButtonClassName}
            onClick={() => {
              void run(() => onReject(reason)).catch(() => undefined);
            }}
            type="button"
          >
            {t("reject")}
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="mt-3 text-sm font-semibold text-[#9b2c2c]" role="alert">
          {error}
        </p>
      ) : null}
      </aside>
      </div>
    </details>
  );
}
