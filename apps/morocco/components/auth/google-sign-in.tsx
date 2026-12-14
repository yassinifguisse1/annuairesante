"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { api } from "@/convex/_generated/api";

/**
 * Added to the address Google sends people back to. Convex Auth reports no
 * reason when Google sign-in fails or is cancelled, so returning here with
 * this marker and no session means it did not complete.
 */
const RETURN_MARKER = "fromGoogle";

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="shrink-0" height="18" viewBox="0 0 48 48" width="18">
      <path d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" fill="#EA4335" />
      <path d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" fill="#4285F4" />
      <path d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" fill="#FBBC05" />
      <path d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" fill="#34A853" />
    </svg>
  );
}

/** The message sits below the form, so bring it on screen when it appears. */
function showMessage(element: HTMLElement | null) {
  element?.scrollIntoView({ block: "nearest" });
}

/**
 * Sign in and sign up are the same Google step: a first sign-in creates the
 * account. Renders nothing until this deployment has Google credentials.
 */
export function GoogleSignIn() {
  const t = useTranslations("auth");
  const available = useQuery(api.users.google.isAvailable);
  const { signIn } = useAuthActions();
  const [busy, setBusy] = useState(false);
  const searchParams = useSearchParams();
  const [error, setError] = useState<"googleError" | "googleIncomplete" | null>(
    searchParams.has(RETURN_MARKER) ? "googleIncomplete" : null,
  );

  // Drop the marker so a reload or a shared link does not repeat the message.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(RETURN_MARKER)) return;
    url.searchParams.delete(RETURN_MARKER);
    window.history.replaceState(null, "", url);
  }, []);

  if (!available) return null;

  async function start() {
    setBusy(true);
    setError(null);
    try {
      // Come back to this address so `mode` and `returnTo` still apply.
      const params = new URLSearchParams(window.location.search);
      params.set(RETURN_MARKER, "1");
      await signIn("google", { redirectTo: `${window.location.pathname}?${params}` });
    } catch {
      setError("googleError");
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3 text-sm text-[#516763]">
        <span aria-hidden="true" className="h-px flex-1 bg-[#d5ded6]" />
        {t("orDivider")}
        <span aria-hidden="true" className="h-px flex-1 bg-[#d5ded6]" />
      </div>
      <button
        className="inline-flex min-h-[3.25rem] w-full items-center justify-center gap-3 rounded-lg border border-[#7c9087] bg-white px-5 text-sm font-semibold text-[#142d32] transition-colors enabled:hover:bg-[#eef3ee] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#08685e] disabled:cursor-wait disabled:opacity-60"
        disabled={busy}
        onClick={() => void start()}
        type="button"
      >
        {busy ? (
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={18} />
        ) : (
          <GoogleMark />
        )}
        {t("continueWithGoogle")}
      </button>
      {error && <p className="scroll-mb-6 text-sm text-[#8d382b]" ref={showMessage} role="alert">{t(error)}</p>}
    </div>
  );
}
