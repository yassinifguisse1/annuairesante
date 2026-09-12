"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { LoaderCircle, LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  type FormEvent,
  type ReactNode,
  Suspense,
  useEffect,
  useId,
  useState,
} from "react";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { api } from "@/convex/_generated/api";
import { authSubmitLabelKey } from "@/lib/auth-transition";
import { Link, useRouter } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import {
  resolveAppLocaleFromPath,
  toLocaleRelativePath,
} from "@/lib/safe-return-to";
import { pathnames } from "@/routing/pathnames";

type AuthFlow = "signIn" | "signUp";

const fieldClassName =
  "min-h-12 w-full rounded-xl border border-[#142d3220] bg-[#fcfcfa] px-4 text-[0.95rem] font-medium text-[#142d32] outline-none transition-[border-color,box-shadow,background-color] placeholder:font-normal placeholder:text-[#6b8185] hover:border-[#087f7840] focus:border-[#087f78] focus:bg-white focus:ring-3 focus:ring-[#087f7820]";

const primaryButtonClassName =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#087f78] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(8,127,120,0.18)] transition-[background-color,transform,box-shadow] hover:-translate-y-px hover:bg-[#09645f] hover:shadow-[0_16px_32px_rgba(8,127,120,0.22)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transform-none motion-reduce:transition-none";

const secondaryButtonClassName =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#142d3220] bg-white px-5 text-sm font-bold text-[#29464b] transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]";

function AuthField({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label
        className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase"
        htmlFor={id}
      >
        {label}
      </label>
      {children}
      {hint ? (
        <p className="text-[0.8rem] leading-5 text-[#6b8185]">{hint}</p>
      ) : null}
    </div>
  );
}

function AuthLoadingState({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="flex min-h-[14rem] flex-col items-center justify-center gap-3 text-center"
      role="status"
    >
      <LoaderCircle
        aria-hidden="true"
        className="animate-spin text-[#087f78] motion-reduce:animate-none"
        size={28}
        strokeWidth={1.8}
      />
      <p className="text-sm font-[650] text-[#567176]">{label}</p>
    </div>
  );
}

