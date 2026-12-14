"use client";

import type { FunctionReturnType } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Building2,
  ClipboardList,
  Search,
  Stethoscope,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { ClaimRequestsSkeleton } from "@/components/loading/account-skeletons";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ManagedListingContact } from "@/components/workspace/managed-listing-contact";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { claimErrorMessageKey } from "@/lib/claim-errors";
import { onboardingHref, readClaimPrefill } from "@/lib/claim-links";
import { pathnames } from "@/routing/pathnames";

type Candidate = FunctionReturnType<
  typeof api.claims.queries.searchClaimCandidates
>[number];
type ClaimKind = Candidate["type"];
type Claim = FunctionReturnType<typeof api.claims.queries.getMyClaims>[number];
type ClaimStatus = Claim["status"];
type CompanyRelationship = Extract<
  Claim,
  { type: "company" }
>["claimantRelationship"];
type StatusFilter = ClaimStatus | "all";

const STATUS_STYLES = {
  needs_more_information: "border-[#ead1ac] bg-[#fff5e7] text-[#784910]",
  pending_review: "border-[#d3dfef] bg-[#edf3fc] text-[#2f4f78]",
  approved: "border-[#c6e6d7] bg-[#e9f7ef] text-[#126044]",
  rejected: "border-[#f0d5d5] bg-[#fff1f1] text-[#8a3737]",
  withdrawn: "border-[#dce6e3] bg-[#f3f6f5] text-[#465d61]",
  superseded: "border-[#dce6e3] bg-[#f3f6f5] text-[#465d61]",
} satisfies Record<ClaimStatus, string>;

const labelClassName = "text-sm font-semibold text-[#29464b]";

function isOpenClaim(claim: Claim) {
  return (
    claim.status === "needs_more_information" ||
    claim.status === "pending_review"
  );
}

function compareClaims(left: Claim, right: Claim) {
  return (
    Number(right.status === "needs_more_information") -
      Number(left.status === "needs_more_information") ||
    right.updatedAt - left.updatedAt
  );
}

export function ClaimsWorkspace() {
  const t = useTranslations("claims");
  const claims = useQuery(api.claims.queries.getMyClaims, {});
  const [status, setStatus] = useState<StatusFilter>("all");

  return (
    <div className="grid w-full min-w-0 gap-7 md:gap-9">
      <header>
        <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,3rem)] leading-tight font-semibold tracking-[-0.045em] text-[#142d32]">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-[66ch] text-sm leading-6 text-[#50676b] sm:text-base">
          {t("lead")}
        </p>
      </header>
      <ClaimListingSearch
        claims={claims}
        onSubmitted={() => setStatus("all")}
        onViewClaim={setStatus}
      />
      <ClaimHistory
        claims={claims}
        status={status}
        onStatusChange={setStatus}
      />
    </div>
  );
}

