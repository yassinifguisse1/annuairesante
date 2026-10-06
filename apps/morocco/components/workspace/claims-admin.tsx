"use client";

import type { FunctionReturnType } from "convex/server";
import { useMutation, usePaginatedQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  cardClassName,
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { claimErrorMessageKey } from "@/lib/claim-errors";
import { pathnames } from "@/routing/pathnames";

type ClaimType = "professional" | "company";
type ClaimStatus =
  | "pending_review"
  | "needs_more_information"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "superseded";
type StatusFilter = ClaimStatus | "all";
type ProfessionalClaim = FunctionReturnType<
  typeof api.claims.queries.listProfessionalClaimsAdmin
>["page"][number];
type CompanyClaim = FunctionReturnType<
  typeof api.claims.queries.listCompanyClaimsAdmin
>["page"][number];
type AdminClaim = ProfessionalClaim | CompanyClaim;

const STATUS_FILTERS: StatusFilter[] = [
  "all",
  "pending_review",
  "needs_more_information",
  "approved",
  "rejected",
  "withdrawn",
  "superseded",
];

export function ClaimsAdmin({ reviewerName }: { reviewerName: string }) {
  const t = useTranslations("claims.admin");
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requestedType = searchParams.get("type");
  const requestedStatus = searchParams.get("status");
  const type: ClaimType =
    requestedType === "company" ? "company" : "professional";
  const status: StatusFilter = STATUS_FILTERS.includes(
    requestedStatus as StatusFilter,
  )
    ? (requestedStatus as StatusFilter)
    : "pending_review";

  function updateFilters(nextType: ClaimType, nextStatus: StatusFilter) {
    const params = new URLSearchParams();
    params.set("type", nextType);
    params.set("status", nextStatus);
    router.replace(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="mx-auto grid w-full max-w-[72rem] gap-7">
      <header>
        <Link
          className="text-sm font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={pathnames.workspace.admin}
        >
          {t("backToAdmin")}
        </Link>
        <p className="mt-6 text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,3rem)] leading-[1.04] font-medium tracking-[-0.05em] text-[#171d1f] [text-wrap:balance]">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-[48rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">
          {t("lead", { name: reviewerName })}
        </p>
      </header>

      <section
        aria-label={t("filters")}
        className={`${cardClassName} grid gap-4 min-[640px]:grid-cols-2`}
      >
        <label className="grid gap-1.5" htmlFor="admin-claim-type">
          <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("typeFilter")}
          </span>
          <Select
            onValueChange={(value: ClaimType) => updateFilters(value, status)}
            value={type}
          >
            <SelectTrigger
              className={`${fieldClassName} group/select`}
              id="admin-claim-type"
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
        <label className="grid gap-1.5" htmlFor="admin-claim-status">
          <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("statusFilter")}
          </span>
          <Select
            onValueChange={(value: StatusFilter) => updateFilters(type, value)}
            value={status}
          >
            <SelectTrigger
              className={`${fieldClassName} group/select`}
              id="admin-claim-status"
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
      </section>

      {type === "professional" ? (
        <ProfessionalClaimsQueue status={status} />
      ) : (
        <CompanyClaimsQueue status={status} />
      )}
    </div>
  );
}

function ProfessionalClaimsQueue({ status }: { status: StatusFilter }) {
  const requestInformation = useMutation(
    api.claims.mutations.requestProfessionalClaimInformation,
  );
  const reject = useMutation(api.claims.mutations.rejectProfessionalClaim);
  const approve = useMutation(api.claims.mutations.approveProfessionalClaim);
  const page = usePaginatedQuery(
    api.claims.queries.listProfessionalClaimsAdmin,
    status === "all" ? {} : { status },
    { initialNumItems: 10 },
  );

  return (
    <ClaimsQueue
      loadMore={() => page.loadMore(10)}
      paginationStatus={page.status}
      rows={page.results}
      onApprove={async (claim) => {
        if (claim.type !== "professional") return;
        await approve({ claimId: claim.claimId });
      }}
      onReject={async (claim, reason) => {
        if (claim.type !== "professional") return;
        await reject({ claimId: claim.claimId, reason });
      }}
      onRequestInformation={async (claim, message) => {
        if (claim.type !== "professional") return;
        await requestInformation({ claimId: claim.claimId, message });
      }}
    />
  );
}

function CompanyClaimsQueue({ status }: { status: StatusFilter }) {
  const requestInformation = useMutation(
    api.claims.mutations.requestCompanyClaimInformation,
  );
  const reject = useMutation(api.claims.mutations.rejectCompanyClaim);
  const approve = useMutation(api.claims.mutations.approveCompanyClaim);
  const page = usePaginatedQuery(
    api.claims.queries.listCompanyClaimsAdmin,
    status === "all" ? {} : { status },
    { initialNumItems: 10 },
  );

  return (
    <ClaimsQueue
      loadMore={() => page.loadMore(10)}
      paginationStatus={page.status}
      rows={page.results}
      onApprove={async (claim) => {
        if (claim.type !== "company") return;
        await approve({ claimId: claim.claimId });
      }}
      onReject={async (claim, reason) => {
        if (claim.type !== "company") return;
        await reject({ claimId: claim.claimId, reason });
      }}
      onRequestInformation={async (claim, message) => {
        if (claim.type !== "company") return;
        await requestInformation({ claimId: claim.claimId, message });
      }}
    />
  );
}

function ClaimsQueue({
  rows,
  paginationStatus,
  loadMore,
  onApprove,
  onReject,
  onRequestInformation,
}: {
  rows: AdminClaim[];
  paginationStatus:
    "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore: () => void;
  onApprove: (claim: AdminClaim) => Promise<void>;
  onReject: (claim: AdminClaim, reason: string) => Promise<void>;
  onRequestInformation: (claim: AdminClaim, message: string) => Promise<void>;
}) {
  const t = useTranslations("claims.admin");

  if (paginationStatus === "LoadingFirstPage") {
    return (
      <p aria-live="polite" className="text-sm text-[#567176]">
        {t("loading")}
      </p>
    );
  }

  return (
    <section aria-labelledby="claim-queue-title">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.45rem] font-medium tracking-[-0.025em] text-[#171d1f]"
        id="claim-queue-title"
      >
        {t("queueTitle")}
      </h2>
      {rows.length === 0 ? (
        <div className={`${cardClassName} mt-4`}>
          <p className="text-sm leading-6 text-[#567176]">{t("empty")}</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-5">
          {rows.map((claim) => (
            <ClaimReviewCard
              claim={claim}
              key={claim.claimId}
              onApprove={onApprove}
              onReject={onReject}
              onRequestInformation={onRequestInformation}
            />
          ))}
        </div>
      )}
      {paginationStatus === "CanLoadMore" ||
      paginationStatus === "LoadingMore" ? (
        <button
          className={`${secondaryButtonClassName} mt-5`}
          disabled={paginationStatus === "LoadingMore"}
          onClick={loadMore}
          type="button"
        >
          {paginationStatus === "LoadingMore"
            ? t("loadingMore")
            : t("loadMore")}
        </button>
      ) : null}
    </section>
  );
}

function ClaimReviewCard({
  claim,
  onApprove,
  onReject,
  onRequestInformation,
}: {
  claim: AdminClaim;
  onApprove: (claim: AdminClaim) => Promise<void>;
  onReject: (claim: AdminClaim, reason: string) => Promise<void>;
  onRequestInformation: (claim: AdminClaim, message: string) => Promise<void>;
}) {
  const t = useTranslations("claims.admin");
  const locale = useLocale();
  const [informationMessage, setInformationMessage] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(t(claimErrorMessageKey(caught)));
      throw caught;
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={cardClassName}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-xl font-bold text-[#171d1f]">
            {claim.displayName}
          </p>
          <p className="mt-1 break-all text-sm text-[#567176]" dir="ltr">
            {claim.slug}
          </p>
        </div>
        <span className="rounded-full bg-[#edf6f4] px-3 py-1 text-xs font-bold text-[#09645f]">
          {t(`status.${claim.status}`)}
        </span>
      </div>
      <dl className="mt-5 grid gap-4 rounded-xl bg-[#f7f8f7] p-4 min-[620px]:grid-cols-2">
        <div>
          <dt className="text-xs font-bold tracking-[0.04em] text-[#6b8185] uppercase">
            {t("claimant")}
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold text-[#29464b]">
            {claim.claimantDisplayName}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-[0.04em] text-[#6b8185] uppercase">
            {t("accountEmail")}
          </dt>
          <dd className="mt-1 break-all text-sm text-[#29464b]" dir="ltr">
            {claim.claimantAccountEmail}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-[0.04em] text-[#6b8185] uppercase">
            {t("submittedAt")}
          </dt>
          <dd className="mt-1 text-sm text-[#29464b]">
            {formatDate(claim.submittedAt, locale)}
          </dd>
        </div>
        {claim.type === "company" ? (
          <div>
            <dt className="text-xs font-bold tracking-[0.04em] text-[#6b8185] uppercase">
              {t("relationship")}
            </dt>
            <dd className="mt-1 text-sm text-[#29464b]">
              {t(`relationshipValue.${claim.claimantRelationship}`)}
            </dd>
          </div>
        ) : (
          <div>
            <dt className="text-xs font-bold tracking-[0.04em] text-[#6b8185] uppercase">
              {t("selfAttestation")}
            </dt>
            <dd className="mt-1 text-sm text-[#29464b]">{t("confirmed")}</dd>
          </div>
        )}
      </dl>
      <div className="mt-4">
        <p className="text-xs font-bold tracking-[0.04em] text-[#6b8185] uppercase">
          {t("statement")}
        </p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#29464b]">
          {claim.claimantStatement}
        </p>
      </div>
      {claim.contactEmail || claim.contactPhone ? (
        <div className="mt-4 grid gap-1 text-sm text-[#29464b]">
          {claim.contactEmail ? (
            <p className="break-all" dir="ltr">
              <strong>{t("evidenceEmail")}:</strong> {claim.contactEmail}
            </p>
          ) : null}
          {claim.contactPhone ? (
            <p dir="ltr">
              <strong>{t("evidencePhone")}:</strong> {claim.contactPhone}
            </p>
          ) : null}
        </div>
      ) : null}
      {claim.requestedInfoMessage ? (
        <div className="mt-4 rounded-xl bg-[#fffaf0] px-4 py-3">
          <p className="text-xs font-bold text-[#7a4c13] uppercase">
            {t("informationRequest")}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#5f431f]">
            {claim.requestedInfoMessage}
          </p>
        </div>
      ) : null}
      {claim.claimantResponse ? (
        <div className="mt-4 rounded-xl bg-[#edf9f5] px-4 py-3">
          <p className="text-xs font-bold text-[#09645f] uppercase">
            {t("claimantResponse")}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#29464b]">
            {claim.claimantResponse}
          </p>
        </div>
      ) : null}

      {claim.status === "pending_review" ? (
        <div className="mt-6 grid gap-5 border-t border-[#142d3214] pt-5 min-[760px]:grid-cols-2">
          <form
            className="grid content-start gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() =>
                onRequestInformation(claim, informationMessage),
              ).catch(() => undefined);
            }}
          >
            <label className="grid gap-1.5">
              <span className="text-sm font-bold text-[#29464b]">
                {t("requestInformationLabel")}
              </span>
              <textarea
                autoComplete="off"
                className={`${fieldClassName} min-h-28 py-3`}
                maxLength={2000}
                minLength={5}
                name={`request-information-${claim.claimId}`}
                onChange={(event) => setInformationMessage(event.target.value)}
                required
                value={informationMessage}
              />
            </label>
            <button
              className={secondaryButtonClassName}
              disabled={busy}
              type="submit"
            >
              {t("requestInformation")}
            </button>
          </form>
          <div className="grid content-start gap-3">
            <p className="text-sm font-bold text-[#29464b]">
              {t("approveTitle")}
            </p>
            <p className="text-sm leading-6 text-[#567176]">
              {t("approveHelp")}
            </p>
            <ApprovalDialog
              cancelLabel={t("cancel")}
              confirmLabel={t("confirmApproval")}
              description={t("approvalDialogDescription", {
                name: claim.displayName,
              })}
              disabled={busy}
              onConfirm={() => run(() => onApprove(claim))}
              title={t("approvalDialogTitle")}
              triggerLabel={t("approve")}
            />
          </div>
        </div>
      ) : null}

      {claim.status === "pending_review" ||
      claim.status === "needs_more_information" ? (
        <form
          className="mt-5 grid gap-3 rounded-xl border border-[#9b2c2c20] bg-[#fffafa] p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => onReject(claim, rejectionReason)).catch(
              () => undefined,
            );
          }}
        >
          <label className="grid gap-1.5">
            <span className="text-sm font-bold text-[#6f3131]">
              {t("rejectionReasonLabel")}
            </span>
            <textarea
              autoComplete="off"
              className={`${fieldClassName} min-h-24 py-3`}
              maxLength={2000}
              minLength={5}
              name={`rejection-reason-${claim.claimId}`}
              onChange={(event) => setRejectionReason(event.target.value)}
              required
              value={rejectionReason}
            />
          </label>
          <button
            className="inline-flex min-h-11 w-fit items-center justify-center rounded-full bg-[#9b2c2c] px-5 text-sm font-bold text-white transition-colors hover:bg-[#7c2525] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#9b2c2c66] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={busy}
            type="submit"
          >
            {t("reject")}
          </button>
        </form>
      ) : null}
      <div aria-live="polite">
        {error ? (
          <p className="mt-4 text-sm font-semibold text-[#9b2c2c]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  );
}
