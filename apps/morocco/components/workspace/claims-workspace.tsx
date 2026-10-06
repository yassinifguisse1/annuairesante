"use client";

import type { FunctionReturnType } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RequireAuth } from "@/components/workspace/require-auth";
import {
  cardClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { claimErrorMessageKey } from "@/lib/claim-errors";
import { pathnames } from "@/routing/pathnames";

type ClaimKind = "professional" | "company";
type Claim = FunctionReturnType<typeof api.claims.queries.getMyClaims>[number];
type ClaimStatus = Claim["status"];

const STATUS_ORDER: ClaimStatus[] = [
  "needs_more_information",
  "pending_review",
  "approved",
  "rejected",
  "withdrawn",
  "superseded",
];

export function ClaimsWorkspace() {
  return (
    <RequireAuth>
      <ClaimsWorkspaceContent />
    </RequireAuth>
  );
}

function ClaimsWorkspaceContent() {
  const t = useTranslations("claims");
  const locale = useLocale();
  const claims = useQuery(api.claims.queries.getMyClaims, {});
  const [kind, setKind] = useState<ClaimKind>("professional");
  const [slug, setSlug] = useState("");
  const [searchedSlug, setSearchedSlug] = useState("");
  const [statement, setStatement] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [selfAttestation, setSelfAttestation] = useState(false);
  const [relationship, setRelationship] = useState<
    "owner" | "manager" | "authorized_representative"
  >("owner");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const professionalCandidate = useQuery(
    api.claims.queries.lookupProfessionalClaimCandidate,
    kind === "professional" && searchedSlug ? { slug: searchedSlug } : "skip",
  );
  const companyCandidate = useQuery(
    api.claims.queries.lookupCompanyClaimCandidate,
    kind === "company" && searchedSlug ? { slug: searchedSlug } : "skip",
  );
  const submitProfessional = useMutation(
    api.claims.mutations.submitProfessionalClaim,
  );
  const submitCompany = useMutation(api.claims.mutations.submitCompanyClaim);
  const candidate =
    kind === "professional" ? professionalCandidate : companyCandidate;
  const candidateLoading = searchedSlug.length > 0 && candidate === undefined;

  async function submitClaim() {
    if (!candidate?.claimable) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const result =
        kind === "professional"
          ? await submitProfessional({
              slug: candidate.slug,
              claimantSelfAttestation: selfAttestation,
              claimantStatement: statement,
              ...(contactEmail.trim() ? { contactEmail } : {}),
              ...(contactPhone.trim() ? { contactPhone } : {}),
            })
          : await submitCompany({
              slug: candidate.slug,
              claimantRelationship: relationship,
              claimantStatement: statement,
              ...(contactEmail.trim() ? { contactEmail } : {}),
              ...(contactPhone.trim() ? { contactPhone } : {}),
            });
      setNotice(t(result.created ? "submitted" : "duplicateOpen"));
      setStatement("");
      setContactEmail("");
      setContactPhone("");
      setSelfAttestation(false);
      setSearchedSlug("");
      setSlug("");
    } catch (caught) {
      setError(t(claimErrorMessageKey(caught)));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-[64rem] gap-8">
      <header>
        <Link
          className="text-sm font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={pathnames.workspaceHome}
        >
          {t("backToWorkspace")}
        </Link>
        <p className="mt-6 text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,3rem)] leading-[1.05] font-medium tracking-[-0.05em] text-[#171d1f] [text-wrap:balance]">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-[46rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">
          {t("lead")}
        </p>
      </header>

      <section aria-labelledby="claim-listing-title" className={cardClassName}>
        <h2
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.45rem] font-medium tracking-[-0.025em] text-[#171d1f]"
          id="claim-listing-title"
        >
          {t("claimListing")}
        </h2>
        <p className="mt-2 max-w-[44rem] text-sm leading-6 text-[#567176]">
          {t("lookupHelp")}
        </p>
        <form
          className="mt-6 grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            setNotice(null);
            setSearchedSlug(slug.trim());
          }}
        >
          <div className="grid gap-4 min-[680px]:grid-cols-[14rem_1fr_auto] min-[680px]:items-end">
            <label className="grid gap-1.5" htmlFor="claim-type">
              <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                {t("listingType")}
              </span>
              <Select
                onValueChange={(value: ClaimKind) => {
                  setKind(value);
                  setSearchedSlug("");
                  setError(null);
                }}
                value={kind}
              >
                <SelectTrigger
                  className={`${fieldClassName} group/select`}
                  id="claim-type"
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
            <label className="grid gap-1.5" htmlFor="claim-slug">
              <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                {t("slug")}
              </span>
              <input
                autoComplete="off"
                className={fieldClassName}
                dir="ltr"
                id="claim-slug"
                maxLength={120}
                name="claim-slug"
                onChange={(event) => setSlug(event.target.value)}
                placeholder={t("slugPlaceholder")}
                required
                spellCheck={false}
                value={slug}
              />
            </label>
            <button
              className={secondaryButtonClassName}
              disabled={slug.trim().length === 0}
              type="submit"
            >
              <Search aria-hidden="true" size={16} />
              {t("findListing")}
            </button>
          </div>
        </form>

        {candidateLoading ? (
          <p aria-live="polite" className="mt-5 text-sm text-[#567176]">
            {t("searching")}
          </p>
        ) : searchedSlug && candidate === null ? (
          <p
            className="mt-5 rounded-xl bg-[#fff8ed] px-4 py-3 text-sm font-semibold text-[#7a4c13]"
            role="status"
          >
            {t("notFound")}
          </p>
        ) : candidate ? (
          <div className="mt-5 rounded-2xl border border-[#087f7824] bg-[#f4fbf9] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-lg font-bold text-[#171d1f]">
                  {candidate.displayName}
                </p>
                <p className="mt-1 break-all text-sm text-[#567176]" dir="ltr">
                  {candidate.slug}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  candidate.claimable
                    ? "bg-[#d7f2ec] text-[#09645f]"
                    : "bg-[#edf0f0] text-[#465d61]"
                }`}
              >
                {t(candidate.claimable ? "claimable" : "alreadyManaged")}
              </span>
            </div>

            {candidate.claimable ? (
              <form
                className="mt-5 grid gap-4 border-t border-[#087f781c] pt-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submitClaim();
                }}
              >
                {kind === "professional" ? (
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-[#142d3218] bg-white px-4 py-3 text-sm leading-6 text-[#29464b]">
                    <input
                      checked={selfAttestation}
                      className="mt-1 size-4 accent-[#087f78]"
                      name="claimant-self-attestation"
                      onChange={(event) =>
                        setSelfAttestation(event.target.checked)
                      }
                      required
                      type="checkbox"
                    />
                    <span>{t("selfAttestation")}</span>
                  </label>
                ) : (
                  <label className="grid gap-1.5" htmlFor="claim-relationship">
                    <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                      {t("relationshipLabel")}
                    </span>
                    <Select
                      onValueChange={(
                        value:
                          "owner" | "manager" | "authorized_representative",
                      ) => setRelationship(value)}
                      value={relationship}
                    >
                      <SelectTrigger
                        className={`${fieldClassName} group/select`}
                        id="claim-relationship"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="owner">
                          {t("relationship.owner")}
                        </SelectItem>
                        <SelectItem value="manager">
                          {t("relationship.manager")}
                        </SelectItem>
                        <SelectItem value="authorized_representative">
                          {t("relationship.authorized_representative")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                )}
                <label className="grid gap-1.5" htmlFor="claimant-statement">
                  <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                    {t("statementLabel")}
                  </span>
                  <textarea
                    autoComplete="off"
                    className={`${fieldClassName} min-h-32 py-3`}
                    id="claimant-statement"
                    maxLength={2000}
                    minLength={20}
                    name="claimant-statement"
                    onChange={(event) => setStatement(event.target.value)}
                    placeholder={t("statementPlaceholder")}
                    required
                    value={statement}
                  />
                  <span className="text-xs leading-5 text-[#6b8185]">
                    {t("statementHelp")}
                  </span>
                </label>
                <div className="grid gap-4 min-[680px]:grid-cols-2">
                  <label className="grid gap-1.5" htmlFor="claim-contact-email">
                    <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                      {t("emailOptional")}
                    </span>
                    <input
                      autoComplete="email"
                      className={fieldClassName}
                      id="claim-contact-email"
                      maxLength={254}
                      name="claim-contact-email"
                      onChange={(event) => setContactEmail(event.target.value)}
                      spellCheck={false}
                      type="email"
                      value={contactEmail}
                    />
                  </label>
                  <label className="grid gap-1.5" htmlFor="claim-contact-phone">
                    <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                      {t("phoneOptional")}
                    </span>
                    <input
                      autoComplete="tel"
                      className={fieldClassName}
                      id="claim-contact-phone"
                      inputMode="tel"
                      maxLength={40}
                      name="claim-contact-phone"
                      onChange={(event) => setContactPhone(event.target.value)}
                      type="tel"
                      value={contactPhone}
                    />
                  </label>
                </div>
                <p className="text-xs leading-5 text-[#6b8185]">
                  {t("privacyNote")}
                </p>
                <button
                  className={`${primaryButtonClassName} w-fit`}
                  disabled={submitting}
                  type="submit"
                >
                  {submitting ? t("submitting") : t("submitClaim")}
                </button>
              </form>
            ) : (
              <p className="mt-4 text-sm leading-6 text-[#567176]">
                {t("managedHelp")}
              </p>
            )}
          </div>
        ) : null}

        <div aria-live="polite" className="mt-4">
          {error ? (
            <p
              className="rounded-xl bg-[#fff5f5] px-4 py-3 text-sm font-semibold text-[#9b2c2c]"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-xl bg-[#edf9f5] px-4 py-3 text-sm font-semibold text-[#09645f]">
              {notice}
            </p>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="my-claims-title">
        <h2
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.55rem] font-medium tracking-[-0.03em] text-[#171d1f]"
          id="my-claims-title"
        >
          {t("myClaims")}
        </h2>
        {claims === undefined ? (
          <p aria-live="polite" className="mt-4 text-sm text-[#567176]">
            {t("loadingClaims")}
          </p>
        ) : claims.length === 0 ? (
          <div className={`${cardClassName} mt-4`}>
            <p className="text-sm leading-6 text-[#567176]">
              {t("emptyClaims")}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-7">
            {STATUS_ORDER.map((status) => {
              const rows = claims.filter((claim) => claim.status === status);
              return rows.length > 0 ? (
                <section
                  aria-labelledby={`claim-status-${status}`}
                  key={status}
                >
                  <h3
                    className="text-sm font-[740] tracking-[0.06em] text-[#567176] uppercase"
                    id={`claim-status-${status}`}
                  >
                    {t(`status.${status}`)} ({rows.length})
                  </h3>
                  <div className="mt-3 grid gap-4">
                    {rows.map((claim) => (
                      <ClaimCard
                        claim={claim}
                        key={claim.claimId}
                        locale={locale}
                      />
                    ))}
                  </div>
                </section>
              ) : null;
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function ClaimCard({ claim, locale }: { claim: Claim; locale: string }) {
  const t = useTranslations("claims");
  const withdrawProfessional = useMutation(
    api.claims.mutations.withdrawProfessionalClaim,
  );
  const withdrawCompany = useMutation(
    api.claims.mutations.withdrawCompanyClaim,
  );
  const respondProfessional = useMutation(
    api.claims.mutations.respondToProfessionalClaim,
  );
  const respondCompany = useMutation(
    api.claims.mutations.respondToCompanyClaim,
  );
  const [response, setResponse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      if (claim.type === "professional") {
        await withdrawProfessional({ claimId: claim.claimId });
      } else {
        await withdrawCompany({ claimId: claim.claimId });
      }
    } catch (caught) {
      setError(t(claimErrorMessageKey(caught)));
    } finally {
      setBusy(false);
    }
  }

  async function respond() {
    setBusy(true);
    setError(null);
    try {
      if (claim.type === "professional") {
        await respondProfessional({ claimId: claim.claimId, response });
      } else {
        await respondCompany({ claimId: claim.claimId, response });
      }
      setResponse("");
    } catch (caught) {
      setError(t(claimErrorMessageKey(caught)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={cardClassName}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-lg font-bold text-[#171d1f]">
            {claim.displayName}
          </p>
          <p className="mt-1 text-sm text-[#567176]">
            {t(`type.${claim.type}`)} · {formatDate(claim.submittedAt, locale)}
          </p>
        </div>
        <span className="rounded-full bg-[#edf6f4] px-3 py-1 text-xs font-bold text-[#09645f]">
          {t(`status.${claim.status}`)}
        </span>
      </div>
      <p className="mt-3 text-sm leading-6 text-[#567176]">
        {t(`statusHelp.${claim.status}`)}
      </p>
      {claim.type === "company" ? (
        <p className="mt-4 text-sm text-[#29464b]">
          <strong>{t("relationshipLabel")}:</strong>{" "}
          {t(`relationship.${claim.claimantRelationship}`)}
        </p>
      ) : null}
      <div className="mt-4 rounded-xl bg-[#f7f8f7] px-4 py-3">
        <p className="text-xs font-bold tracking-[0.05em] text-[#6b8185] uppercase">
          {t("yourStatement")}
        </p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#29464b]">
          {claim.claimantStatement}
        </p>
      </div>
      {claim.requestedInfoMessage ? (
        <div className="mt-4 rounded-xl border border-[#d69e2e33] bg-[#fffaf0] px-4 py-3">
          <p className="text-xs font-bold tracking-[0.05em] text-[#7a4c13] uppercase">
            {t("informationRequested")}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#5f431f]">
            {claim.requestedInfoMessage}
          </p>
        </div>
      ) : null}
      {claim.claimantResponse ? (
        <div className="mt-4 rounded-xl bg-[#edf9f5] px-4 py-3">
          <p className="text-xs font-bold tracking-[0.05em] text-[#09645f] uppercase">
            {t("yourResponse")}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#29464b]">
            {claim.claimantResponse}
          </p>
        </div>
      ) : null}
      {claim.decisionReason ? (
        <div className="mt-4 rounded-xl bg-[#fff5f5] px-4 py-3">
          <p className="text-xs font-bold tracking-[0.05em] text-[#9b2c2c] uppercase">
            {t("decisionReason")}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#6f3131]">
            {claim.decisionReason}
          </p>
        </div>
      ) : null}
      {claim.status === "needs_more_information" ? (
        <form
          className="mt-5 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void respond();
          }}
        >
          <label className="grid gap-1.5" htmlFor={`claim-response-${claim.claimId}`}>
            <span className="text-sm font-bold text-[#29464b]">
              {t("responseLabel")}
            </span>
            <textarea
              autoComplete="off"
              className={`${fieldClassName} min-h-28 py-3`}
              id={`claim-response-${claim.claimId}`}
              maxLength={2000}
              name={`claim-response-${claim.claimId}`}
              onChange={(event) => setResponse(event.target.value)}
              required
              value={response}
            />
          </label>
          <button
            className={`${primaryButtonClassName} w-fit`}
            disabled={busy}
            type="submit"
          >
            {busy ? t("saving") : t("sendResponse")}
          </button>
        </form>
      ) : null}
      {claim.status === "pending_review" ||
      claim.status === "needs_more_information" ? (
        <button
          className={`${secondaryButtonClassName} mt-5`}
          disabled={busy}
          onClick={() => void withdraw()}
          type="button"
        >
          {t("withdraw")}
        </button>
      ) : null}
      {claim.status === "approved" ? (
        <Link
          className={`${primaryButtonClassName} mt-5 w-fit`}
          href={
            claim.type === "professional"
              ? pathnames.workspaceProfessional(claim.slug)
              : pathnames.workspaceCompany(claim.slug)
          }
        >
          {t("manageListing")}
          <ArrowUpRight
            aria-hidden="true"
            className="rtl:-scale-x-100"
            size={16}
          />
        </Link>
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
