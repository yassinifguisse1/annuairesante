"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  type FormEvent,
  type ReactNode,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { AccountSuspendedNotice } from "@/components/auth/account-suspended-notice";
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
  "min-h-[3.25rem] w-full rounded-lg border border-[#7c9087] bg-white px-3.5 text-base text-[#142d32] outline-none transition-colors placeholder:text-[#60716e] hover:border-[#536e65] focus-visible:border-[#08685e] focus-visible:ring-2 focus-visible:ring-[#08685e]/25 disabled:bg-[#f0f2ee]";

const primaryButtonClassName =
  "inline-flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-lg bg-[#08685e] px-5 text-sm font-semibold text-white transition-colors enabled:hover:bg-[#064f48] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#08685e] disabled:cursor-wait disabled:bg-[#3e7169]";

const headingClassName = "rounded-sm font-['Figtree_Variable','Noto_Sans_Variable',sans-serif] text-[clamp(2.15rem,5vw,3.35rem)] leading-[1.14] font-semibold tracking-tight text-[#143634]";

function AuthField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <label className="text-sm font-semibold text-[#203d39]" htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function PasswordField({ id, flow }: { id: string; flow: AuthFlow }) {
  const t = useTranslations("auth");
  const [visible, setVisible] = useState(false);
  const isSignUp = flow === "signUp";
  const hintId = `${id}-hint`;
  const VisibilityIcon = visible ? EyeOff : Eye;

  return (
    <AuthField id={id} label={t("password")}>
      <div className="relative">
        <input
          aria-describedby={isSignUp ? hintId : undefined}
          autoComplete={isSignUp ? "new-password" : "current-password"}
          className={cn(fieldClassName, "pe-14")}
          id={id}
          maxLength={128}
          minLength={isSignUp ? 12 : undefined}
          name="password"
          required
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={t(visible ? "hidePassword" : "showPassword")}
          className="absolute inset-e-1 top-1 flex size-11 items-center justify-center rounded-md text-[#516763] enabled:hover:bg-[#eef3ee] enabled:hover:text-[#08685e] focus-visible:outline-2 focus-visible:outline-[#08685e]"
          onClick={() => setVisible((previous) => !previous)}
          type="button"
        >
          <VisibilityIcon aria-hidden="true" size={20} strokeWidth={1.75} />
        </button>
      </div>
      {isSignUp && (
        <p className="text-sm leading-5 text-[#516763]" id={hintId}>{t("passwordHint")}</p>
      )}
    </AuthField>
  );
}

function AuthLoadingState({ label }: { label: string }) {
  return (
    <output className="flex min-h-[24rem] items-center justify-center gap-3 text-sm font-semibold text-[#38524f]">
      <LoaderCircle
        aria-hidden="true"
        className="shrink-0 animate-spin text-[#08685e] motion-reduce:animate-none"
        size={22}
        strokeWidth={1.8}
      />
      {label}
    </output>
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
  const heading = useRef<HTMLHeadingElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (restoreFocus.current) {
      heading.current?.focus();
      restoreFocus.current = false;
    }
  }, [flow]);

  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <h1
          className={`${headingClassName} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#08685e]`}
          ref={heading}
          tabIndex={-1}
        >
          {isSignIn ? t("signInHeading") : t("signUpHeading")}
        </h1>
        <p className="max-w-[39ch] text-[0.975rem] leading-7 text-[#516763]">
          {isSignIn ? t("signInLead") : t("signUpLead")}
        </p>
      </div>

      <form aria-busy={submitting || undefined} onSubmit={onSubmit}>
        <fieldset
          className="m-0 grid min-w-0 gap-5 border-0 p-0"
          disabled={submitting}
        >
          <AuthField id={emailId} label={t("email")}>
            <input
              autoCapitalize="none"
              autoComplete="username"
              className={fieldClassName}
              dir="ltr"
              id={emailId}
              maxLength={254}
              name="email"
              placeholder={t("emailPlaceholder")}
              required
              spellCheck={false}
              type="email"
            />
          </AuthField>

          <PasswordField key={flow} id={passwordId} flow={flow} />

          {error ? (
            <p
              className="flex items-start gap-2.5 rounded-lg border border-[#ca8d7e] bg-[#fff2ed] px-3.5 py-3 text-sm leading-5 text-[#8d382b]"
              role="alert"
            >
              <CircleAlert aria-hidden="true" className="mt-px shrink-0" size={17} />
              <span>{error}</span>
            </p>
          ) : null}

          <button className={primaryButtonClassName} type="submit">
            {submitting && (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                size={18}
                strokeWidth={2}
              />
            )}
            {submitLabel}
            {!submitting && <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />}
          </button>
        </fieldset>
      </form>
      <output className="sr-only">{submitting ? submitLabel : ""}</output>

      <div className="-mt-1 flex flex-wrap items-center gap-x-2 border-t border-[#d5ded6] pt-4 text-sm leading-6 text-[#516763]">
        {isSignIn ? t("needAccount") : t("haveAccount")}{" "}
        <button
          className="min-h-11 rounded-sm font-semibold text-[#08685e] underline decoration-[#08685e]/45 underline-offset-4 enabled:hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08685e] disabled:cursor-wait disabled:opacity-60"
          disabled={submitting}
          onClick={() => {
            restoreFocus.current = true;
            onFlowChange(isSignIn ? "signUp" : "signIn");
          }}
          type="button"
        >
          {isSignIn ? t("switchToSignUp") : t("switchToSignIn")}
        </button>
      </div>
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
  const flow = searchParams.get("mode") === "register" ? "signUp" : "signIn";
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signIn } = useAuthActions();
  const emailCodeAvailable = useQuery(api.users.emailCode.isAvailable, isAuthenticated ? "skip" : {});
  const { isSigningOut } = useSignOutWithoutReturnTo();
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    isAuthenticated ? {} : "skip",
  );
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [useEmailCode, setUseEmailCode] = useState(searchParams.get("mode") === "email");
  const [submitting, setSubmitting] = useState(false);
  const authRouteIntent = resolveAuthRouteIntent({
    requestedReturnTo,
    isSigningOut,
  });
  const destinationResult = useQuery(
    api.workspace.queries.resolveAuthorizedPostLoginDestination,
    isAuthenticated && currentUser && currentUser.status !== "suspended" && authRouteIntent.kind === "resolve"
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
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    formData.set("flow", flow);

    try {
      // The loading state stays active until Convex resolves the signed-in destination.
      await signIn("password", formData);
    } catch {
      setError(t(flow === "signIn" ? "authError" : "registrationError"));
      setSubmitting(false);
    }
  }

  function changeFlow(nextFlow: AuthFlow) {
    const url = new URL(window.location.href);
    if (nextFlow === "signUp") {
      url.searchParams.set("mode", "register");
    } else {
      url.searchParams.delete("mode");
    }
    setError(null);
    window.history.replaceState(null, "", url);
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

  if (currentUser?.status === "suspended") {
    return <AccountSuspendedNotice />;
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
      <div className="grid gap-3">
        <h1 className={headingClassName}>{t("signIn")}</h1>
        <p className="rounded-lg border border-[#d8b98c] bg-[#fff6e6] px-4 py-3 text-sm leading-6 text-[#694920]">
          {t("unavailable")}
        </p>
      </div>
    );
  }

  return (
    <Suspense fallback={<AuthFormSkeleton label={t("loading")} />}>
      <ConfiguredAuthPanel />
    </Suspense>
  );
}
