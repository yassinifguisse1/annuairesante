"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { emailCodeLength, emailCodeProviderId } from "@/lib/email-code";
import { getConvexErrorCode } from "@/lib/provider-errors";

export function EmailCodeForm() {
  const t = useTranslations("companyInvitation");
  const { signIn } = useAuthActions();
  const id = useId();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const params = { email: email.trim().toLowerCase() };
      await signIn(emailCodeProviderId, codeSent ? { ...params, code: code.trim().toUpperCase() } : params);
      setCodeSent(true);
    } catch (failure) {
      const key = getConvexErrorCode(failure);
      setError(t(key === "EMAIL_RATE_LIMITED" ? "rateLimited" : codeSent ? "badCode" : "sendCodeError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-1.5">
        <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-email`}>{t("email")}</label>
        <input
          autoComplete="email"
          className={fieldClassName}
          dir="ltr"
          disabled={busy || codeSent}
          id={`${id}-email`}
          maxLength={254}
          onChange={(event) => setEmail(event.currentTarget.value)}
          required
          type="email"
          value={email}
        />
      </div>
      {codeSent && (
        <div className="grid gap-1.5">
          <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-code`}>{t("code")}</label>
          <input
            autoComplete="one-time-code"
            className={fieldClassName}
            dir="ltr"
            disabled={busy}
            id={`${id}-code`}
            maxLength={emailCodeLength}
            minLength={emailCodeLength}
            onChange={(event) => setCode(event.currentTarget.value)}
            pattern={`[0-9a-fA-F]{${emailCodeLength}}`}
            required
            type="text"
            value={code}
          />
          <p className="text-sm text-[#50676b]" role="status">{t("codeSent")}</p>
        </div>
      )}
      {error && <p className="text-sm text-[#942529]" role="alert">{error}</p>}
      <Button disabled={busy} type="submit">
        {t(codeSent ? "verifyCode" : "sendCode")}
      </Button>
      {codeSent && (
        <Button disabled={busy} onClick={() => { setCodeSent(false); setCode(""); setError(null); }} type="button" variant="ghost">
          {t("changeEmailOrResendCode")}
        </Button>
      )}
    </form>
  );
}