function ConfiguredAuthPanel() {
  const t = useTranslations("auth");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const searchParams = useSearchParams();
  const requestedReturnTo = searchParams.get("returnTo");
  const startOnRegister = searchParams.get("mode") === "register";
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signIn } = useAuthActions();
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    isAuthenticated ? {} : "skip",
  );
  const updateMyPreferences = useMutation(
    api.users.mutations.updateMyPreferences,
  );
  const router = useRouter();
  const [flow, setFlow] = useState<AuthFlow>(
    startOnRegister ? "signUp" : "signIn",
  );
  const [justAuthenticated, setJustAuthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const formId = useId();
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const displayNameId = `${formId}-displayName`;
  const localeId = `${formId}-preferredLocale`;
  const shouldResolveDestination = Boolean(
    justAuthenticated || requestedReturnTo,
  );
  const destinationResult = useQuery(
    api.workspace.queries.resolveAuthorizedPostLoginDestination,
    isAuthenticated && currentUser && shouldResolveDestination
      ? {
          locale,
          requestedReturnTo,
        }
      : "skip",
  );

  useEffect(() => {
    if (currentUser === undefined || currentUser === null) return;
    if (destinationResult === undefined) return;
    if (justAuthenticated || requestedReturnTo) {
      const destination = destinationResult.destination;
      const destinationLocale = resolveAppLocaleFromPath(destination);
      router.replace(toLocaleRelativePath(destination, destinationLocale), {
        locale: destinationLocale,
      });
    }
  }, [
    currentUser,
    destinationResult,
    justAuthenticated,
    locale,
    requestedReturnTo,
    router,
  ]);

  if (isLoading) {
    return <AuthLoadingState label={t("loading")} />;
  }

  if (!isAuthenticated) {
    async function handleAuth(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      setError(null);
      setSubmitting(true);
      const formData = new FormData(event.currentTarget);
      formData.set("flow", flow);

      try {
        await signIn("password", formData);
        // Keep the loading state through the transition: the authenticated
        // branch takes over rendering, so we never flash the idle form after a
        // successful sign-in.
        setJustAuthenticated(true);
      } catch {
        setError(t("authError"));
        setSubmitting(false);
      }
    }

    return (
      <div className="grid gap-6  ">
        <div
          aria-label={t("flowLabel")}
          className="grid grid-cols-2 gap-1 rounded-full border border-[#142d3214] bg-[#f4f7f6] p-1"
          role="tablist"
        >
          {(["signIn", "signUp"] as const).map((value) => {
            const active = flow === value;
            return (
              <button
                aria-selected={active}
                className={cn(
                  "min-h-11 rounded-full px-3 text-sm font-[700] transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60",
                  active
                    ? "bg-white text-[#09645f] shadow-[0_8px_18px_rgba(35,65,67,0.08)]"
                    : "text-[#567176] hover:text-[#29464b]",
                )}
                disabled={submitting}
                key={value}
                onClick={() => {
                  setError(null);
                  setFlow(value);
                }}
                role="tab"
                type="button"
              >
                {value === "signIn" ? t("signIn") : t("signUp")}
              </button>
            );
          })}
        </div>

        <div className="grid gap-1">
          <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-medium tracking-[-0.035em] text-[#171d1f]">
            {flow === "signIn" ? t("signInHeading") : t("signUpHeading")}
          </h2>
          <p className="text-sm leading-6 text-[#567176]">
            {flow === "signIn" ? t("signInLead") : t("signUpLead")}
          </p>
        </div>

        <form aria-busy={submitting || undefined} className="grid gap-4" onSubmit={handleAuth}>
          <fieldset
            className="m-0 grid min-w-0 gap-4 border-0 p-0 disabled:opacity-100"
            disabled={submitting}
          >
            <AuthField id={emailId} label={t("email")}>
              <input
                autoComplete="email"
                className={fieldClassName}
                id={emailId}
                name="email"
                placeholder={t("emailPlaceholder")}
                required
                type="email"
              />
            </AuthField>

            <AuthField
              id={passwordId}
              label={t("password")}
              {...(flow === "signUp" ? { hint: t("passwordHint") } : {})}
            >
              <input
                autoComplete={
                  flow === "signIn" ? "current-password" : "new-password"
                }
                className={fieldClassName}
                id={passwordId}
                maxLength={128}
                minLength={12}
                name="password"
                placeholder={t("passwordPlaceholder")}
                required
                type="password"
              />
            </AuthField>

            {error ? (
              <p
                className="rounded-xl border border-[#c5303026] bg-[#fff5f5] px-3.5 py-3 text-sm font-semibold text-[#9b2c2c]"
                role="alert"
              >
                {error}
              </p>
            ) : null}

            <button className={primaryButtonClassName} type="submit">
              {submitting ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                  size={18}
                  strokeWidth={2}
                />
              ) : null}
              {t(authSubmitLabelKey(flow, submitting))}
            </button>
          </fieldset>

          <p aria-live="assertive" className="sr-only" role="status">
            {submitting ? t(authSubmitLabelKey(flow, true)) : ""}
          </p>
        </form>

        <p className="text-center text-sm leading-6 text-[#567176]">
          {flow === "signIn" ? t("needAccount") : t("haveAccount")}{" "}
          <button
            className="font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
            disabled={submitting}
            onClick={() => {
              setError(null);
              setFlow((current) =>
                current === "signIn" ? "signUp" : "signIn",
              );
            }}
            type="button"
          >
            {flow === "signIn" ? t("switchToSignUp") : t("switchToSignIn")}
          </button>
        </p>
      </div>
    );
  }

  if (currentUser === undefined || currentUser === null) {
    return <AuthLoadingState label={t("provisioning")} />;
  }

  if (shouldResolveDestination && destinationResult === undefined) {
    // Credentials accepted; hold a clear transitional state while the
    // authorized destination is resolved instead of flashing the account form.
    return <AuthLoadingState label={t("preparingWorkspace")} />;
  }

  async function handlePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const requestedLocale = String(formData.get("preferredLocale"));
    const preferredLocale = isSupportedLocale(requestedLocale)
      ? requestedLocale
      : "fr";

    try {
      const updated = await updateMyPreferences({
        displayName: String(formData.get("displayName")),
        preferredLocale,
      });
      router.push(pathnames.workspaceHome, {
        locale: updated.preferredLocale,
      });
    } catch {
      setError(t("preferencesError"));
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 ">
      <div className="rounded-2xl border border-[#087f7818] bg-[#f4fbf9] px-4 py-4">
        <p className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.2rem] font-medium tracking-[-0.03em] text-[#171d1f]">
          {currentUser.displayName}
        </p>
        <p className="mt-1 text-sm text-[#567176]">{currentUser.email}</p>
      </div>

      <div className="grid gap-1">
        <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-medium tracking-[-0.035em] text-[#171d1f]">
          {t("preferencesHeading")}
        </h2>
        <p className="text-sm leading-6 text-[#567176]">
          {t("preferencesLead")}
        </p>
      </div>

      <form className="grid gap-4" onSubmit={handlePreferences}>
        <AuthField id={displayNameId} label={t("displayName")}>
          <input
            className={fieldClassName}
            defaultValue={currentUser.displayName}
            id={displayNameId}
            maxLength={100}
            name="displayName"
            required
          />
        </AuthField>

        <AuthField id={localeId} label={t("preferredLocale")}>
          <select
            className={fieldClassName}
            defaultValue={currentUser.preferredLocale}
            id={localeId}
            name="preferredLocale"
          >
            <option value="fr">{t("localeFr")}</option>
            <option value="ar">{t("localeAr")}</option>
            <option value="en">{t("localeEn")}</option>
          </select>
        </AuthField>

        {error ? (
          <p
            className="rounded-xl border border-[#c5303026] bg-[#fff5f5] px-3.5 py-3 text-sm font-semibold text-[#9b2c2c]"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <button
          className={primaryButtonClassName}
          disabled={submitting}
          type="submit"
        >
          {submitting ? (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin"
              size={18}
              strokeWidth={2}
            />
          ) : null}
          {submitting ? t("submitting") : t("savePreferences")}
        </button>
      </form>

      <Link className={secondaryButtonClassName} href={pathnames.workspaceHome}>
        {t("goToWorkspace")}
      </Link>
      <button
        aria-busy={isSigningOut || undefined}
        className={secondaryButtonClassName}
        disabled={isSigningOut}
        onClick={() => void signOut()}
        type="button"
      >
        {isSigningOut ? (
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
            size={16}
            strokeWidth={2}
          />
        ) : (
          <LogOut aria-hidden="true" size={16} strokeWidth={2} />
        )}
        {isSigningOut ? t("signingOut") : t("signOut")}
      </button>
    </div>
  );
}

export function AuthPanel() {
  const t = useTranslations("auth");
  const isConfigured = useIsConvexConfigured();

  if (!isConfigured) {
    return (
      <p className="rounded-2xl border border-[#d69e2e55] bg-[#fffaf0] px-4 py-4 text-sm leading-6 text-[#744210]">
        {t("notConfigured")}
      </p>
    );
  }

  return (
    <Suspense>
      <ConfiguredAuthPanel />
    </Suspense>
  );
}
