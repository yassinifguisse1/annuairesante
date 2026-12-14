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
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { AuthFormSkeleton } from "@/components/loading/auth-skeleton";
import { api } from "@/convex/_generated/api";
import { emailCodeLength } from "@/lib/email-code";
import { getConvexErrorCode } from "@/lib/provider-errors";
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

const linkButtonClassName =
  "min-h-11 rounded-sm text-sm font-semibold text-[#08685e] underline decoration-[#08685e]/45 underline-offset-4 enabled:hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08685e] disabled:cursor-wait disabled:opacity-60";

function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      className="flex items-start gap-2.5 rounded-lg border border-[#ca8d7e] bg-[#fff2ed] px-3.5 py-3 text-sm leading-5 text-[#8d382b]"
      role="alert"
    >
      <CircleAlert aria-hidden="true" className="mt-px shrink-0" size={17} />
      <span>{message}</span>
    </p>
  );
}

function CodeField({ id, label }: { id: string; label: string }) {
  return (
    <AuthField id={id} label={label}>
      <input
        autoCapitalize="characters"
        autoComplete="one-time-code"
        className={fieldClassName}
        dir="ltr"
        id={id}
        maxLength={emailCodeLength}
        minLength={emailCodeLength}
        name="code"
        pattern={`[0-9a-fA-F]{${emailCodeLength}}`}
        required
        spellCheck={false}
        type="text"
      />
    </AuthField>
  );
}

function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button className={primaryButtonClassName} type="submit">
      {busy && (
        <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={18} strokeWidth={2} />
      )}
      {label}
      {!busy && <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />}
    </button>
  );
}

function FocusedHeading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <h1
      className={`${headingClassName} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#08685e]`}
      ref={heading}
      tabIndex={-1}
    >
      {children}
    </h1>
  );
}

/** Keeps an LTR address readable inside Arabic text. */
function isolate(text: string) {
  return `\u2068${text}\u2069`;
}

function readCode(formData: FormData) {
  return String(formData.get("code") ?? "").trim().toUpperCase();
}

/**
 * Second step of password sign-up, and of sign-in to a password account whose
 * email was never confirmed: the server emailed a code instead of a session.
 */
