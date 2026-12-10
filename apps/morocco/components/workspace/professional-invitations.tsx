"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { UserRoundPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { getConvexErrorCode } from "@/lib/provider-errors";

const errorMessages = {
  EMAIL_UNAVAILABLE: "deliveryUnavailable",
  EMAIL_RATE_LIMITED: "rateLimited",
  INVITATION_ALREADY_PENDING: "alreadyPending",
  INVITATION_MEMBER_EXISTS: "alreadyMember",
  INVITATION_UNAVAILABLE: "unavailable",
  INVALID_EMAIL: "invalidEmail",
  PROFESSIONAL_MEMBER_LIMIT: "teamLimit",
} as const;

/** Owner-only Professional Invitations: invite a manager, then resend or revoke pending links. */
export function ProfessionalInvitations({ professionalId }: { professionalId: Id<"professionals"> }) {
  const t = useTranslations("companyInvitation");
  const pt = useTranslations("professionalInvitation");
  const roleLabel = useTranslations("provider.role");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const pending = useQuery(api.professionals.invitations.listPending, { professionalId });
  const send = useAction(api.professionals.invitations.send);
  const revoke = useMutation(api.professionals.invitations.revoke);
  const id = useId();
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(operation: () => Promise<null>, successMessage: string) {
    if (busy) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await operation();
      setSuccess(successMessage);
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      if (code && Object.hasOwn(errorMessages, code)) {
        const key = errorMessages[code as keyof typeof errorMessages];
        setError(key === "teamLimit" || key === "alreadyMember" ? pt(key) : t(key));
      } else {
        setError(t("operationError"));
      }
    } finally {
      setBusy(false);
    }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(async () => {
      await send({ professionalId, email, locale });
      setEmail("");
      setFormOpen(false);
      return null;
    }, t("sent"));
  }

  return (
    <div className="grid gap-3">
      <Button aria-expanded={formOpen} className="justify-self-start" onClick={() => setFormOpen((value) => !value)} type="button">
        <UserRoundPlus aria-hidden="true" size={17} />
        {pt("invite")}
      </Button>
      {formOpen && (
        <Card>
          <CardContent>
            <CardTitle>{pt("inviteTitle")}</CardTitle>
            {pending?.deliveryAvailable === false ? (
              <p className="mt-3 text-sm text-[#50676b]">{t("deliveryUnavailable")}</p>
            ) : (
              <form className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={invite}>
                <div className="grid min-w-0 gap-1.5">
                  <label className="text-sm font-semibold" htmlFor={`${id}-email`}>{t("email")}</label>
                  <input className={fieldClassName} dir="ltr" id={`${id}-email`} maxLength={254} onChange={(event) => setEmail(event.currentTarget.value)} required type="email" value={email} />
                </div>
                <Button disabled={busy || pending === undefined} type="submit">{t("sendInvitation")}</Button>
                <p className="text-sm text-[#50676b] sm:col-span-full">{pt("managerAccess")}</p>
              </form>
            )}
          </CardContent>
        </Card>
      )}
      {success && <output className="text-sm text-[#09645f]">{success}</output>}
      {error && <p className="text-sm text-[#942529]" role="alert">{error}</p>}
      {pending && pending.invitations.length > 0 && (
        <Card>
          <CardContent>
            <h2 className="font-semibold">{t("pending")}</h2>
            <ul className="mt-3 divide-y divide-[#dce6e3]">
              {pending.invitations.map((invitation) => (
                <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={invitation.id}>
                  <div className="min-w-0 text-sm">
                    <p className="wrap-anywhere font-semibold"><bdi>{invitation.email}</bdi></p>
                    <p className="text-[#50676b]">{t("pendingSummary", { role: roleLabel(invitation.role), delivery: t(`delivery.${invitation.delivery}`) })}</p>
                    <p className="text-[#50676b]">{t("expires", {
                      date: formatDate(invitation.expiresAt, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" }),
                    })}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={busy || !pending.deliveryAvailable} onClick={() => void submit(
                      () => send({ professionalId, email: invitation.email, expectedSentAt: invitation.sentAt, locale }),
                      t("sent"),
                    )} type="button" variant="outline">{t("resend")}</Button>
                    <Button disabled={busy} onClick={() => void submit(
                      () => revoke({ professionalId, invitationId: invitation.id }),
                      t("revoked"),
                    )} type="button" variant="ghost">{t("revoke")}</Button>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
