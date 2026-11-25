"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { LoaderCircle } from "lucide-react";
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
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { AuthFormSkeleton } from "@/components/loading/auth-skeleton";
import { api } from "@/convex/_generated/api";
import { authSubmitLabelKey } from "@/lib/auth-transition";
import { useRouter } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import {
  resolveAppLocaleFromPath,
  resolveAuthRouteIntent,
  toLocaleRelativePath,
} from "@/lib/safe-return-to";

type AuthFlow = "signIn" | "signUp";

const fieldClassName =
  "min-h-12 w-full rounded-xl border border-[#142d3220] bg-[#fcfcfa] px-4 text-[0.95rem] font-medium text-[#142d32] outline-none transition-[border-color,box-shadow,background-color] placeholder:font-normal placeholder:text-[#6b8185] hover:border-[#087f7840] focus:border-[#087f78] focus:bg-white focus:ring-3 focus:ring-[#087f7820]";

const primaryButtonClassName =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#087f78] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(8,127,120,0.18)] transition-[background-color,transform,box-shadow] hover:-translate-y-px hover:bg-[#09645f] hover:shadow-[0_16px_32px_rgba(8,127,120,0.22)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transform-none motion-reduce:transition-none";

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

function PasswordAuthForm({
  flow,
  error,
  submitting,
  onFlowChange,
  onSubmit,
}: {
  flow: AuthFlow;
  error: string | null;
  submitting: boolean;
  onFlowChange: (flow: AuthFlow) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const t = useTranslations("auth");
  const formId = useId();
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const isSignIn = flow === "signIn";
  const submitLabel = t(authSubmitLabelKey(flow, submitting));

  return (
    <div className="grid gap-6">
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
              onClick={() => onFlowChange(value)}
              role="tab"
              type="button"
            >
              {t(value)}
            </button>
          );
        })}
      </div>

      <div className="grid gap-1">
        <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-medium tracking-[-0.035em] text-[#171d1f]">
          {isSignIn ? t("signInHeading") : t("signUpHeading")}
        </h2>
        <p className="text-sm leading-6 text-[#567176]">
          {isSignIn ? t("signInLead") : t("signUpLead")}
        </p>
      </div>

      <form aria-busy={submitting || undefined} className="grid gap-4" onSubmit={onSubmit}>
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
            {...(!isSignIn ? { hint: t("passwordHint") } : {})}
          >
            <input
              autoComplete={
                isSignIn ? "current-password" : "new-password"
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
            {submitLabel}
          </button>
        </fieldset>

        <p aria-live="assertive" className="sr-only" role="status">
          {submitting ? submitLabel : ""}
        </p>
      </form>

      <p className="text-center text-sm leading-6 text-[#567176]">
        {isSignIn ? t("needAccount") : t("haveAccount")}{" "}
        <button
          className="font-bold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 disabled:no-underline"
          disabled={submitting}
          onClick={() => onFlowChange(isSignIn ? "signUp" : "signIn")}
          type="button"
        >
          {isSignIn ? t("switchToSignUp") : t("switchToSignIn")}
        </button>
      </p>
    </div>
  );
}

function ConfiguredAuthPanel() {
  const t = useTranslations("auth");
  const emailT = useTranslations("companyInvitation");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const searchParams = useSearchParams();
  const requestedReturnTo = searchParams.get("returnTo");
  const startOnRegister = searchParams.get("mode") === "register";
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signIn } = useAuthActions();
  const emailCodeAvailable = useQuery(api.users.emailCode.isAvailable, isAuthenticated ? "skip" : {});
  const { isSigningOut } = useSignOutWithoutReturnTo();
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    isAuthenticated ? {} : "skip",
  );
  const router = useRouter();
  const [flow, setFlow] = useState<AuthFlow>(
    startOnRegister ? "signUp" : "signIn",
  );
  const [error, setError] = useState<string | null>(null);
  const [useEmailCode, setUseEmailCode] = useState(searchParams.get("mode") === "email");
  const [submitting, setSubmitting] = useState(false);
  const authRouteIntent = resolveAuthRouteIntent({
    requestedReturnTo,
    isSigningOut,
  });
  const destinationResult = useQuery(
    api.workspace.queries.resolveAuthorizedPostLoginDestination,
    isAuthenticated && currentUser && authRouteIntent.kind === "resolve"
      ? {
          locale,
          requestedReturnTo: authRouteIntent.requestedReturnTo,
        }
      : "skip",
  );

  useEffect(() => {
    if (isSigningOut || !isAuthenticated || !currentUser || destinationResult === undefined) return;
    const destination = destinationResult.destination;
    const destinationLocale = resolveAppLocaleFromPath(destination);
    router.replace(toLocaleRelativePath(destination, destinationLocale), {
      locale: destinationLocale,
    });
  }, [
    currentUser,
    destinationResult,
    isAuthenticated,
    isSigningOut,
    router,
  ]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    formData.set("flow", flow);

    try {
      // The loading state stays active until Convex resolves the signed-in destination.
      await signIn("password", formData);
    } catch {
      setError(t("authError"));
      setSubmitting(false);
    }
  }

  function changeFlow(nextFlow: AuthFlow) {
    setError(null);
    setFlow(nextFlow);
  }

  if (isSigningOut) {
    return <AuthLoadingState label={t("signingOut")} />;
  }

  if (isLoading) {
    return <AuthFormSkeleton label={t("loading")} />;
  }

  if (!isAuthenticated) {
    return (
      <div className="grid gap-5">
        {useEmailCode && emailCodeAvailable ? <EmailCodeForm /> : (
          <PasswordAuthForm
            error={error}
            flow={flow}
            onFlowChange={changeFlow}
            onSubmit={handleAuth}
            submitting={submitting}
          />
        )}
        {emailCodeAvailable && (
          <button
            className="justify-self-center text-sm font-bold text-[#09645f] underline-offset-4 hover:underline disabled:opacity-60"
            disabled={submitting}
            onClick={() => setUseEmailCode((value) => !value)}
            type="button"
          >
            {emailT(useEmailCode ? "usePassword" : "useEmailCode")}
          </button>
        )}
      </div>
    );
  }

  return (
    <AuthLoadingState label={t(currentUser ? "preparingWorkspace" : "provisioning")} />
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
    <Suspense fallback={<AuthFormSkeleton />}>
      <ConfiguredAuthPanel />
    </Suspense>
  );
}
