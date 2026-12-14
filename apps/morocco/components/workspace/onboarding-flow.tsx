"use client";

import { isValidSlug } from "@annuaire-sante/seo/slug";
import type { FunctionReturnType } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { Building2, ChevronRight, Pencil, Search, Stethoscope, type LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { OnboardingSkeleton } from "@/components/loading/account-skeletons";
import { useAccountWorkspace } from "@/components/workspace/account-workspace-shell";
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
import { claimListingHref, onboardingHref } from "@/lib/claim-links";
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
  const { activities } = useAccountWorkspace();
  // The choice lives in the URL, so the browser's Back button returns to it.
  const kind = useSearchParams().get("type");
  if (kind === "professional" || kind === "company") {
    return <CreateActivityForm key={kind} kind={kind} />;
  }

  const isNewAccount = activities.length === 0;
  return (
    <div className="mx-auto grid w-full max-w-[40rem] gap-6">
      <header>
        <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.8rem,4vw,2.4rem)] font-medium tracking-[-0.04em] text-[#171d1f]">
          {t(isNewAccount ? "onboardingWelcomeTitle" : "onboardingTitle")}
        </h1>
        <p className="mt-2 text-[1.02rem] leading-7 text-[#29464b]">
          {t("onboardingLead")}
        </p>
      </header>
      <ul className="grid gap-3">
        <OnboardingChoice
          body={t("professionalCardBody")}
          href={onboardingHref("professional")}
          icon={Stethoscope}
          title={t("professionalCardTitle")}
        />
        <OnboardingChoice
          body={t("companyCardBody")}
          href={onboardingHref("company")}
          icon={Building2}
          title={t("companyCardTitle")}
        />
        <OnboardingChoice
          body={t("claimNote")}
          href={pathnames.workspaceClaims}
          icon={Search}
          title={t("claimExisting")}
        />
      </ul>
      {isNewAccount ? (
        // Not the workspace home: it would bring a new account back here.
        <Link
          className="mx-auto inline-flex min-h-11 items-center text-sm font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
          href={pathnames.workspaceAccount}
        >
          {t("doLater")}
        </Link>
      ) : null}
    </div>
  );
}

function OnboardingChoice({
  body,
  href,
  icon: Icon,
  title,
}: {
  body: string;
  href: string;
  icon: LucideIcon;
  title: string;
}) {
  return (
    <li>
      <Link
        className={`${cardClassName} flex items-center gap-4 no-underline transition-[border-color,background-color] hover:border-[#087f78] hover:bg-[#f6fcfa] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]`}
        href={href}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#eaf4f1] text-[#09645f]">
          <Icon aria-hidden="true" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[1.1rem] leading-snug font-semibold text-[#171d1f]">{title}</span>
          <span className="mt-1 block text-sm leading-6 text-[#567176]">{body}</span>
        </span>
        <ChevronRight aria-hidden="true" className="shrink-0 text-[#087f78] rtl:rotate-180" size={20} />
      </Link>
    </li>
  );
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
}: {
  kind: OnboardingType;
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
  const requestedSlug = slugTouched ? finalizeSlugInput(slugInput) : suggested;
  const slugValid = isValidSlug(requestedSlug);
  const trimmedName = displayName.trim();

  const checkInput = useMemo(
    () => ({ displayName: trimmedName, slug: requestedSlug }),
    [trimmedName, requestedSlug],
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
    settled && availabilityResult?.slug === requestedSlug
      ? availabilityResult
      : undefined;
  // A link nobody typed can move to the next free one without asking.
  const slugTaken = slugTouched && availability?.available === false;
  const slugValue =
    !slugTouched && availability?.available === false
      ? availability.suggestion
      : requestedSlug;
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
        : slugTaken
          ? flow("disabledSlugTaken")
          : availability === undefined
            ? flow("slugChecking")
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
  const showSlugField =
    customizeRequested ||
    slugTouched ||
    (trimmedName.length > 0 && !slugValid) ||
    arabicAutoTransliterated ||
    error !== null;

  return (
    <div className="mx-auto grid w-full max-w-[34rem] gap-5">
      <Link
        className="w-fit text-sm font-bold text-[#09645f] underline-offset-4 hover:underline"
        href={pathnames.workspaceOnboarding}
      >
        {t("back")}
      </Link>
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
            <span className="text-sm font-semibold text-[#29464b]">
              {t(kind === "professional" ? "onboardingProfessionalName" : "onboardingCompanyName")}
            </span>
            <input
              className={fieldClassName}
              dir="auto"
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder={t(kind === "professional" ? "onboardingProfessionalExample" : "onboardingCompanyExample")}
              required
              value={displayName}
            />
          </label>
          {existing && settled ? (
            <ExistingListingNotice kind={kind} result={existing} />
          ) : null}
          {showSlugField ? (
            <div className="grid gap-2">
              <label className="text-sm font-semibold text-[#29464b]" htmlFor={slugInputId}>
                {t("slug")}
              </label>
              <div
                className="flex min-h-12 w-full items-center overflow-hidden rounded-xl border border-[#142d3220] bg-white px-3 text-sm transition-[border-color,box-shadow] focus-within:border-[#087f78] focus-within:ring-3 focus-within:ring-[#087f7820]"
                dir="ltr"
              >
                <span aria-hidden="true" className="shrink-0 select-none font-medium text-[#6b8185]">
                  {publicLinkPrefix}
                </span>
                <input
                  aria-describedby={slugStatusId}
                  autoCapitalize="none"
                  autoComplete="off"
                  className="min-h-11 min-w-0 flex-1 bg-transparent font-semibold text-[#142d32] outline-none"
                  dir="ltr"
                  id={slugInputId}
                  onBlur={() => {
                    if (slugTouched) setSlugInput(finalizeSlugInput(slugInput));
                  }}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setSlugInput(normalizeSlugInput(event.target.value));
                  }}
                  ref={slugInputRef}
                  required
                  spellCheck={false}
                  value={slugTouched ? slugInput : slugValue}
                />
              </div>
              <div aria-live="polite" className="grid gap-1 text-xs leading-5" id={slugStatusId}>
                {slugTaken && availability ? (
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-[#9b2c2c]">
                    {flow("slugTaken")}
                    <SlugSuggestionButton
                      label={flow("useSuggestion", { slug: availability.suggestion })}
                      onClick={() => applySlug(availability.suggestion)}
                    />
                  </span>
                ) : slugValid && availability ? (
                  <span className="font-semibold text-[#126044]">{flow("slugAvailable")}</span>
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
                <span className="text-[#50676b]">{t("slugHint")}</span>
              </div>
            </div>
          ) : slugValid ? (
            <div className="grid gap-1 text-sm leading-6 text-[#50676b]">
              <p>
                {t("slug")}{" "}
                <bdi className="font-semibold wrap-anywhere text-[#142d32]" dir="ltr">
                  {publicLinkPrefix}{slugValue}
                </bdi>{" "}
                <button
                  className="inline-flex min-h-8 items-center gap-1 font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
                  onClick={() => {
                    setCustomizeRequested(true);
                    requestAnimationFrame(() => {
                      slugInputRef.current?.focus();
                      slugInputRef.current?.select();
                    });
                  }}
                  type="button"
                >
                  <Pencil aria-hidden="true" size={12} />
                  {flow("customizePublicLink")}
                </button>
              </p>
              <p className="text-xs leading-5">{t("slugHint")}</p>
            </div>
          ) : null}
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
