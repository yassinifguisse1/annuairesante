"use client";

import { isValidSlug } from "@annuaire-sante/seo/slug";
import type { FunctionReturnType } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { Link2, Pencil } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { OnboardingSkeleton } from "@/components/loading/account-skeletons";
import { ManagedListingContact } from "@/components/workspace/managed-listing-contact";
import { RequireAuth } from "@/components/workspace/require-auth";
import {
  cardClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { containsArabicScript } from "@/domain/arabic-transliteration";
import {
  finalizeSlugInput,
  normalizeSlugInput,
  suggestProviderSlug,
} from "@/domain/provider-slug";
import { Link, useRouter } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { claimListingHref } from "@/lib/claim-links";
import {
  getConvexErrorSuggestion,
  providerErrorMessageKey,
} from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

type OnboardingType = "professional" | "company";

export function OnboardingFlow() {
  const kind = useSearchParams().get("type");
  return (
    <RequireAuth loading={<OnboardingSkeleton form={kind === "professional" || kind === "company"} />}>
      <OnboardingContent />
    </RequireAuth>
  );
}

function OnboardingContent() {
  const t = useTranslations("provider");
  const searchParams = useSearchParams();
  const initial = searchParams.get("type");
  const [kind, setKind] = useState<OnboardingType | null>(
    initial === "professional" || initial === "company" ? initial : null,
  );

  if (kind === null) {
    return (
      <div className="mx-auto grid w-full max-w-[52rem] gap-6">
        <header>
          <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
            {t("onboardingEyebrow")}
          </p>
          <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.8rem,4vw,2.4rem)] font-medium tracking-[-0.04em] text-[#171d1f]">
            {t("onboardingTitle")}
          </h1>
          <p className="mt-2 text-[1.02rem] leading-7 text-[#29464b]">
            {t("onboardingLead")}
          </p>
        </header>
        <div className="grid gap-4 min-[720px]:grid-cols-2">
          <article className={cardClassName}>
            <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-medium text-[#171d1f]">
              {t("professionalCardTitle")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#567176]">
              {t("professionalCardBody")}
            </p>
            <button
              className={`${primaryButtonClassName} mt-6`}
              onClick={() => setKind("professional")}
              type="button"
            >
              {t("continue")}
            </button>
          </article>
          <article className={cardClassName}>
            <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-medium text-[#171d1f]">
              {t("companyCardTitle")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#567176]">
              {t("companyCardBody")}
            </p>
            <button
              className={`${primaryButtonClassName} mt-6`}
              onClick={() => setKind("company")}
              type="button"
            >
              {t("continue")}
            </button>
          </article>
        </div>
        <Link
          className={`${secondaryButtonClassName} mx-auto w-fit`}
          href={pathnames.workspaceHome}
        >
          {t("doLater")}
        </Link>
        <div className={`${cardClassName} text-center`}>
          <p className="text-sm leading-6 text-[#567176]">{t("claimNote")}</p>
          <Link
            className={`${secondaryButtonClassName} mt-4`}
            href={pathnames.workspaceClaims}
          >
            {t("claimExisting")}
          </Link>
        </div>
      </div>
    );
  }

  return <CreateActivityForm kind={kind} onBack={() => setKind(null)} />;
}

const SLUG_CHECK_DELAY_MS = 400;

function useDebouncedValue<Value>(value: Value, delay: number): Value {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function CreateActivityForm({
  kind,
  onBack,
}: {
  kind: OnboardingType;
  onBack: () => void;
}) {
  const t = useTranslations("provider");
  const flow = useTranslations("claimFlow");
  const router = useRouter();
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const createProfessional = useMutation(
    api.professionals.selfService.createMyProfessionalProfile,
  );
  const createCompany = useMutation(
    api.companies.selfService.createMyCompanyProfile,
  );
  const [displayName, setDisplayName] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [customizeRequested, setCustomizeRequested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const slugInputRef = useRef<HTMLInputElement>(null);
  const slugInputId = useId();

  const suggested = useMemo(
    () => suggestProviderSlug(displayName),
    [displayName],
  );
  // Server-side validation stays authoritative; this only shapes the input.
  const slugValue = slugTouched ? finalizeSlugInput(slugInput) : suggested;
  const slugValid = isValidSlug(slugValue);
  const trimmedName = displayName.trim();

  const checkInput = useMemo(
    () => ({ displayName: trimmedName, slug: slugValue }),
    [trimmedName, slugValue],
  );
  const debounced = useDebouncedValue(checkInput, SLUG_CHECK_DELAY_MS);
  const settled =
    debounced.displayName === checkInput.displayName &&
    debounced.slug === checkInput.slug;
  const debouncedSlugValid = isValidSlug(debounced.slug);

  // The suggest queries throw on an invalid slug, so they only run on a valid one.
  const professionalAvailability = useQuery(
    api.professionals.selfService.suggestMyProfessionalSlug,
    kind === "professional" && debouncedSlugValid
      ? { displayName: debounced.displayName, slug: debounced.slug }
      : "skip",
  );
  const companyAvailability = useQuery(
    api.companies.selfService.suggestMyCompanySlug,
    kind === "company" && debouncedSlugValid
      ? { displayName: debounced.displayName, slug: debounced.slug }
      : "skip",
  );
  const availabilityResult =
    kind === "professional" ? professionalAvailability : companyAvailability;
  const availability =
    settled && availabilityResult?.slug === slugValue
      ? availabilityResult
      : undefined;
  const existing = useQuery(
    api.providers.onboardingLookup.findExistingListingForOnboarding,
    debounced.displayName.length >= 2
      ? {
          type: kind,
          displayName: debounced.displayName,
          ...(debouncedSlugValid ? { slug: debounced.slug } : {}),
        }
      : "skip",
  );

  const disabledReason =
    trimmedName.length === 0
      ? flow("disabledNeedName")
      : !slugValid
        ? flow("disabledNeedSlug")
        : availability?.available === false
          ? flow("disabledSlugTaken")
          : null;

  function applySlug(next: string) {
    setSlugTouched(true);
    setSlugInput(next);
    setError(null);
    setSuggestion(null);
  }

  async function handleSubmit() {
    if (disabledReason !== null) return;
    setError(null);
    setSuggestion(null);
    setSubmitting(true);
    try {
      if (kind === "professional") {
        const created = await createProfessional({
          displayName,
          slug: slugValue,
        });
        router.replace(
          `${pathnames.workspaceProfessional(created.slug)}?created=1`,
        );
        return;
      }
      const created = await createCompany({
        displayName,
        slug: slugValue,
      });
      router.replace(`${pathnames.workspaceCompany(created.slug)}?created=1`);
    } catch (caught) {
      setError(t(providerErrorMessageKey(caught)));
      setSuggestion(getConvexErrorSuggestion(caught));
      setSubmitting(false);
    }
  }

  const disabledReasonId = "onboarding-create-disabled-reason";
  const slugStatusId = "onboarding-slug-status";
  const publicLinkPrefix = `/${locale}/${kind === "professional" ? "professionnel" : "entreprise"}/`;
  const arabicAutoTransliterated =
    !slugTouched && Boolean(suggested) && containsArabicScript(displayName);
  const autoExpandSlug =
    slugTouched ||
    availability?.available === false ||
    (trimmedName.length > 0 && !slugValid) ||
    arabicAutoTransliterated ||
    error !== null;
  const showSlugDetails = customizeRequested || autoExpandSlug;

  return (
    <div className="mx-auto grid w-full max-w-[34rem] gap-5">
      <button
        className="w-fit text-sm font-bold text-[#09645f] underline-offset-4 hover:underline"
        onClick={onBack}
        type="button"
      >
        {t("back")}
      </button>
      <div className={cardClassName}>
        <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.6rem] font-medium tracking-[-0.03em] text-[#171d1f]">
          {kind === "professional"
            ? t("createProfessionalTitle")
            : t("createCompanyTitle")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#567176]">
          {t("createLead")}
        </p>
        <form
          className="mt-6 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          <label className="grid gap-1.5">
            <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
              {t("publicName")}
            </span>
            <input
              className={fieldClassName}
              dir="auto"
              onChange={(event) => setDisplayName(event.target.value)}
              required
              value={displayName}
            />
          </label>
          {existing && settled ? (
            <ExistingListingNotice kind={kind} result={existing} />
          ) : null}
          <div className="grid gap-2 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                className="flex items-center gap-1.5 text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase"
                htmlFor={slugInputId}
              >
                <Link2 aria-hidden="true" className="text-[#087f78]" size={14} />
                {t("slug")}
              </label>
              {!autoExpandSlug ? (
                <button
                  aria-expanded={showSlugDetails}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold text-[#09645f] transition-colors hover:bg-[#e6f4ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
                  onClick={() => {
                    const next = !customizeRequested;
                    setCustomizeRequested(next);
                    if (next) {
                      requestAnimationFrame(() => {
                        slugInputRef.current?.focus();
                        slugInputRef.current?.select();
                      });
                    }
                  }}
                  type="button"
                >
                  <Pencil aria-hidden="true" size={12} />
                  {showSlugDetails
                    ? flow("hideLinkDetails")
                    : flow("customizePublicLink")}
                </button>
              ) : null}
            </div>
            <div
              className="flex min-h-12 w-full items-center overflow-hidden rounded-xl border border-[#142d3220] bg-white px-3 text-sm transition-[border-color,box-shadow] focus-within:border-[#087f78] focus-within:ring-3 focus-within:ring-[#087f7820]"
              dir="ltr"
            >
              <span
                aria-hidden="true"
                className="shrink-0 select-none font-medium text-[#6b8185]"
              >
                {publicLinkPrefix}
              </span>
              <input
                aria-describedby={slugStatusId}
                autoCapitalize="none"
                autoComplete="off"
                className="min-h-11 min-w-0 flex-1 bg-transparent font-semibold text-[#142d32] outline-none placeholder:font-normal placeholder:text-[#98aaad]"
                dir="ltr"
                id={slugInputId}
                onBlur={() => {
                  if (slugTouched) setSlugInput(finalizeSlugInput(slugInput));
                }}
                onChange={(event) => {
                  setSlugTouched(true);
                  setSlugInput(normalizeSlugInput(event.target.value));
                }}
                placeholder={
                  kind === "professional" ? "ahmed-benali" : "atlas-medical"
                }
                ref={slugInputRef}
                required
                spellCheck={false}
                value={slugTouched ? slugInput : suggested}
              />
            </div>
            <div
              aria-live="polite"
              className="grid gap-1 text-xs leading-5"
              id={slugStatusId}
            >
              {slugValid && !settled ? (
                <span className="text-[#6b8185]">{flow("slugChecking")}</span>
              ) : availability?.available === true ? (
                <span className="font-semibold text-[#126044]">
                  {flow("slugAvailable")}
                </span>
              ) : availability?.available === false ? (
                <span className="flex flex-wrap items-center gap-2 font-semibold text-[#9b2c2c]">
                  {flow("slugTaken")}
                  <SlugSuggestionButton
                    label={flow("useSuggestion", {
                      slug: availability.suggestion,
                    })}
                    onClick={() => applySlug(availability.suggestion)}
                  />
                </span>
              ) : null}
              {arabicAutoTransliterated ? (
                <span className="text-[#784910]">{flow("slugFromArabic")}</span>
              ) : null}
              {slugTouched && suggested && suggested !== slugValue ? (
                <span>
                  <SlugSuggestionButton
                    label={flow("useSuggestion", { slug: suggested })}
                    onClick={() => applySlug(suggested)}
                  />
                </span>
              ) : null}
              {showSlugDetails ? (
                <>
                  <span className="text-[#6b8185]">
                    {flow("slugFormatHint")}
                  </span>
                  <span className="text-[#6b8185]">
                    {t("slugHint", { locale })}
                  </span>
                </>
              ) : null}
            </div>
          </div>
          {error ? (
            <div
              className="grid gap-2 rounded-xl bg-[#fff5f5] px-3 py-3 text-sm font-semibold text-[#9b2c2c]"
              role="alert"
            >
              <span>{error}</span>
              {suggestion ? (
                <span>
                  <SlugSuggestionButton
                    label={flow("useSuggestion", { slug: suggestion })}
                    onClick={() => applySlug(suggestion)}
                  />
                </span>
              ) : null}
            </div>
          ) : null}
          <button
            aria-describedby={disabledReason ? disabledReasonId : undefined}
            className={primaryButtonClassName}
            disabled={submitting || disabledReason !== null}
            type="submit"
          >
            {submitting ? t("saving") : t("create")}
          </button>
          {disabledReason ? (
            <p
              className="-mt-2 text-xs leading-5 text-[#567176]"
              id={disabledReasonId}
            >
              {disabledReason}
            </p>
          ) : null}
          <button
            className={secondaryButtonClassName}
            onClick={onBack}
            type="button"
          >
            {t("back")}
          </button>
        </form>
      </div>
    </div>
  );
}

function SlugSuggestionButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="inline-flex min-h-8 items-center rounded-full border border-[#087f7840] bg-white px-3 text-xs font-bold text-[#09645f] hover:bg-[#edf9f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
      dir="ltr"
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

type ExistingListingResult = FunctionReturnType<
  typeof api.providers.onboardingLookup.findExistingListingForOnboarding
>;

/** "This listing exists, claim it" instead of creating a duplicate (S3, S3c). */
function ExistingListingNotice({
  kind,
  result,
}: {
  kind: OnboardingType;
  result: ExistingListingResult;
}) {
  const t = useTranslations("provider");
  const flow = useTranslations("claimFlow");
  if (result.matches.length === 0 && !result.unpublishedMatch) return null;

  return (
    <section
      aria-labelledby="onboarding-existing-title"
      className="grid gap-3 rounded-xl border border-[#ead1ac] bg-[#fff8ec] px-4 py-4 text-sm leading-6 text-[#5c3b0d]"
      data-testid="onboarding-existing-listing"
      role="status"
    >
      <h2 className="font-semibold text-[#3f2808]" id="onboarding-existing-title">
        {flow("existsTitle")}
      </h2>
      {result.matches.map((match) => (
        <div className="grid gap-2" key={match.slug}>
          {match.managedByYou ? (
            <>
              <p dir="auto">{flow("existsManagedByYou", { name: match.displayName })}</p>
              <Link
                className={`${secondaryButtonClassName} w-fit`}
                href={
                  kind === "professional"
                    ? pathnames.workspaceProfessional(match.slug)
                    : pathnames.workspaceCompany(match.slug)
                }
              >
                {flow("openListing")}
              </Link>
            </>
          ) : match.claimable ? (
            <>
              <p dir="auto">{flow("existsClaimable", { name: match.displayName })}</p>
              <Link
                className={`${primaryButtonClassName} w-fit`}
                href={claimListingHref(kind, match.slug)}
              >
                {flow("claimThis", { name: match.displayName })}
              </Link>
              <p className="text-xs leading-5 text-[#784910]">
                {t("claimExistingHelp")}
              </p>
            </>
          ) : (
            <>
              <p dir="auto">{flow("existsManaged", { name: match.displayName })}</p>
              <ManagedListingContact
                name={match.displayName}
                slug={match.slug}
                variant="block"
              />
            </>
          )}
        </div>
      ))}
      {result.unpublishedMatch ? <p>{flow("draftExists")}</p> : null}
    </section>
  );
}
