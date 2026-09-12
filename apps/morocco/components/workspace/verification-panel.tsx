"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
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
        requests: Array<{
          requestId: string;
          requestedLevel: string;
          status: string;
          applicantStatement: string;
          requestedInfoMessage?: string;
          applicantResponse?: string;
          decisionReason?: string;
          evidence?: Array<{
            evidenceId: string;
            kind: string;
            fileName: string;
            contentType: string;
            byteSize: number;
          }>;
        }>;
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
  const canSubmit = membershipRole === "owner";

  return (
    <DashboardSection
      description={t("lead")}
      title={t("title")}
    >
      {data === undefined && membershipRole !== null ? (
        <p className="text-sm text-[#567176]">{t("loading")}</p>
      ) : (
        <>
          <p>
            <span className="inline-flex min-h-8 items-center rounded-full border border-[#d5dddf] bg-[#f4f6f6] px-3 text-[0.72rem] font-[740] tracking-[0.06em] text-[#29464b] uppercase">
              {tx(t, `listingStatus.${listingStatus}`)}
            </span>
          </p>
          <p className="text-sm leading-6 text-[#567176]">
            {tx(t, `listingStatusHelp.${listingStatus}`)}
          </p>
          {canSubmit ? (
            <OwnerVerificationForm
              kind={kind}
              verificationStatus={listingStatus}
              {...(open
                ? { openRequest: { requestId: open.requestId, status: open.status } }
                : {})}
              {...(professionalId ? { professionalId } : {})}
              {...(companyId ? { companyId } : {})}
            />
          ) : (
            <p className="text-sm leading-6 text-[#567176]">{t("ownerOnly")}</p>
          )}
          {open ? (
            <RequestCard
              kind={kind}
              request={open}
              showActions={canSubmit}
            />
          ) : null}
          {(data?.requests ?? [])
            .filter((request) => request !== open)
            .length > 0 ? (
            <div className="grid gap-3">
              <h3 className="text-sm font-bold text-[#171d1f]">{t("history")}</h3>
              {(data?.requests ?? [])
                .filter((request) => request !== open)
                .map((request) => (
                  <RequestCard
                    key={request.requestId}
                    kind={kind}
                    request={request}
                    showActions={false}
                  />
                ))}
            </div>
          ) : null}
        </>
      )}
    </DashboardSection>
  );
}

function OwnerVerificationForm({
  kind,
  openRequest,
  professionalId,
  companyId,
  verificationStatus,
}: {
  kind: "professional" | "company";
  openRequest?: { requestId: string; status: string };
  professionalId?: Id<"professionals">;
  companyId?: Id<"companies">;
  verificationStatus: string;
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
  const alreadyComplete =
    verificationStatus === "professional_verified" ||
    verificationStatus === "company_verified";

  if (alreadyComplete) {
    return <p className="text-sm leading-6 text-[#0f6b54]">{t("alreadyComplete")}</p>;
  }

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
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {openRequest === undefined ? (
        <>
          <label className="grid gap-1.5" htmlFor="verification-level">
            <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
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
            <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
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
        <label className="grid gap-1.5" htmlFor="verification-file">
          <span className="text-xs font-bold tracking-[0.05em] text-[#567176] uppercase">
            {t("uploadLabel")}
          </span>
          <select
            className={fieldClassName}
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
          <input
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="text-sm text-[#29464b]"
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
          <span className="text-xs leading-5 text-[#567176]">{t("uploadHelp")}</span>
        </label>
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
  request: {
    requestId: string;
    requestedLevel: string;
    status: string;
    applicantStatement: string;
    requestedInfoMessage?: string;
    applicantResponse?: string;
    decisionReason?: string;
    evidence?: Array<{
      evidenceId: string;
      kind: string;
      fileName: string;
    }>;
  };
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
    <article className="grid gap-3 rounded-2xl border border-[#142d3212] bg-[#fcfcfa] px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-8 items-center rounded-full border border-[#087f7840] bg-[#eefaf7] px-3 text-[0.72rem] font-[740] tracking-[0.06em] text-[#09645f] uppercase">
          {tx(t, `status.${request.status}`)}
        </span>
        <span className="text-xs font-bold tracking-[0.04em] text-[#567176] uppercase">
          {tx(t, `levels.${request.requestedLevel}`)}
        </span>
      </div>
      <p className="text-sm leading-6 text-[#29464b]">
        {tx(t, `statusHelp.${request.status}`)}
      </p>
      <p className="text-sm leading-6 text-[#29464b]">
        <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
          {t("yourStatement")}
        </strong>
        {request.applicantStatement}
      </p>
      {request.requestedInfoMessage ? (
        <p className="text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("informationRequested")}
          </strong>
          {request.requestedInfoMessage}
        </p>
      ) : null}
      {request.applicantResponse ? (
        <p className="text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("yourResponse")}
          </strong>
          {request.applicantResponse}
        </p>
      ) : null}
      {request.decisionReason ? (
        <p className="text-sm leading-6 text-[#29464b]">
          <strong className="block text-xs tracking-[0.05em] text-[#567176] uppercase">
            {t("decisionReason")}
          </strong>
          {request.decisionReason}
        </p>
      ) : null}
      {request.evidence ? (
        <ul className="grid gap-2">
          {request.evidence.map((file) => (
            <li
              className="flex flex-wrap items-center justify-between gap-2 text-sm"
              key={file.evidenceId}
            >
              <a
                className="font-semibold text-[#09645f] underline-offset-4 hover:underline"
                href={`/api/verification-evidence/${kind}/${file.evidenceId}`}
              >
                {file.fileName}
              </a>
              <span className="text-xs text-[#567176]">
                {tx(t, `kinds.${file.kind}`)}
              </span>
              {showActions && mutable ? (
                <button
                  className="text-xs font-bold text-[#9b2c2c]"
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
          className={primaryButtonClassName}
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
            className={primaryButtonClassName}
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
          className={secondaryButtonClassName}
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
