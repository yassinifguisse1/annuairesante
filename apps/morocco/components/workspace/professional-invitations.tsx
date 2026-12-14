"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { Info, Link2, Mail, UserRoundPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import {
  GeneratedInviteLinkBanner,
  PermissionChipList,
  ProfessionalPermissionsSelector,
} from "@/components/workspace/provider-team-controls";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS,
  PROFESSIONAL_INVITATION_ROLES,
  isCustomProfessionalPermissions,
  type ProfessionalInvitationRole,
  type ProfessionalMemberPermission,
} from "@/domain/provider-team-permissions";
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
  PROFESSIONAL_OWNER_REQUIRED: "ownerRequired",
} as const;

type GeneratedLink = {
  email: string;
  invitationPath: string;
  expiresAt: number;
};

/**
 * Professional Invitations: Owners (and delegated Team Managers) invite
 * teammates with a role and granular permissions, either by email or via a
 * secure one-time copyable invite link.
 */
export function ProfessionalInvitations({
  professionalId,
  canGrantTeamManage,
}: {
  professionalId: Id<"professionals">;
  canGrantTeamManage: boolean;
}) {
  const t = useTranslations("companyInvitation");
  const pt = useTranslations("professionalInvitation");
  const roleLabel = useTranslations("provider.role");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const pending = useQuery(api.professionals.invitations.listPending, {
    professionalId,
  });
  const send = useAction(api.professionals.invitations.send);
  const createLink = useAction(api.professionals.invitations.createLink);
  const revoke = useMutation(api.professionals.invitations.revoke);
  const id = useId();
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ProfessionalInvitationRole>("manager");
  const [permissions, setPermissions] = useState<ProfessionalMemberPermission[]>(() => [
    ...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS.manager,
  ]);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<GeneratedLink | null>(null);

  const deliveryAvailable = pending?.deliveryAvailable === true;

  function handleRoleChange(nextRole: ProfessionalInvitationRole) {
    setRole(nextRole);
    setPermissions([...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS[nextRole]]);
  }

  async function runOperation<Result>(
    operation: () => Promise<Result>,
    successMessage: string,
  ): Promise<Result | undefined> {
    if (busy) return undefined;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const result = await operation();
      setSuccess(successMessage);
      return result;
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      if (code && Object.hasOwn(errorMessages, code)) {
        const key = errorMessages[code as keyof typeof errorMessages];
        setError(
          key === "teamLimit" || key === "alreadyMember" ? pt(key) : t(key),
        );
      } else {
        setError(t("operationError"));
      }
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEmail("");
    setRole("manager");
    setPermissions([...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS.manager]);
    setFormOpen(false);
  }

  async function submitEmailInvite() {
    const trimmed = email.trim();
    if (!trimmed) return;
    await runOperation(async () => {
      await send({
        professionalId,
        email: trimmed,
        role,
        permissions,
        locale,
      });
      setGeneratedLink(null);
      resetForm();
      return null;
    }, t("sent"));
  }

  async function submitLinkInvite() {
    const trimmed = email.trim();
    if (!trimmed) return;
    await runOperation(async () => {
      const result = await createLink({
        professionalId,
        email: trimmed,
        role,
        permissions,
        locale,
      });
      setGeneratedLink({
        email: trimmed.toLowerCase(),
        invitationPath: result.invitationPath,
        expiresAt: result.expiresAt,
      });
      resetForm();
      return result;
    }, t("linkCreated"));
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deliveryAvailable) {
      void submitEmailInvite();
    } else {
      void submitLinkInvite();
    }
  }

  return (
    <div className="grid gap-3">
      <Button
        aria-expanded={formOpen}
        className="justify-self-start"
        onClick={() => setFormOpen((value) => !value)}
        type="button"
      >
        <UserRoundPlus aria-hidden="true" size={17} />
        {pt("invite")}
      </Button>

      {formOpen && (
        <Card>
          <CardContent className="grid gap-4">
            <CardTitle>{pt("inviteTitle")}</CardTitle>

            {pending?.deliveryAvailable === false && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#d6e4df] bg-[#f4f8f6] px-3.5 py-3 text-sm text-[#355459]">
                <Info aria-hidden="true" className="mt-0.5 shrink-0 text-[#09645f]" size={16} />
                <p>{t("deliveryUnavailableFallback")}</p>
              </div>
            )}

            <form aria-label={pt("inviteTitle")} className="grid gap-4" onSubmit={handleFormSubmit}>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="grid min-w-0 gap-1.5">
                  <label className="text-sm font-semibold text-[#142d32]" htmlFor={`${id}-email`}>
                    {t("email")}
                  </label>
                  <input
                    className={fieldClassName}
                    dir="ltr"
                    disabled={busy}
                    id={`${id}-email`}
                    maxLength={254}
                    onChange={(event) => setEmail(event.currentTarget.value)}
                    required
                    type="email"
                    value={email}
                  />
                </div>
                <div className="grid min-w-0 gap-1.5">
                  <label className="text-sm font-semibold text-[#142d32]" htmlFor={`${id}-role`}>
                    {pt("role")}
                  </label>
                  <select
                    className={fieldClassName}
                    disabled={busy}
                    id={`${id}-role`}
                    onChange={(event) => {
                      const selected = PROFESSIONAL_INVITATION_ROLES.find(
                        (value) => value === event.currentTarget.value,
                      );
                      if (selected) handleRoleChange(selected);
                    }}
                    value={role}
                  >
                    {PROFESSIONAL_INVITATION_ROLES.map((value) => (
                      <option key={value} value={value}>
                        {roleLabel(value)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-sm text-[#50676b]">{pt(`access.${role}`)}</p>

              <ProfessionalPermissionsSelector
                canGrantTeamManage={canGrantTeamManage}
                disabled={busy}
                onChange={setPermissions}
                onReset={() =>
                  setPermissions([...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS[role]])
                }
                showReset={isCustomProfessionalPermissions(role, permissions)}
                value={permissions}
              />

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {deliveryAvailable ? (
                  <>
                    <Button disabled={busy || pending === undefined} type="submit">
                      <Mail aria-hidden="true" size={16} />
                      {t("sendInvitation")}
                    </Button>
                    <Button
                      disabled={busy || pending === undefined || !email.trim()}
                      onClick={() => void submitLinkInvite()}
                      type="button"
                      variant="outline"
                    >
                      <Link2 aria-hidden="true" size={16} />
                      {t("createInviteLink")}
                    </Button>
                  </>
                ) : (
                  <Button disabled={busy || pending === undefined} type="submit">
                    <Link2 aria-hidden="true" size={16} />
                    {t("createInviteLink")}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {generatedLink && (
        <GeneratedInviteLinkBanner
          email={generatedLink.email}
          expiresAt={generatedLink.expiresAt}
          invitationPath={generatedLink.invitationPath}
          onDismiss={() => setGeneratedLink(null)}
        />
      )}

      {success && <output className="text-sm font-medium text-[#09645f]">{success}</output>}
      {error && (
        <p className="text-sm font-medium text-[#942529]" role="alert">
          {error}
        </p>
      )}

      {pending && pending.invitations.length > 0 && (
        <Card>
          <CardContent>
            <h2 className="font-semibold text-[#142d32]">{t("pending")}</h2>
            <ul className="mt-3 divide-y divide-[#dce6e3]">
              {pending.invitations.map((invitation) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-3 py-3.5"
                  key={invitation.id}
                >
                  <div className="grid min-w-0 flex-1 gap-1.5 text-sm">
                    <p className="wrap-anywhere font-semibold text-[#142d32]">
                      <bdi dir="ltr">{invitation.email}</bdi>
                    </p>
                    <p className="text-[#50676b]">
                      {t("pendingSummary", {
                        role: roleLabel(invitation.role),
                        delivery: t(`delivery.${invitation.delivery}`),
                      })}
                      {" · "}
                      {t("expires", {
                        date: formatDate(invitation.expiresAt, locale, {
                          dateStyle: "medium",
                          timeZone: "Africa/Casablanca",
                        }),
                      })}
                    </p>
                    <PermissionChipList
                      custom={isCustomProfessionalPermissions(
                        invitation.role,
                        invitation.permissions,
                      )}
                      permissions={invitation.permissions}
                    />
                  </div>
                  {invitation.canManage && (
                    <div className="flex flex-wrap gap-2">
                      {pending.deliveryAvailable && (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            void runOperation(
                              () =>
                                send({
                                  professionalId,
                                  email: invitation.email,
                                  role: invitation.role,
                                  permissions: invitation.permissions,
                                  expectedSentAt: invitation.sentAt,
                                  locale,
                                }),
                              t("sent"),
                            )
                          }
                          type="button"
                          variant="outline"
                        >
                          {t("resend")}
                        </Button>
                      )}
                      <Button
                        disabled={busy}
                        onClick={() =>
                          void runOperation(async () => {
                            const result = await createLink({
                              professionalId,
                              email: invitation.email,
                              role: invitation.role,
                              permissions: invitation.permissions,
                              expectedSentAt: invitation.sentAt,
                              locale,
                            });
                            setGeneratedLink({
                              email: invitation.email,
                              invitationPath: result.invitationPath,
                              expiresAt: result.expiresAt,
                            });
                            return result;
                          }, t("linkCreated"))
                        }
                        type="button"
                        variant="outline"
                      >
                        <Link2 aria-hidden="true" size={15} />
                        {t("newLink")}
                      </Button>
                      <Button
                        disabled={busy}
                        onClick={() =>
                          void runOperation(
                            () =>
                              revoke({
                                professionalId,
                                invitationId: invitation.id,
                              }),
                            t("revoked"),
                          )
                        }
                        type="button"
                        variant="ghost"
                      >
                        {t("revoke")}
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
