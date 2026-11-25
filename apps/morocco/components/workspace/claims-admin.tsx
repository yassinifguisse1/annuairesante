"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Building2, ChevronDown, Stethoscope } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { ReasonConfirmDialog } from "@/components/ui/reason-confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminReviewRowsSkeleton } from "@/components/loading/admin-skeletons";
import { AdminPageHeading, AdminQueueEmpty, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import {
  dangerButtonClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { usePathname, useRouter } from "@/i18n/navigation";
import { claimErrorMessageKey } from "@/lib/claim-errors";

type ClaimType = "professional" | "company";
type ProfessionalClaim = FunctionReturnType<typeof api.claims.queries.listProfessionalClaimsAdmin>["page"][number];
type CompanyClaim = FunctionReturnType<typeof api.claims.queries.listCompanyClaimsAdmin>["page"][number];
type AdminClaim = ProfessionalClaim | CompanyClaim;
type ClaimStatus = AdminClaim["status"];
type StatusFilter = ClaimStatus | "all";
type ApprovalResult = FunctionReturnType<typeof api.claims.mutations.approveProfessionalClaim>["outcome"];
type QueueFilters = { status: StatusFilter; showAll: (() => void) | undefined };

const STATUS_FILTERS: StatusFilter[] = [
  "all",
  "pending_review",
  "needs_more_information",
  "approved",
  "rejected",
  "withdrawn",
  "superseded",
];
const LISTING_TYPES = [
  { key: "professional", Icon: Stethoscope },
  { key: "company", Icon: Building2 },
] as const;

const statusColors: Record<ClaimStatus, string> = {
  pending_review: "bg-[#fff1dc] text-[#805020]",
  needs_more_information: "bg-[#eaf0fb] text-[#334e7a]",
  approved: "bg-[#e8f4f0] text-[#155e57]",
  rejected: "bg-[#fceaea] text-[#8d3030]",
  withdrawn: "bg-[#edf3f1] text-[#345459]",
  superseded: "bg-[#edf3f1] text-[#345459]",
};

export function ClaimsAdmin() {
  const t = useTranslations("claims.admin");
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const type = searchParams.get("type") === "company" ? "company" : "professional";
  const status = STATUS_FILTERS.find((value) => value === searchParams.get("status")) ?? "pending_review";

  function updateFilters(nextType: ClaimType, nextStatus: StatusFilter) {
    if (nextType === type && nextStatus === status) return;
    const params = new URLSearchParams({ type: nextType, status: nextStatus });
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const showAll = status === "all" ? undefined : () => updateFilters(type, "all");

  return (
    <div className="grid gap-5">
      <AdminPageHeading title={t("title")} description={t("intro")} />

      <section aria-label={t("filters")} className={`${adminReviewPanelClass} flex flex-wrap items-end gap-4 p-4`}>
        <div className="grid w-full min-w-0 gap-1.5 sm:max-w-sm">
          <p className="text-sm font-semibold text-[#345459]" id="claim-listing-type">{t("typeFilter")}</p>
          <div aria-labelledby="claim-listing-type" className="grid grid-cols-2 gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1" role="group">
            {LISTING_TYPES.map(({ key, Icon }) => (
              <button
                aria-pressed={type === key}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f] ${type === key ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70"}`}
                key={key}
                onClick={() => updateFilters(key, status)}
                type="button"
              >
                <Icon aria-hidden="true" className="shrink-0" size={16} />
                {t(`type.${key}`)}
              </button>
            ))}
          </div>
        </div>
        <label className="grid w-full min-w-0 gap-1.5 text-sm font-semibold text-[#345459] sm:max-w-xs" htmlFor="admin-claim-status">
          {t("statusFilter")}
          <Select onValueChange={(value: StatusFilter) => updateFilters(type, value)} value={status}>
            <SelectTrigger className={`${fieldClassName} group/select`} id="admin-claim-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((value) => <SelectItem key={value} value={value}>{t(`status.${value}`)}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
      </section>

      {type === "professional"
        ? <ProfessionalClaimsQueue status={status} showAll={showAll} />
        : <CompanyClaimsQueue status={status} showAll={showAll} />}
    </div>
  );
}

function ProfessionalClaimsQueue(filters: QueueFilters) {
  const requestInformation = useMutation(api.claims.mutations.requestProfessionalClaimInformation);
  const reject = useMutation(api.claims.mutations.rejectProfessionalClaim);
  const approve = useMutation(api.claims.mutations.approveProfessionalClaim);
  const page = usePaginatedQuery(
    api.claims.queries.listProfessionalClaimsAdmin,
    filters.status === "all" ? {} : { status: filters.status },
    { initialNumItems: 10 },
  );

  return (
    <ClaimsQueue
      {...filters}
      type="professional"
      rows={page.results}
      paginationStatus={page.status}
      loadMore={() => page.loadMore(10)}
      onApprove={async (claim) => (await approve({ claimId: claim.claimId })).outcome}
      onReject={(claim, reason) => reject({ claimId: claim.claimId, reason })}
      onRequestInformation={(claim, message) => requestInformation({ claimId: claim.claimId, message })}
    />
  );
}

function CompanyClaimsQueue(filters: QueueFilters) {
  const requestInformation = useMutation(api.claims.mutations.requestCompanyClaimInformation);
  const reject = useMutation(api.claims.mutations.rejectCompanyClaim);
  const approve = useMutation(api.claims.mutations.approveCompanyClaim);
  const page = usePaginatedQuery(
    api.claims.queries.listCompanyClaimsAdmin,
    filters.status === "all" ? {} : { status: filters.status },
    { initialNumItems: 10 },
  );

  return (
    <ClaimsQueue
      {...filters}
      type="company"
      rows={page.results}
      paginationStatus={page.status}
      loadMore={() => page.loadMore(10)}
      onApprove={async (claim) => (await approve({ claimId: claim.claimId })).outcome}
      onReject={(claim, reason) => reject({ claimId: claim.claimId, reason })}
      onRequestInformation={(claim, message) => requestInformation({ claimId: claim.claimId, message })}
    />
  );
}

type QueueProps<Claim extends AdminClaim> = QueueFilters & {
  type: ClaimType;
  rows: Claim[];
  paginationStatus: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore: () => void;
  onApprove: (claim: Claim) => Promise<ApprovalResult>;
  onReject: (claim: Claim, reason: string) => Promise<null>;
  onRequestInformation: (claim: Claim, message: string) => Promise<null>;
};

function ClaimsQueue<Claim extends AdminClaim>({
  type, status, showAll, rows, paginationStatus, loadMore, onApprove, onReject, onRequestInformation,
}: QueueProps<Claim>) {
  const t = useTranslations("claims.admin");
  const [notice, setNotice] = useState("");

  return (
    <section aria-labelledby="claim-queue-title" className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#172e32]" id="claim-queue-title">{t("queueTitle")}</h2>
          <p className="mt-0.5 text-sm text-[#50676b]">{t("queueSelection", { type: t(`type.${type}`), status: t(`status.${status}`) })}</p>
        </div>
        {rows.length > 0 && <p className="text-sm text-[#50676b]" role="status">{t("loaded", { count: rows.length })}</p>}
      </div>
      {notice && <p className="rounded-xl border border-[#dce6e3] bg-[#ecf6f3] px-4 py-3 text-sm font-semibold text-[#155e57]" role="status">{notice}</p>}
      {paginationStatus === "LoadingFirstPage" ? (
        <AdminReviewRowsSkeleton kind="claims" />
      ) : rows.length === 0 ? (
        <AdminQueueEmpty title={t(showAll ? "empty" : "emptyAll")} description={t(showAll ? "filteredEmptyDescription" : "emptyDescription")}>
          {showAll && <button className={`${secondaryButtonClassName} mt-2`} onClick={showAll} type="button">{t("showAllStatuses")}</button>}
        </AdminQueueEmpty>
      ) : (
        <ul className="grid gap-3">
          {rows.map((claim) => (
            <li key={claim.claimId}>
              <ClaimReviewCard
                claim={claim}
                onApprove={async () => {
                  setNotice("");
                  const outcome = await onApprove(claim);
                  setNotice(t(`notices.${outcome}`));
                }}
                onReject={async (reason) => {
                  setNotice("");
                  await onReject(claim, reason);
                  setNotice(t("notices.rejected"));
                }}
                onRequestInformation={async (message) => {
                  setNotice("");
                  await onRequestInformation(claim, message);
                  setNotice(t("notices.informationRequested"));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {(paginationStatus === "CanLoadMore" || paginationStatus === "LoadingMore") && (
        <button className={`${secondaryButtonClassName} w-fit`} disabled={paginationStatus === "LoadingMore"} onClick={loadMore} type="button">
          {t(paginationStatus === "LoadingMore" ? "loadingMore" : "loadMore")}
        </button>
      )}
    </section>
  );
}

function ClaimReviewCard({
  claim, onApprove, onReject, onRequestInformation,
}: {
  claim: AdminClaim;
  onApprove: () => Promise<void>;
  onReject: (reason: string) => Promise<void>;
  onRequestInformation: (message: string) => Promise<void>;
}) {
  const t = useTranslations("claims.admin");
  const locale = useLocale();
  const pending = claim.status === "pending_review";
  const reviewable = pending || claim.status === "needs_more_information";
  const Icon = claim.type === "professional" ? Stethoscope : Building2;
  const headingId = `claim-${claim.claimId}-title`;
  const claimDate = formatDate(claim.submittedAt, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" });
  const getErrorMessage = (error: unknown) => t(claimErrorMessageKey(error));
  const notes = [
    { key: "statement", value: claim.claimantStatement },
    { key: "informationRequest", value: claim.requestedInfoMessage },
    { key: "claimantResponse", value: claim.claimantResponse },
    { key: "decisionReason", value: claim.decisionReason },
  ] as const;

  return (
    <article aria-labelledby={headingId} className={`${adminReviewPanelClass} grid gap-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ecf6f3] text-[#09645f]"><Icon aria-hidden="true" size={20} /></span>
          <div className="min-w-0">
            <h3 className="font-semibold text-[#172e32] wrap-anywhere" id={headingId}><bdi>{claim.displayName}</bdi></h3>
            <p className="mt-0.5 text-sm leading-6 text-[#50676b]">
              <bdi>{claim.claimantDisplayName}</bdi> · <time dateTime={new Date(claim.submittedAt).toISOString()}>{t("submissionDate", { date: claimDate })}</time>
            </p>
          </div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[claim.status]}`}>{t(`status.${claim.status}`)}</span>
      </div>

      <details className="group rounded-xl border border-[#dce6e3] bg-[#f4f8f7]" open={pending}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold text-[#09645f] focus-visible:outline-2 focus-visible:outline-[#09645f] [&::-webkit-details-marker]:hidden">
          {t("claimDetails")}
          <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" size={16} />
        </summary>
        <div className="grid gap-4 border-t border-[#dce6e3] p-3 sm:p-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-[#50676b]">{t("listingSlug")}</dt>
              <dd className="mt-1 wrap-anywhere"><bdi>{claim.slug}</bdi></dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-[#50676b]">{t("accountEmail")}</dt>
              <dd className="mt-1 wrap-anywhere"><bdi>{claim.claimantAccountEmail}</bdi></dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-[#50676b]">{t(claim.type === "company" ? "relationship" : "selfAttestation")}</dt>
              <dd className="mt-1">{claim.type === "company" ? t(`relationshipValue.${claim.claimantRelationship}`) : t("confirmed")}</dd>
            </div>
            {claim.contactEmail && (
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-[#50676b]">{t("evidenceEmail")}</dt>
                <dd className="mt-1 wrap-anywhere"><bdi>{claim.contactEmail}</bdi></dd>
              </div>
            )}
            {claim.contactPhone && (
              <div>
                <dt className="text-xs font-semibold text-[#50676b]">{t("evidencePhone")}</dt>
                <dd className="mt-1"><bdi>{claim.contactPhone}</bdi></dd>
              </div>
            )}
          </dl>
          {notes.filter(({ value }) => value).map(({ key, value }) => (
            <div key={key}>
              <p className="text-xs font-semibold text-[#50676b]">{t(key)}</p>
              <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-[#345459] wrap-anywhere" dir="auto">{value}</p>
            </div>
          ))}
        </div>
      </details>

      {reviewable && (
        <div className="flex flex-wrap gap-2">
          {pending && (
            <>
              <ApprovalDialog
                cancelLabel={t("cancel")}
                confirmLabel={t("confirmApproval")}
                description={t("approvalDialogDescription", { name: claim.displayName })}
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
                minLength={5}
                maxLength={2000}
                onConfirm={onRequestInformation}
                reasonError={t("reasonLength")}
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
            minLength={5}
            maxLength={2000}
            onConfirm={onReject}
            reasonError={t("reasonLength")}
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