function ClaimListingSearch({
  claims,
  onSubmitted,
  onViewClaim,
}: {
  claims: Claim[] | undefined;
  onSubmitted: () => void;
  onViewClaim: (status: ClaimStatus) => void;
}) {
  const t = useTranslations("claims");
  const searchParams = useSearchParams();
  // `?type=&slug=` from a public profile or onboarding preselects that listing:
  // the exact slug match is always part of the search results.
  const [prefill] = useState(() => readClaimPrefill(searchParams));
  const [kind, setKind] = useState<ClaimKind>(prefill?.kind ?? "professional");
  const [search, setSearch] = useState(prefill?.slug ?? "");
  const [submittedSearch, setSubmittedSearch] = useState(prefill?.slug ?? "");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    prefill?.slug ?? null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const results = useQuery(
    api.claims.queries.searchClaimCandidates,
    submittedSearch ? { type: kind, search: submittedSearch } : "skip",
  );
  const openClaims = new Map(
    claims
      ?.filter(isOpenClaim)
      .map((claim) => [`${claim.type}:${claim.slug}`, claim]),
  );
  const selectedListing = results?.find(
    (listing) =>
      listing.slug === selectedSlug &&
      // A prefilled listing with an open claim shows its status in the list.
      !openClaims.has(`${listing.type}:${listing.slug}`),
  );

  return (
    <section aria-labelledby="claim-listing-title">
      <Card>
        <CardHeader>
          <CardTitle id="claim-listing-title" className="text-lg">
            {t("claimListing")}
          </CardTitle>
          <CardDescription>{t("lookupHelp")}</CardDescription>
        </CardHeader>
        {selectedListing ? (
          <ClaimRequestForm
            candidate={selectedListing}
            key={`${selectedListing.type}:${selectedListing.slug}`}
            onBack={() => setSelectedSlug(null)}
            onSubmitted={(created) => {
              setNotice(t(created ? "submitted" : "duplicateOpen"));
              setSelectedSlug(null);
              setSubmittedSearch("");
              setSearch("");
              onSubmitted();
            }}
          />
        ) : (
          <CardContent className="grid gap-4 pt-5">
            <form
              aria-labelledby="claim-listing-title"
              className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_auto] xl:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                setNotice(null);
                setSelectedSlug(null);
                setSubmittedSearch(search.trim());
              }}
              role="search"
            >
              <label className="grid min-w-0 gap-1.5" htmlFor="claim-type">
                <span className={labelClassName}>{t("listingType")}</span>
                <Select
                  onValueChange={(value: ClaimKind) => {
                    setKind(value);
                    setSubmittedSearch("");
                    setSelectedSlug(null);
                    setNotice(null);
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
              <label className="grid min-w-0 gap-1.5" htmlFor="claim-listing-name">
                <span className={labelClassName}>{t("listingName")}</span>
                <input
                  autoComplete="off"
                  className={fieldClassName}
                  dir="auto"
                  id="claim-listing-name"
                  maxLength={120}
                  minLength={2}
                  name="listing"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("listingPlaceholder")}
                  required
                  type="search"
                  value={search}
                />
              </label>
              <button
                className={`${primaryButtonClassName} sm:col-span-2 sm:w-fit xl:col-span-1`}
                disabled={search.trim().length < 2}
                type="submit"
              >
                <Search aria-hidden="true" size={16} />
                {t("findListing")}
              </button>
            </form>

            {notice ? (
              <output
                className="block rounded-xl bg-[#edf9f5] px-4 py-3 text-sm font-semibold text-[#09645f]"
              >
                {notice}
              </output>
            ) : null}

            {submittedSearch ? (
              <div aria-live="polite" className="grid gap-2">
                {results === undefined ? (
                  <p className="text-sm text-[#50676b]">{t("searching")}</p>
                ) : results.length === 0 ? (
                  <ClaimNotFound kind={kind} />
                ) : (
                  <>
                    <h3 className="text-sm font-semibold text-[#29464b]">
                      {t("matchingListings")}
                    </h3>
                    <ul className="divide-y divide-[#dce6e3] rounded-xl border border-[#dce6e3]">
                      {results.map((listing) => (
                        <CandidateRow
                          key={listing.slug}
                          listing={listing}
                          openClaim={openClaims.get(
                            `${listing.type}:${listing.slug}`,
                          )}
                          onSelect={() => setSelectedSlug(listing.slug)}
                          onViewClaim={onViewClaim}
                        />
                      ))}
                    </ul>
                    <ClaimSearchFootnote kind={kind} />
                  </>
                )}
              </div>
            ) : null}
          </CardContent>
        )}
      </Card>
    </section>
  );
}

function CandidateRow({
  listing,
  openClaim,
  onSelect,
  onViewClaim,
}: {
  listing: Candidate;
  openClaim: Claim | undefined;
  onSelect: () => void;
  onViewClaim: (status: ClaimStatus) => void;
}) {
  const t = useTranslations("claims");
  const Icon = listing.type === "professional" ? Stethoscope : Building2;
  const href =
    listing.type === "professional"
      ? pathnames.professional(listing.slug)
      : pathnames.company(listing.slug);

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-3 sm:px-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eaf4f1] text-[#09645f]">
          <Icon aria-hidden="true" size={17} />
        </span>
        <div className="min-w-0">
          <p
            className="break-words text-sm font-semibold text-[#142d32]"
            dir="auto"
          >
            {listing.displayName}
          </p>
          <Link
            aria-label={t("publicListingLink", { name: listing.displayName })}
            className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
            href={href}
            rel="noopener noreferrer"
            target="_blank"
          >
            {t("viewListing")}
            <ArrowUpRight
              aria-hidden="true"
              className="rtl:-scale-x-100"
              size={13}
            />
          </Link>
        </div>
      </div>
      {openClaim ? (
        <a
          aria-label={t("viewRequest", {
            name: listing.displayName,
            status: t(`status.${openClaim.status}`),
          })}
          href="#my-claims-title"
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
          onClick={() => onViewClaim(openClaim.status)}
        >
          <Badge className={STATUS_STYLES[openClaim.status]}>
            {t(`status.${openClaim.status}`)}
          </Badge>
        </a>
      ) : listing.claimable ? (
        <button
          aria-label={t("startClaimFor", { name: listing.displayName })}
          className={secondaryButtonClassName}
          onClick={onSelect}
          type="button"
        >
          {t("startClaim")}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-[#dce6e3] bg-[#f3f6f5] text-[#465d61]">
            {t("alreadyManaged")}
          </Badge>
          <ManagedListingContact
            name={listing.displayName}
            slug={listing.slug}
            variant="inline"
          />
        </div>
      )}
    </li>
  );
}

