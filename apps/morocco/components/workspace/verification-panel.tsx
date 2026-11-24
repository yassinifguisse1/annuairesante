"use client";

import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMutation, useQuery } from "convex/react";
import { ChevronDown, FileCheck, History, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { WorkspaceDataTable, workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatDate } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { verificationErrorMessageKey } from "@/lib/verification-errors";

function tx(t: (key: never) => string, key: string) {
  return t(key as never);
}

type ProfessionalLevel = "identity" | "professional";
type CompanyLevel = "identity" | "company";
type ProfessionalKind =
  | "identity_document"
  | "professional_license"
  | "supporting_document";
type CompanyKind =
  | "identity_document"
  | "company_registration"
  | "supporting_document";

type VerificationRequest = {
  requestId: string;
  requestedLevel: string;
  status: string;
  applicantStatement: string;
  updatedAt: number;
  requestedInfoMessage?: string;
  applicantResponse?: string;
  decisionReason?: string;
  evidence?: Array<{ evidenceId: string; kind: string; fileName: string }>;
};

const requestColumn = createColumnHelper<VerificationRequest>();
const historyColumnClasses = {
  requestedLevel: "w-full sm:w-[46%]",
  status: "sm:w-[26%]",
  updatedAt: "hidden whitespace-nowrap sm:table-cell sm:w-[18%]",
  actions: "w-px text-end",
};
const badgeClass = "inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs leading-snug font-semibold";
const requestStatusClasses: Record<string, string> = {
  pending_review: "bg-[#eef6ff] text-[#1d4f91]",
  needs_more_information: "bg-[#fff1dc] text-[#805020]",
  approved: "bg-[#e2f1eb] text-[#0f6b54]",
  rejected: "bg-[#fdecec] text-[#9b2c2c]",
};

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

export function ProfessionalVerificationPanel({
  professionalId,
  membershipRole,
  verificationStatus,
}: {
  professionalId: Id<"professionals">;
  membershipRole: "owner" | "manager" | null;
  verificationStatus: string;
}) {
  const canLoad =
    membershipRole === "owner" || membershipRole === "manager";
  const data = useQuery(
    api.verification.queries.getMyProfessionalVerification,
    canLoad ? { professionalId } : "skip",
  );
  return (
    <VerificationPanel
      data={data}
      fallbackStatus={verificationStatus}
      kind="professional"
      membershipRole={membershipRole}
      professionalId={professionalId}
    />
  );
}

export function CompanyVerificationPanel({
  companyId,
  membershipRole,
  verificationStatus,
}: {
  companyId: Id<"companies">;
  membershipRole: "owner" | "manager" | "sales" | "staff" | null;
  verificationStatus: string;
}) {
  const canLoad =
    membershipRole === "owner" ||
    membershipRole === "manager" ||
    membershipRole === "sales" ||
    membershipRole === "staff";
  const data = useQuery(
    api.verification.queries.getMyCompanyVerification,
    canLoad ? { companyId } : "skip",
  );
  return (
    <VerificationPanel
      companyId={companyId}
      data={data}
      fallbackStatus={verificationStatus}
      kind="company"
      membershipRole={membershipRole}
    />
  );
}

function VerificationPanel({
  kind,
  data,
  fallbackStatus,
  membershipRole,
  professionalId,
  companyId,
}: {
  kind: "professional" | "company";
  fallbackStatus: string;
  data:
    | {
        verificationStatus: string;
        isOwner: boolean;
        requests: VerificationRequest[];
      }
    | undefined;
  membershipRole: string | null;
  professionalId?: Id<"professionals">;
  companyId?: Id<"companies">;
}) {
  const t = useTranslations("verification");
  const listingStatus = data?.verificationStatus ?? fallbackStatus;
  const open = data?.requests.find(
    (request) =>
      request.status === "draft" ||
      request.status === "pending_review" ||
      request.status === "needs_more_information",
  );
  const canSubmit = data?.isOwner === true;
  const loading = data === undefined && membershipRole !== null;
  const alreadyComplete = listingStatus === "professional_verified" || listingStatus === "company_verified";
  const canAddEvidence = canSubmit && !alreadyComplete && open?.status !== "pending_review";
  const history = useMemo(() => data?.requests.filter((request) => request !== open) ?? [], [data, open]);
  const evidenceForm = canAddEvidence ? (
    <OwnerVerificationForm
      kind={kind}
      {...(open ? { openRequest: open } : {})}
      {...(professionalId ? { professionalId } : {})}
      {...(companyId ? { companyId } : {})}
    />
  ) : null;

  return (
    <div className="grid min-w-0 gap-5">
      <VerificationListingStatusCard
        alreadyComplete={alreadyComplete}
        canSubmit={canSubmit}
        listingStatus={listingStatus}
        loading={loading}
      />

      {open || evidenceForm ? (
        <Card>
          <CardHeader className="flex items-center gap-3">
            <span className={overviewIconClass}><FileCheck aria-hidden="true" size={18} /></span>
            <CardTitle>{t(open ? "activeRequest" : "startRequest")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {evidenceForm}
            {open && (
              <RequestCard key={open.requestId} kind={kind} request={open} showActions={canSubmit} />
            )}
          </CardContent>
        </Card>
      ) : null}

      {data && <VerificationHistory kind={kind} requests={history} />}
    </div>
  );
}

function VerificationListingStatusCard({
  alreadyComplete,
  canSubmit,
  listingStatus,
  loading,
}: Readonly<{
  alreadyComplete: boolean;
  canSubmit: boolean;
  listingStatus: string;
  loading: boolean;
}>) {
  const t = useTranslations("verification");
  const ownerGuidance = alreadyComplete ? "alreadyComplete" : "ownerGuide";
  const guidance = canSubmit ? ownerGuidance : "ownerOnly";

  return (
    <Card className="overflow-hidden border-[#c9e0d7]">
      <div className="flex items-start gap-3 bg-linear-to-br from-[#eaf5ef] to-[#f8fbf9] p-4 sm:px-6 sm:py-5">
        <span className={cn(overviewIconClass, "size-10 bg-[#dbeee5]")}><ShieldCheck aria-hidden="true" size={20} /></span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <CardTitle className="text-lg">{t("title")}</CardTitle>
            <span className={cn(badgeClass, listingStatus === "unverified" ? "bg-white text-[#345459]" : "bg-[#dbeee5] text-[#09645f]")}>
              {tx(t, `listingStatus.${listingStatus}`)}
            </span>
          </div>
          <CardDescription className="mt-1">{tx(t, `listingStatusHelp.${listingStatus}`)}</CardDescription>
        </div>
      </div>
      <div className="border-t border-[#dce9e3] px-4 py-3 sm:px-6">
        {loading ? (
          <span className="text-sm text-[#50676b]" role="status">{t("loading")}</span>
        ) : (
          <CardDescription>{t(guidance)}</CardDescription>
        )}
      </div>
    </Card>
  );
}

function RequestStatusBadge({ status }: { status: string }) {
  const t = useTranslations("verification");

  return (
    <span className={cn(badgeClass, requestStatusClasses[status] ?? "bg-[#edf3f1] text-[#345459]")}>
      {tx(t, `status.${status}`)}
    </span>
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
  kind: "professional" | "company";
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
          <p className="font-semibold" id={`verification-level-${row.id}`}>{tx(t, `levels.${getValue()}`)}</p>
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
            <RequestCard kind={kind} request={request} showActions={false} />
          </div>
        ) : null}
        table={table}
      />
    </Card>
  );
}