function EmailConfirmationForm({
  email,
  onBack,
  onResend,
}: {
  email: string;
  onBack: () => void;
  onResend: () => Promise<void>;
}) {
  const t = useTranslations("auth");
  const { signIn } = useAuthActions();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const code = readCode(new FormData(event.currentTarget));
    try {
      const result = await signIn("password", { email, code, flow: "email-verification" });
      // The loading state stays active until Convex resolves the destination.
      if (!result.signingIn) throw new Error("Code not accepted.");
    } catch {
      setError(t("codeError"));
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onResend();
      setNotice(t("codeResent"));
    } catch (failure) {
      setError(t(getConvexErrorCode(failure) === "EMAIL_RATE_LIMITED" ? "rateLimited" : "codeError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <FocusedHeading>{t("verifyHeading")}</FocusedHeading>
        <p className="max-w-[39ch] text-[0.975rem] leading-7 text-[#516763]">
          {t("verifyLead", { email: isolate(email) })}
        </p>
      </div>
      <form aria-busy={busy || undefined} onSubmit={submit}>
        <fieldset className="m-0 grid min-w-0 gap-5 border-0 p-0" disabled={busy}>
          <CodeField id={`${id}-code`} label={t("confirmationCode")} />
          <AuthError message={error} />
          {notice && <p className="text-sm text-[#38524f]" role="status">{notice}</p>}
          <SubmitButton busy={busy} label={t(busy ? "submitting" : "confirm")} />
        </fieldset>
      </form>
      <div className="-mt-1 flex flex-wrap items-center gap-x-5 border-t border-[#d5ded6] pt-4">
        <button className={linkButtonClassName} disabled={busy} onClick={() => void resend()} type="button">
          {t("resendCode")}
        </button>
        <button className={linkButtonClassName} disabled={busy} onClick={onBack} type="button">
          {t("useDifferentEmail")}
        </button>
      </div>
    </div>
  );
}

/** Forgotten password: email a reset code, then set a new password with it. */
function PasswordResetForm({ onBack }: { onBack: () => void }) {
  const t = useTranslations("auth");
  const { signIn } = useAuthActions();
  const id = useId();
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const address = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    try {
      await signIn("password", { email: address, flow: "reset" });
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      if (code === "EMAIL_RATE_LIMITED" || code === "EMAIL_UNAVAILABLE") {
        setError(t(code === "EMAIL_RATE_LIMITED" ? "rateLimited" : "unavailable"));
        setBusy(false);
        return;
      }
      // Any other failure (such as no password account for this address) is
      // not disclosed: the next step reads "if an account exists".
    }
    setEmail(address);
    setBusy(false);
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || email === null) return;
    setBusy(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await signIn("password", {
        email,
        code: readCode(formData),
        newPassword: String(formData.get("newPassword") ?? ""),
        flow: "reset-verification",
      });
      if (!result.signingIn) throw new Error("Reset not accepted.");
    } catch {
      setError(t("resetError"));
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <FocusedHeading>{t("resetHeading")}</FocusedHeading>
        <p className="max-w-[39ch] text-[0.975rem] leading-7 text-[#516763]">
          {email === null
            ? t("resetLead")
            : t("resetCodeLead", { email: isolate(email) })}
        </p>
      </div>
      {email === null ? (
        <form aria-busy={busy || undefined} key="request" onSubmit={requestCode}>
          <fieldset className="m-0 grid min-w-0 gap-5 border-0 p-0" disabled={busy}>
            <AuthField id={`${id}-email`} label={t("email")}>
              <input
                autoCapitalize="none"
                autoComplete="username"
                className={fieldClassName}
                dir="ltr"
                id={`${id}-email`}
                maxLength={254}
                name="email"
                placeholder={t("emailPlaceholder")}
                required
                spellCheck={false}
                type="email"
              />
            </AuthField>
            <AuthError message={error} />
            <SubmitButton busy={busy} label={t(busy ? "submitting" : "sendResetCode")} />
          </fieldset>
        </form>
      ) : (
        <form aria-busy={busy || undefined} key="reset" onSubmit={resetPassword}>
          <fieldset className="m-0 grid min-w-0 gap-5 border-0 p-0" disabled={busy}>
            <CodeField id={`${id}-code`} label={t("resetCode")} />
            <AuthField id={`${id}-new-password`} label={t("newPassword")}>
              <input
                aria-describedby={`${id}-new-password-hint`}
                autoComplete="new-password"
                className={fieldClassName}
                id={`${id}-new-password`}
                maxLength={128}
                minLength={12}
                name="newPassword"
                required
                type="password"
              />
              <p className="text-sm leading-5 text-[#516763]" id={`${id}-new-password-hint`}>{t("passwordHint")}</p>
            </AuthField>
            <AuthError message={error} />
            <SubmitButton busy={busy} label={t(busy ? "submitting" : "changePassword")} />
          </fieldset>
        </form>
      )}
      <div className="-mt-1 border-t border-[#d5ded6] pt-4">
        <button className={linkButtonClassName} disabled={busy} onClick={onBack} type="button">
          {t("backToSignIn")}
        </button>
      </div>
    </div>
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
  googleSignIn,
  submitting,
  onFlowChange,
  onForgotPassword,
  onSubmit,
}: {
  flow: AuthFlow;
  error: string | null;
  googleSignIn: ReactNode;
  submitting: boolean;
  onFlowChange: (flow: AuthFlow) => void;
  onForgotPassword: () => void;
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

      {googleSignIn}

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

          {isSignIn && (
            <button
              className={cn(linkButtonClassName, "-mt-2 justify-self-start")}
              onClick={onForgotPassword}
              type="button"
            >
              {t("forgotPassword")}
            </button>
          )}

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

function ConfiguredAuthPanel({ googleAvailable }: { googleAvailable: boolean }) {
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
  const [view, setView] = useState<"credentials" | "confirm-email" | "reset-password">("credentials");
  const [pendingEmail, setPendingEmail] = useState("");
  const pendingCredentials = useRef<FormData | null>(null);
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

  // Switching forms does not reload the page, so the tab title is updated here.
  useEffect(() => {
    document.title = t(flow === "signUp" ? "registerMetaTitle" : "metaTitle");
  }, [flow, t]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    formData.set("flow", flow);

    try {
      // The loading state stays active until Convex resolves the signed-in destination.
      const result = await signIn("password", formData);
      if (!result.signingIn) {
        // The server emailed a confirmation code instead of a session.
        pendingCredentials.current = formData;
        setPendingEmail(String(formData.get("email") ?? "").trim().toLowerCase());
        setView("confirm-email");
        setSubmitting(false);
      }
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      setError(t(
        code === "EMAIL_UNAVAILABLE" ? "emailUnavailable"
          : code === "EMAIL_RATE_LIMITED" ? "rateLimited"
            : flow === "signIn" ? "authError" : "registrationError",
      ));
      setSubmitting(false);
    }
  }

  async function resendConfirmation() {
    if (pendingCredentials.current) await signIn("password", pendingCredentials.current);
  }

  function backToCredentials() {
    pendingCredentials.current = null;
    setError(null);
    setView("credentials");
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

  // Until we know whether email-code sign-in is available, a requested
  // email-code form must not show the password form first: anything typed
  // there would be lost when the email-code form replaces it.
  if (isLoading || (!isAuthenticated && useEmailCode && emailCodeAvailable === undefined)) {
    return <AuthFormSkeleton label={t("loading")} />;
  }

  if (!isAuthenticated) {
    const googleSignIn = <GoogleSignIn initiallyAvailable={googleAvailable} />;
    return (
      <div className="grid gap-5">
        {view === "confirm-email" ? (
          <EmailConfirmationForm email={pendingEmail} onBack={backToCredentials} onResend={resendConfirmation} />
        ) : view === "reset-password" ? (
          <PasswordResetForm onBack={backToCredentials} />
        ) : useEmailCode && emailCodeAvailable ? (
          <>
            {googleSignIn}
            <EmailCodeForm />
          </>
        ) : (
          <PasswordAuthForm
            error={error}
            flow={flow}
            googleSignIn={googleSignIn}
            onFlowChange={changeFlow}
            onForgotPassword={() => {
              setError(null);
              setView("reset-password");
            }}
            onSubmit={handleAuth}
            submitting={submitting}
          />
        )}
        {emailCodeAvailable && view === "credentials" && (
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

export function AuthPanel({ googleAvailable }: { googleAvailable: boolean }) {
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
      <ConfiguredAuthPanel googleAvailable={googleAvailable} />
    </Suspense>
  );
}