function ClaimNotFound({ kind }: { kind: ClaimKind }) {
  const t = useTranslations("claims");
  const flow = useTranslations("claimFlow");
  return (
    <div className="grid gap-3 rounded-xl border border-[#dce6e3] bg-[#f6f9f8] px-4 py-3 text-sm text-[#465d61]">
      <p>{t("notFound")}</p>
      <p>{flow("draftsNotClaimable")}</p>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>{flow("notFoundCreatePrompt")}</span>
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-[#09645f] underline underline-offset-4 hover:text-[#074c48]"
          href={onboardingHref(kind)}
        >
          {flow("createListing")}
        </Link>
      </p>
    </div>
  );
}

function ClaimSearchFootnote({ kind }: { kind: ClaimKind }) {
  const flow = useTranslations("claimFlow");
  return (
    <p className="text-xs leading-5 text-[#6b8185]">
      {flow("draftsNotClaimable")}{" "}
      <Link
        className="font-semibold text-[#09645f] underline underline-offset-4"
        href={onboardingHref(kind)}
      >
        {flow("createListing")}
      </Link>
    </p>
  );
}

function ClaimRequestForm({
  candidate,
  onBack,
  onSubmitted,
}: {
  candidate: Candidate;
  onBack: () => void;
  onSubmitted: (created: boolean) => void;
}) {
  const t = useTranslations("claims");
  const [statement, setStatement] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [selfAttestation, setSelfAttestation] = useState(false);
  const [relationship, setRelationship] =
    useState<CompanyRelationship>("owner");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const submitProfessional = useMutation(
    api.claims.mutations.submitProfessionalClaim,
  );
  const submitCompany = useMutation(api.claims.mutations.submitCompanyClaim);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function submitClaim() {
    if (!candidate.claimable || submitting) return;
    setSubmitting(true);
    setError(null);
    const evidence = {
      slug: candidate.slug,
      claimantStatement: statement,
      ...(contactEmail.trim() ? { contactEmail } : {}),
      ...(contactPhone.trim() ? { contactPhone } : {}),
    };
    try {
      const result =
        candidate.type === "professional"
          ? await submitProfessional({
              ...evidence,
              claimantSelfAttestation: selfAttestation,
            })
          : await submitCompany({
              ...evidence,
              claimantRelationship: relationship,
            });
      onSubmitted(result.created);
    } catch (caught) {
      setError(t(claimErrorMessageKey(caught)));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CardContent className="grid gap-5 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce6e3] bg-[#f6f9f8] px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#50676b]">
            {t(`type.${candidate.type}`)}
          </p>
          <h3
            className="break-words font-semibold text-[#142d32]"
            dir="auto"
            ref={heading}
            tabIndex={-1}
          >
            {candidate.displayName}
          </h3>
        </div>
        <button
          className={secondaryButtonClassName}
          disabled={submitting}
          onClick={onBack}
          type="button"
        >
          {t("changeListing")}
        </button>
      </div>
      {candidate.claimable ? (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submitClaim();
          }}
        >
          {candidate.type === "professional" ? (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-[#142d3218] bg-white px-4 py-3 text-sm leading-6 text-[#29464b]">
              <input
                checked={selfAttestation}
                className="mt-1 size-4 accent-[#087f78]"
                name="claimant-self-attestation"
                onChange={(event) => setSelfAttestation(event.target.checked)}
                required
                type="checkbox"
              />
              <span>{t("selfAttestation")}</span>
            </label>
          ) : (
            <label className="grid gap-1.5" htmlFor="claim-relationship">
              <span className={labelClassName}>{t("relationshipLabel")}</span>
              <Select
                onValueChange={(value: CompanyRelationship) =>
                  setRelationship(value)
                }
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
            <span className={labelClassName}>{t("statementLabel")}</span>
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
              <span className={labelClassName}>{t("emailOptional")}</span>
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
              <span className={labelClassName}>{t("phoneOptional")}</span>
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
          <p className="text-xs leading-5 text-[#6b8185]">{t("privacyNote")}</p>
          <button
            className={`${primaryButtonClassName} w-fit`}
            disabled={submitting}
            type="submit"
          >
            {submitting ? t("submitting") : t("submitClaim")}
          </button>
        </form>
      ) : (
        <div className="grid gap-2">
          <output className="block text-sm text-[#50676b]">
            {t("managedHelp")}
          </output>
          <ManagedListingContact
            name={candidate.displayName}
            slug={candidate.slug}
            variant="block"
          />
        </div>
      )}
      {error ? (
        <p
          className="rounded-xl bg-[#fff5f5] px-4 py-3 text-sm font-semibold text-[#9b2c2c]"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </CardContent>
  );
}

function ClaimHistory({
  claims,
  status,
  onStatusChange,
}: {
  claims: Claim[] | undefined;
  status: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
}) {
  const t = useTranslations("claims");
  const locale = useLocale();
  const filteredClaims = (claims ?? [])
    .filter((claim) => status === "all" || status === claim.status)
    .sort(compareClaims);

  return (
    <section aria-labelledby="my-claims-title" className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2
          className="scroll-mt-28 text-xl font-semibold tracking-tight text-[#142d32]"
          id="my-claims-title"
        >
          {t("myClaims")}
        </h2>
        {claims?.length ? (
          <label
            className="grid w-full gap-1.5 sm:w-56"
            htmlFor="claim-history-status"
          >
            <span className={labelClassName}>{t("filterStatus")}</span>
            <Select onValueChange={onStatusChange} value={status}>
              <SelectTrigger
                className={`${fieldClassName} group/select`}
                id="claim-history-status"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allStatuses")}</SelectItem>
                {(Object.keys(STATUS_STYLES) as ClaimStatus[]).map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`status.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}
      </div>

      {claims === undefined ? (
        <ClaimRequestsSkeleton />
      ) : filteredClaims.length === 0 ? (
        <Card>
          <CardContent className="flex items-center gap-3 py-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eaf4f1] text-[#09645f]">
              <ClipboardList aria-hidden="true" size={19} />
            </span>
            <output className="block text-sm text-[#50676b]">
              {t(claims.length === 0 ? "emptyClaims" : "noClaimsForStatus")}
            </output>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filteredClaims.map((claim) => (
            <ClaimCard claim={claim} key={claim.claimId} locale={locale} />
          ))}
        </div>
      )}
    </section>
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
    <article>
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              className="break-words text-base font-semibold text-[#142d32]"
              dir="auto"
            >
              {claim.displayName}
            </h3>
            <p className="mt-1 text-sm text-[#50676b]">
              {t(`type.${claim.type}`)} ·{" "}
              {t("lastUpdated", { date: formatDate(claim.updatedAt, locale) })}
            </p>
          </div>
          <Badge className={STATUS_STYLES[claim.status]}>
            {t(`status.${claim.status}`)}
          </Badge>
        </div>
        <p className="mt-3 text-sm leading-6 text-[#567176]">
          {t(`statusHelp.${claim.status}`)}
        </p>
        {claim.status === "needs_more_information" &&
        claim.requestedInfoMessage ? (
          <div className="mt-4 rounded-xl border border-[#d69e2e33] bg-[#fffaf0] px-4 py-3">
            <p className="text-xs font-bold tracking-[0.05em] text-[#7a4c13] uppercase">
              {t("informationRequested")}
            </p>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#5f431f]">
              {claim.requestedInfoMessage}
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
            <label
              className="grid gap-1.5"
              htmlFor={`claim-response-${claim.claimId}`}
            >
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
        {isOpenClaim(claim) ? (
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
        <details className="mt-4 border-t border-[#dce6e3] pt-3 text-sm text-[#29464b]">
          <summary className="w-fit cursor-pointer rounded-sm font-semibold text-[#09645f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]">
            {t("requestDetails")}
          </summary>
          <dl className="mt-3 grid gap-3">
            <div>
              <dt className="font-semibold">{t("submittedDate")}</dt>
              <dd>{formatDate(claim.submittedAt, locale)}</dd>
            </div>
            {claim.type === "company" ? (
              <div>
                <dt className="font-semibold">{t("relationshipLabel")}</dt>
                <dd>{t(`relationship.${claim.claimantRelationship}`)}</dd>
              </div>
            ) : null}
            <div>
              <dt className="font-semibold">{t("yourStatement")}</dt>
              <dd className="whitespace-pre-wrap break-words" dir="auto">
                {claim.claimantStatement}
              </dd>
            </div>
            {claim.status !== "needs_more_information" &&
            claim.requestedInfoMessage ? (
              <div>
                <dt className="font-semibold">{t("informationRequested")}</dt>
                <dd className="whitespace-pre-wrap break-words" dir="auto">
                  {claim.requestedInfoMessage}
                </dd>
              </div>
            ) : null}
            {claim.claimantResponse ? (
              <div>
                <dt className="font-semibold">{t("yourResponse")}</dt>
                <dd className="whitespace-pre-wrap break-words" dir="auto">
                  {claim.claimantResponse}
                </dd>
              </div>
            ) : null}
          </dl>
        </details>
        <div aria-live="polite">
          {error ? (
            <p
              className="mt-4 text-sm font-semibold text-[#9b2c2c]"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
      </Card>
    </article>
  );
}