function OwnerVerificationForm({
  kind,
  openRequest,
  professionalId,
  companyId,
}: {
  kind: "professional" | "company";
  openRequest?: { requestId: string; status: string };
  professionalId?: Id<"professionals">;
  companyId?: Id<"companies">;
}) {
  const t = useTranslations("verification");
  const startProfessional = useMutation(
    api.verification.mutations.startProfessionalVerification,
  );
  const startCompany = useMutation(
    api.verification.mutations.startCompanyVerification,
  );
  const generateUploadUrl = useMutation(
    api.verification.mutations.generateVerificationUploadUrl,
  );
  const attachProfessional = useMutation(
    api.verification.mutations.attachProfessionalVerificationEvidence,
  );
  const attachCompany = useMutation(
    api.verification.mutations.attachCompanyVerificationEvidence,
  );
  const [level, setLevel] = useState<string>(
    kind === "professional" ? "professional" : "company",
  );
  const [statement, setStatement] = useState("");
  const [kindValue, setKindValue] = useState<string>(
    kind === "professional" ? "professional_license" : "company_registration",
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function ensureRequestId() {
    if (openRequest !== undefined) return openRequest.requestId;
    if (kind === "professional" && professionalId) {
      const result = await startProfessional({
        professionalId,
        requestedLevel: level as ProfessionalLevel,
        applicantStatement: statement,
      });
      return result.requestId;
    }
    if (kind === "company" && companyId) {
      const result = await startCompany({
        companyId,
        requestedLevel: level as CompanyLevel,
        applicantStatement: statement,
      });
      return result.requestId;
    }
    throw new Error("Missing target");
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {openRequest === undefined ? (
        <>
          <label className="grid gap-1.5 sm:max-w-sm" htmlFor="verification-level">
            <span className="text-sm font-semibold text-[#345459]">
              {t("requestedLevel")}
            </span>
            <select
              className={fieldClassName}
              id="verification-level"
              onChange={(event) => setLevel(event.target.value)}
              value={level}
            >
              <option value="identity">{t("levels.identity")}</option>
              {kind === "professional" ? (
                <option value="professional">{t("levels.professional")}</option>
              ) : (
                <option value="company">{t("levels.company")}</option>
              )}
            </select>
          </label>
          <label className="grid gap-1.5" htmlFor="verification-statement">
            <span className="text-sm font-semibold text-[#345459]">
              {t("statementLabel")}
            </span>
            <textarea
              className={`${fieldClassName} min-h-28 py-3`}
              id="verification-statement"
              maxLength={2000}
              minLength={20}
              onChange={(event) => setStatement(event.target.value)}
              required
              value={statement}
            />
            <span className="text-xs leading-5 text-[#567176]">{t("statementHelp")}</span>
          </label>
        </>
      ) : null}
      {(openRequest === undefined ||
        openRequest.status === "draft" ||
        openRequest.status === "needs_more_information") && (
        <fieldset className="grid min-w-0 gap-3 rounded-xl border border-[#dce6e3] bg-[#f4f8f7] px-4 pb-4">
          <legend className="px-1 text-sm font-semibold text-[#345459]">{t("uploadLabel")}</legend>
          <label className="sr-only" htmlFor="verification-kind">{t("documentType")}</label>
          <select
            className={cn(fieldClassName, "sm:max-w-sm")}
            id="verification-kind"
            onChange={(event) => setKindValue(event.target.value)}
            value={kindValue}
          >
            <option value="identity_document">{t("kinds.identity_document")}</option>
            {kind === "professional" ? (
              <option value="professional_license">
                {t("kinds.professional_license")}
              </option>
            ) : (
              <option value="company_registration">
                {t("kinds.company_registration")}
              </option>
            )}
            <option value="supporting_document">
              {t("kinds.supporting_document")}
            </option>
          </select>
          <label className="sr-only" htmlFor="verification-file">{t("uploadLabel")}</label>
          <input
            accept=".pdf,image/jpeg,image/png,image/webp"
            aria-describedby="verification-file-help"
            className="min-w-0 max-w-full rounded-lg text-sm text-[#29464b] file:me-3 file:min-h-11 file:rounded-lg file:border file:border-[#c9e0d7] file:bg-white file:px-3 file:font-semibold file:text-[#09645f] focus-visible:outline-2 focus-visible:outline-[#09645f]"
            disabled={busy}
            id="verification-file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              if (!ALLOWED_TYPES.includes(file.type)) {
                setError(t("errors.file"));
                return;
              }
              setBusy(true);
              setError(null);
              void (async () => {
                try {
                  if (openRequest === undefined && statement.trim().length < 20) {
                    setError(t("errors.text"));
                    return;
                  }
                  const requestId = await ensureRequestId();
                  const uploadUrl = await generateUploadUrl({
                    target:
                      kind === "professional"
                        ? {
                            kind: "professional" as const,
                            requestId: requestId as Id<"professionalVerificationRequests">,
                          }
                        : {
                            kind: "company" as const,
                            requestId: requestId as Id<"companyVerificationRequests">,
                          },
                  });
                  const uploaded = await fetch(uploadUrl, {
                    method: "POST",
                    headers: { "Content-Type": file.type },
                    body: file,
                  });
                  if (!uploaded.ok) {
                    setError(t("errors.file"));
                    return;
                  }
                  const { storageId } = (await uploaded.json()) as {
                    storageId: Id<"_storage">;
                  };
                  if (kind === "professional") {
                    await attachProfessional({
                      requestId: requestId as Id<"professionalVerificationRequests">,
                      storageId,
                      kind: kindValue as ProfessionalKind,
                      fileName: file.name,
                      contentType: file.type,
                    });
                  } else {
                    await attachCompany({
                      requestId: requestId as Id<"companyVerificationRequests">,
                      storageId,
                      kind: kindValue as CompanyKind,
                      fileName: file.name,
                      contentType: file.type,
                    });
                  }
                } catch (caught) {
                  setError(t(verificationErrorMessageKey(caught)));
                } finally {
                  setBusy(false);
                }
              })();
            }}
            type="file"
          />
          <span className="text-xs leading-5 text-[#50676b]" id="verification-file-help">{t("uploadHelp")}</span>
        </fieldset>
      )}
      {error ? (
        <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function RequestCard({
  kind,
  request,
  showActions,
}: {
  kind: "professional" | "company";
  request: VerificationRequest;
  showActions: boolean;
}) {
  const t = useTranslations("verification");
  const submitProfessional = useMutation(
    api.verification.mutations.submitProfessionalVerification,
  );
  const submitCompany = useMutation(
    api.verification.mutations.submitCompanyVerification,
  );
  const respondProfessional = useMutation(
    api.verification.mutations.respondToProfessionalVerification,
  );
  const respondCompany = useMutation(
    api.verification.mutations.respondToCompanyVerification,
  );
  const withdrawProfessional = useMutation(
    api.verification.mutations.withdrawProfessionalVerification,
  );
  const withdrawCompany = useMutation(
    api.verification.mutations.withdrawCompanyVerification,
  );
  const removeProfessional = useMutation(
    api.verification.mutations.removeProfessionalVerificationEvidence,
  );
  const removeCompany = useMutation(
    api.verification.mutations.removeCompanyVerificationEvidence,
  );
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mutable =
    request.status === "draft" || request.status === "needs_more_information";

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(t(verificationErrorMessageKey(caught)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-[#142d32]">
          {tx(t, `levels.${request.requestedLevel}`)}
        </span>
        <RequestStatusBadge status={request.status} />
      </div>
      <p className="text-sm leading-6 text-[#50676b]">
        {tx(t, `statusHelp.${request.status}`)}
      </p>
      <p className="text-sm leading-6 text-[#29464b]">
        <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
          {t("yourStatement")}
        </strong>
        <span className="whitespace-pre-wrap wrap-anywhere" dir="auto">{request.applicantStatement}</span>
      </p>
      {request.requestedInfoMessage ? (
        <p className="text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("informationRequested")}
          </strong>
          <span className="whitespace-pre-wrap wrap-anywhere" dir="auto">{request.requestedInfoMessage}</span>
        </p>
      ) : null}
      {request.applicantResponse ? (
        <p className="text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("yourResponse")}
          </strong>
          <span className="whitespace-pre-wrap wrap-anywhere" dir="auto">{request.applicantResponse}</span>
        </p>
      ) : null}
      {request.decisionReason ? (
        <p className="text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("decisionReason")}
          </strong>
          <span className="whitespace-pre-wrap wrap-anywhere" dir="auto">{request.decisionReason}</span>
        </p>
      ) : null}
      {request.evidence && request.evidence.length > 0 ? (
        <ul className="grid gap-2 rounded-xl border border-[#dce6e3] px-3 py-2">
          {request.evidence.map((file) => (
            <li
              className="flex flex-wrap items-center justify-between gap-2 text-sm"
              key={file.evidenceId}
            >
              <a
                className="inline-flex min-h-11 items-center font-semibold wrap-anywhere text-[#09645f] underline-offset-4 hover:underline"
                href={`/api/verification-evidence/${kind}/${file.evidenceId}`}
              >
                {file.fileName}
              </a>
              <span className="text-xs text-[#567176]">
                {tx(t, `kinds.${file.kind}`)}
              </span>
              {showActions && mutable ? (
                <button
                  className="min-h-11 rounded-lg px-2 text-xs font-bold text-[#9b2c2c] hover:bg-[#fdecec]"
                  disabled={busy}
                  onClick={() => {
                    void run(() =>
                      kind === "professional"
                        ? removeProfessional({
                            evidenceId:
                              file.evidenceId as Id<"professionalVerificationEvidence">,
                          })
                        : removeCompany({
                            evidenceId:
                              file.evidenceId as Id<"companyVerificationEvidence">,
                          }),
                    );
                  }}
                  type="button"
                >
                  {t("removeFile")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {showActions && request.status === "draft" ? (
        <button
          className={cn(primaryButtonClassName, "justify-self-start rounded-lg")}
          disabled={busy}
          onClick={() => {
            void run(() =>
              kind === "professional"
                ? submitProfessional({
                    requestId:
                      request.requestId as Id<"professionalVerificationRequests">,
                  })
                : submitCompany({
                    requestId: request.requestId as Id<"companyVerificationRequests">,
                  }),
            );
          }}
          type="button"
        >
          {t("submit")}
        </button>
      ) : null}
      {showActions && request.status === "needs_more_information" ? (
        <>
          <label className="grid gap-1.5" htmlFor={`verification-response-${request.requestId}`}>
            <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
              {t("responseLabel")}
            </span>
            <textarea
              className={`${fieldClassName} min-h-24 py-3`}
              id={`verification-response-${request.requestId}`}
              onChange={(event) => setResponse(event.target.value)}
              value={response}
            />
          </label>
          <button
            className={cn(primaryButtonClassName, "justify-self-start rounded-lg")}
            disabled={busy}
            onClick={() => {
              void run(() =>
                kind === "professional"
                  ? respondProfessional({
                      requestId:
                        request.requestId as Id<"professionalVerificationRequests">,
                      response,
                    })
                  : respondCompany({
                      requestId:
                        request.requestId as Id<"companyVerificationRequests">,
                      response,
                    }),
              );
            }}
            type="button"
          >
            {t("sendResponse")}
          </button>
        </>
      ) : null}
      {showActions &&
      (request.status === "draft" ||
        request.status === "pending_review" ||
        request.status === "needs_more_information") ? (
        <button
          className={cn(secondaryButtonClassName, "justify-self-start rounded-lg")}
          disabled={busy}
          onClick={() => {
            void run(() =>
              kind === "professional"
                ? withdrawProfessional({
                    requestId:
                      request.requestId as Id<"professionalVerificationRequests">,
                  })
                : withdrawCompany({
                    requestId: request.requestId as Id<"companyVerificationRequests">,
                  }),
            );
          }}
          type="button"
        >
          {t("withdraw")}
        </button>
      ) : null}
      {error ? (
        <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">
          {error}
        </p>
      ) : null}
    </article>
  );
}
