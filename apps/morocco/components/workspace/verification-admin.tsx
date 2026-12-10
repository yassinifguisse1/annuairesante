"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import { Building2, ChevronDown, FileText, Stethoscope } from "lucide-react";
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
import { AdminReviewRowsSkeleton } from "@/components/loading/admin-skeletons";
import { AdminPageHeading, AdminQueueEmpty, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import {
  dangerButtonClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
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
};
type AdminRevocationEvent = {
  previousStatus:
    | "identity_verified"
    | "professional_verified"
    | "company_verified";
  newStatus: "unverified" | "identity_verified";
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
  registrationNumbers: { key: "inpe" | "ordreNumber" | "ice" | "rcNumber"; value: string }[];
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
  decisionReason?: string;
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
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const onShowAll = status === "all" ? undefined : () => updateFilters(type, "all");

  return (
    <div className="grid gap-5">
      <AdminPageHeading title={t("title")} description={t("intro")} />
      <section aria-label={t("filters")} className={`${adminReviewPanelClass} flex flex-wrap items-end gap-4 p-4`}>
        <div className="grid w-full gap-1.5 sm:max-w-sm">
          <p className="text-sm font-semibold text-[#345459]" id="verification-listing-type">{t("typeFilter")}</p>
          <div aria-labelledby="verification-listing-type" className="grid grid-cols-2 gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1" role="group">
            {(["professional", "company"] as const).map((option) => {
              const Icon = option === "professional" ? Stethoscope : Building2;
              return (
                <button
                  aria-pressed={type === option}
                  className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f] ${type === option ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70"}`}
                  key={option}
                  onClick={() => updateFilters(option, status)}
                  type="button"
                >
                  <Icon aria-hidden="true" className="shrink-0" size={16} />
                  {t(`type.${option}`)}
                </button>
              );
            })}
          </div>
        </div>
        <label className="grid w-full gap-1.5 text-sm font-semibold text-[#345459] sm:max-w-xs" htmlFor="admin-verification-status">
          {t("statusFilter")}
          <Select onValueChange={(value: StatusFilter) => updateFilters(type, value)} value={status}>
            <SelectTrigger className={`${fieldClassName} group/select`} id="admin-verification-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((value) => <SelectItem key={value} value={value}>{t(`status.${value}`)}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
      </section>
      {type === "professional" ? <ProfessionalVerificationQueue status={status} onShowAll={onShowAll} /> : <CompanyVerificationQueue status={status} onShowAll={onShowAll} />}
    </div>
  );
}

type QueueFilters = { status: StatusFilter; onShowAll: (() => void) | undefined };

function ProfessionalVerificationQueue({ status, onShowAll }: QueueFilters) {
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
      status={status}
      onShowAll={onShowAll}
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

function CompanyVerificationQueue({ status, onShowAll }: QueueFilters) {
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
      status={status}
      onShowAll={onShowAll}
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

function VerificationQueue({
  kind,
  rows,
  paginationStatus,
  loadMore,
  status,
  onShowAll,
  onApprove,
  onReject,
  onRequestInformation,
  onRevoke,
}: {
  kind: RequestType;
  rows: AdminRequest[];
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore: () => void;
  status: StatusFilter;
  onShowAll: (() => void) | undefined;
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
    <section aria-labelledby="verification-queue-title" className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#172e32]" id="verification-queue-title">{t("queueTitle")}</h2>
          <p className="mt-0.5 text-sm text-[#50676b]">{t("queueSelection", { type: t(`type.${kind}`), status: t(`status.${status}`) })}</p>
        </div>
        {rows.length > 0 && <p className="text-sm text-[#50676b]" role="status">{t("loaded", { count: rows.length })}</p>}
      </div>
      {paginationStatus === "LoadingFirstPage" ? (
        <AdminReviewRowsSkeleton kind="verification" />
      ) : rows.length === 0 ? (
        <AdminQueueEmpty title={t("empty")} description={t(onShowAll ? "filteredEmptyDescription" : "emptyDescription")}>
          {onShowAll && <button className={`${secondaryButtonClassName} mt-2`} onClick={onShowAll} type="button">{t("showAllStatuses")}</button>}
        </AdminQueueEmpty>
      ) : (
        groups.map((group) => (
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
        ))
      )}
      {paginationStatus === "CanLoadMore" ? (
        <button className={`${secondaryButtonClassName} w-fit`} onClick={loadMore} type="button">
          {t("loadMore")}
        </button>
      ) : null}
      {paginationStatus === "LoadingMore" ? (
        <p className="text-sm text-[#50676b]" role="status">{t("loadingMore")}</p>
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
  const [revoked, setRevoked] = useState(false);
  const listing = rows[0];
  if (!listing) return null;
  const canRevoke = canRevokeCurrentListingVerification(listing.listingVerificationStatus);
  const headingId = `verification-listing-${listing.requestId}`;
  const disclosureClass = "flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold text-[#09645f] focus-visible:outline-2 focus-visible:outline-[#09645f] [&::-webkit-details-marker]:hidden";

  return (
    <article aria-labelledby={headingId} className={`${adminReviewPanelClass} grid gap-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold text-[#172e32] wrap-anywhere" id={headingId}><bdi>{listing.displayName}</bdi></h3>
          <p className="mt-0.5 text-sm text-[#50676b]">{t("currentVerification")}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${canRevoke ? "bg-[#e8f4f0] text-[#155e57]" : "bg-[#edf3f1] text-[#345459]"}`}>
          {tx(t, `listingStatus.${listing.listingVerificationStatus}`)}
        </span>
      </div>
      {(canRevoke || listing.listingRevocationEvents.length > 0) && (
        <div className="grid gap-3 rounded-xl border border-[#dce6e3] bg-[#f4f8f7] p-3">
          {listing.listingRevocationEvents.length > 0 && (
            <details className="group">
              <summary className={disclosureClass}>
                {t("revocationHistory")}
                <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" size={16} />
              </summary>
              <ol className="grid gap-3 px-3 pb-2">
                {listing.listingRevocationEvents.map((event, index) => (
                  <li className="border-t border-[#dce6e3] pt-3 text-sm leading-6 text-[#345459]" key={`${event.createdAt}-${index}`}>
                    <p className="font-semibold">{t("revocationEventSummary", { previous: tx(t, `listingStatus.${event.previousStatus}`), next: tx(t, `listingStatus.${event.newStatus}`) })}</p>
                    <p className="text-xs text-[#50676b]">
                      {t("revokedOn", { date: formatDate(event.createdAt, dateLocale) })}
                      {event.actorDisplayName && <> · <bdi>{event.actorDisplayName}</bdi></>}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap wrap-anywhere" dir="auto">{event.reason}</p>
                  </li>
                ))}
              </ol>
            </details>
          )}
          {canRevoke && (
            <div className="flex flex-wrap justify-end">
              <ReasonConfirmDialog
                cancelLabel={t("cancel")}
                confirmClassName={dangerButtonClassName}
                confirmLabel={t("confirmRevocation")}
                description={t("revokeDialogDescription")}
                getErrorMessage={(error) => t(verificationErrorMessageKey(error))}
                onConfirm={async (reason) => {
                  await onRevoke(listing, reason);
                  setRevoked(true);
                }}
                reasonError={t("errors.text")}
                reasonLabel={t("revocationReasonLabel")}
                title={t("revokeDialogTitle")}
                triggerClassName={dangerButtonClassName}
                triggerLabel={t("revokeCurrent")}
              />
            </div>
          )}
        </div>
      )}
      {revoked && <p className="text-sm font-semibold text-[#09645f]" role="status">{t("revoked")}</p>}
      <section aria-labelledby={`${headingId}-history`} className="grid gap-3 border-t border-[#dce6e3] pt-4">
        <h4 className="text-sm font-semibold text-[#345459]" id={`${headingId}-history`}>{t("verificationHistory")}</h4>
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
  const registration = useTranslations("practicalDetails.registration");
  const pending = row.status === "pending_review";
  const open = pending || row.status === "needs_more_information";
  const approved = row.status === "approved";
  const currentlyActive = isCurrentVerificationRequest(row.requestedLevel, row.listingVerificationStatus);
  const statusClass = approved ? "bg-[#e8f4f0] text-[#155e57]" : pending ? "bg-[#fff1dc] text-[#805020]" : "bg-[#edf3f1] text-[#345459]";
  const getErrorMessage = (error: unknown) => t(verificationErrorMessageKey(error));
  const notes = [
    { key: "statement", value: row.applicantStatement },
    { key: "informationRequest", value: row.requestedInfoMessage },
    { key: "applicantResponse", value: row.applicantResponse },
    { key: "rejectionReasonLabel", value: row.decisionReason },
  ] as const;

  return (
    <article className="grid gap-3 rounded-xl border border-[#dce6e3] bg-[#f9fbfa] p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h5 className="font-semibold text-[#172e32]">{tx(t, `levels.${row.requestedLevel}`)}</h5>
          <p className="mt-0.5 text-xs text-[#50676b]">
            {row.submittedAt === undefined ? t("notSubmitted") : t("submissionDate", { date: formatDate(row.submittedAt, dateLocale) })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {approved && <span className="text-xs text-[#50676b]">{t(currentlyActive ? "currentlyActive" : "historicalApproval")}</span>}
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}>{tx(t, `status.${row.status}`)}</span>
        </div>
      </div>
      <details className="group rounded-lg border border-[#dce6e3] bg-white" open={pending}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-semibold text-[#09645f] focus-visible:outline-2 focus-visible:outline-[#09645f] [&::-webkit-details-marker]:hidden">
          {t("requestDetails")}
          <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" size={16} />
        </summary>
        <div className="grid gap-4 border-t border-[#dce6e3] p-3 sm:p-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-[#50676b]">{t("submitter")}</dt>
              <dd className="mt-1 wrap-anywhere"><bdi>{row.submitterDisplayName}</bdi></dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-[#50676b]">{t("accountEmail")}</dt>
              <dd className="mt-1 wrap-anywhere"><bdi>{row.submitterAccountEmail}</bdi></dd>
            </div>
            {row.registrationNumbers.map(({ key, value }) => (
              <div className="min-w-0" key={key}>
                <dt className="text-xs font-semibold text-[#50676b]">{registration(key)}</dt>
                <dd className="mt-1 font-semibold tabular-nums wrap-anywhere" dir="ltr">{value}</dd>
              </div>
            ))}
          </dl>
          {notes.filter(({ value }) => value).map(({ key, value }) => (
            <div key={key}>
              <p className="text-xs font-semibold text-[#50676b]">{t(key)}</p>
              <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-[#345459] wrap-anywhere" dir="auto">{value}</p>
            </div>
          ))}
          <div>
            <p className="text-xs font-semibold text-[#50676b]">{t("documents")}</p>
            {row.evidence.length > 0 ? (
              <ul className="mt-1 flex flex-wrap gap-2">
                {row.evidence.map((file) => (
                  <li className="min-w-0" key={file.evidenceId}>
                    <a
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#dce6e3] px-3 py-2 text-sm font-semibold text-[#09645f] hover:bg-[#eefaf7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
                      href={`/api/verification-evidence/${kind}/${file.evidenceId}`}
                    >
                      <FileText aria-hidden="true" className="shrink-0" size={16} />
                      <bdi className="wrap-anywhere">{file.fileName}</bdi>
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-1 text-sm text-[#50676b]">{t("noDocuments")}</p>}
          </div>
        </div>
      </details>

      {open && (
        <div className="flex flex-wrap gap-2">
          {pending && (
            <>
              <ApprovalDialog
                cancelLabel={t("cancel")}
                confirmLabel={t("confirmApproval")}
                description={t("approvalDialogDescription", { name: row.displayName })}
                getErrorMessage={getErrorMessage}
                onConfirm={onApprove}
                title={t("approvalDialogTitle")}
                triggerLabel={t("approve")}
              />
              <ReasonConfirmDialog
                cancelLabel={t("cancel")}
                confirmClassName={primaryButtonClassName}
                confirmLabel={t("requestInformation")}
                description={t("informationDialogDescription")}
                getErrorMessage={getErrorMessage}
                onConfirm={onRequestInformation}
                reasonError={t("errors.text")}
                reasonLabel={t("requestInformationLabel")}
                title={t("informationDialogTitle")}
                triggerClassName={secondaryButtonClassName}
                triggerLabel={t("informationDialogTitle")}
              />
            </>
          )}
          <ReasonConfirmDialog
            cancelLabel={t("cancel")}
            confirmClassName={dangerButtonClassName}
            confirmLabel={t("reject")}
            description={t("rejectDialogDescription")}
            getErrorMessage={getErrorMessage}
            onConfirm={onReject}
            reasonError={t("errors.text")}
            reasonLabel={t("rejectionReasonLabel")}
            title={t("reject")}
            triggerClassName={secondaryButtonClassName}
            triggerLabel={t("reject")}
          />
        </div>
      )}
    </article>
  );
}
