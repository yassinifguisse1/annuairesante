"use client";

import { useMutation } from "convex/react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { OnboardingSkeleton } from "@/components/loading/account-skeletons";
import { RequireAuth } from "@/components/workspace/require-auth";
import {
  cardClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { suggestProviderSlug } from "@/domain/provider-slug";
import { Link, useRouter } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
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

function CreateActivityForm({
  kind,
  onBack,
}: {
  kind: OnboardingType;
  onBack: () => void;
}) {
  const t = useTranslations("provider");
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
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const suggested = useMemo(
    () => suggestProviderSlug(displayName),
    [displayName],
  );
  const slugValue = slugTouched ? slug : suggested;

  async function handleSubmit() {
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
              onChange={(event) => setDisplayName(event.target.value)}
              required
              value={displayName}
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
              {t("slug")}
            </span>
            <input
              className={fieldClassName}
              dir="ltr"
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value);
              }}
              required
              value={slugValue}
            />
            <span className="text-xs leading-5 text-[#6b8185]">
              {t("slugHint", { locale })}
            </span>
          </label>
          {error ? (
            <p
              className="rounded-xl bg-[#fff5f5] px-3 py-3 text-sm font-semibold text-[#9b2c2c]"
              role="alert"
            >
              {error}
              {suggestion
                ? ` ${t("slugSuggestion", { slug: suggestion })}`
                : ""}
            </p>
          ) : null}
          <button
            className={primaryButtonClassName}
            disabled={
              submitting ||
              displayName.trim().length === 0 ||
              slugValue.length === 0
            }
            type="submit"
          >
            {submitting ? t("saving") : t("create")}
          </button>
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
