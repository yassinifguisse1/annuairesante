"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Info, Link2, Mail, UserRoundPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import {
  CompanyRoleSelect,
  CreateCustomRole,
  type CompanyCustomRole,
  type CompanyRoleChoice,
} from "@/components/workspace/company-custom-roles";
import {
  CompanyPermissionsSelector,
  GeneratedInviteLinkBanner,
  PermissionChipList,
} from "@/components/workspace/provider-team-controls";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  COMPANY_INVITATION_ROLES,
  DEFAULT_COMPANY_ROLE_PERMISSIONS,
  isCustomCompanyPermissions,
  type CompanyInvitationRole,
  type CompanyMemberPermission,
} from "@/domain/provider-team-permissions";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { useTeamRoleLabel } from "@/lib/team-role-label";

type Invitation = FunctionReturnType<
  typeof api.companies.invitations.listPending
>["invitations"][number];

const errorMessages = {
  EMAIL_UNAVAILABLE: "deliveryUnavailable",
  EMAIL_RATE_LIMITED: "rateLimited",
  INVITATION_ALREADY_PENDING: "alreadyPending",
  INVITATION_MEMBER_EXISTS: "alreadyMember",
  INVITATION_UNAVAILABLE: "unavailable",
  INVALID_EMAIL: "invalidEmail",
  COMPANY_MEMBER_LIMIT: "teamLimit",
  COMPANY_OWNER_REQUIRED: "ownerRequired",
  COMPANY_CUSTOM_ROLE_NOT_FOUND: "roleUnavailable",
} as const;

type GeneratedLink = {
  email: string;
  invitationPath: string;
  expiresAt: number;
};

/** Role arguments that renew a pending invitation; null for legacy Staff, which is no longer offered. */
function renewalRole(invitation: Invitation) {
  if (invitation.customRoleId !== undefined) return { customRoleId: invitation.customRoleId };
  const role = COMPANY_INVITATION_ROLES.find((value) => value === invitation.role);
  return role === undefined ? null : { role, permissions: invitation.permissions };
}

export function CompanyInvitations({
  companyId,
  canGrantTeamManage,
  canManageCustomRoles,
  customRoles,
}: {
  companyId: Id<"companies">;
  canGrantTeamManage: boolean;
  canManageCustomRoles: boolean;
  customRoles: readonly CompanyCustomRole[];
}) {
  const t = useTranslations("companyInvitation");
  const ct = useTranslations("provider.customRoles");
  const roleLabel = useTeamRoleLabel();
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const pending = useQuery(api.companies.invitations.listPending, { companyId });
  const send = useAction(api.companies.invitations.send);
  const createLink = useAction(api.companies.invitations.createLink);
  const revoke = useMutation(api.companies.invitations.revoke);
  const id = useId();
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CompanyInvitationRole>("sales");
  const [customRoleId, setCustomRoleId] = useState<Id<"companyCustomRoles">>();
  const [permissions, setPermissions] = useState<CompanyMemberPermission[]>(() => [
    ...DEFAULT_COMPANY_ROLE_PERMISSIONS.sales,
  ]);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<GeneratedLink | null>(null);

  const deliveryAvailable = pending?.deliveryAvailable === true;

  const selectedCustomRole = customRoles.find((entry) => entry.customRoleId === customRoleId);
  const customRoleMissing = customRoleId !== undefined && selectedCustomRole === undefined;
  const invitedRole =
    customRoleId === undefined ? { role, permissions } : { customRoleId };

  function handleRoleChange(choice: CompanyRoleChoice<CompanyInvitationRole>) {
    setCustomRoleId(choice.customRoleId);
    if (choice.customRoleId !== undefined) return;
    setRole(choice.role);
    setPermissions([...DEFAULT_COMPANY_ROLE_PERMISSIONS[choice.role]]);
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
      const key =
        code && Object.hasOwn(errorMessages, code)
          ? errorMessages[code as keyof typeof errorMessages]
          : "operationError";
      setError(t(key));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEmail("");
    setRole("sales");
    setCustomRoleId(undefined);
    setPermissions([...DEFAULT_COMPANY_ROLE_PERMISSIONS.sales]);
    setFormOpen(false);
  }

  async function submitEmailInvite() {
    const trimmed = email.trim();
    if (!trimmed || customRoleMissing) return;
    await runOperation(async () => {
      await send({
        companyId,
        email: trimmed,
        ...invitedRole,
        locale,
      });
      setGeneratedLink(null);
      resetForm();
      return null;
    }, t("sent"));
  }

  async function submitLinkInvite() {
    const trimmed = email.trim();
    if (!trimmed || customRoleMissing) return;
    await runOperation(async () => {
      const result = await createLink({
        companyId,
        email: trimmed,
        ...invitedRole,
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
        {t("invite")}
      </Button>

      {formOpen && (
        <Card>
          <CardContent className="grid gap-4">
            <CardTitle>{t("inviteTitle")}</CardTitle>

            {pending?.deliveryAvailable === false && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#d6e4df] bg-[#f4f8f6] px-3.5 py-3 text-sm text-[#355459]">
                <Info aria-hidden="true" className="mt-0.5 shrink-0 text-[#09645f]" size={16} />
                <p>{t("deliveryUnavailableFallback")}</p>
              </div>
            )}

            <form aria-label={t("inviteTitle")} className="grid gap-4" onSubmit={handleFormSubmit}>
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
                    {t("role")}
                  </label>
                  <CompanyRoleSelect
                    builtInRoles={COMPANY_INVITATION_ROLES}
                    className={fieldClassName}
                    customRoles={customRoles}
                    disabled={busy}
                    id={`${id}-role`}
                    onChange={handleRoleChange}
                    value={customRoleId === undefined ? { role } : { customRoleId }}
                  />
                </div>
              </div>

              {canManageCustomRoles && (
                <CreateCustomRole
                  companyId={companyId}
                  customRoleCount={customRoles.length}
                  disabled={busy}
                  onCreated={(created) => handleRoleChange({ customRoleId: created })}
                />
              )}

              {customRoleId === undefined ? (
                <>
                  <p className="text-sm text-[#50676b]">{t(`access.${role}`)}</p>

                  <CompanyPermissionsSelector
                    canGrantTeamManage={canGrantTeamManage}
                    disabled={busy}
                    onChange={setPermissions}
                    onReset={() =>
                      setPermissions([...DEFAULT_COMPANY_ROLE_PERMISSIONS[role]])
                    }
                    showReset={isCustomCompanyPermissions(role, permissions)}
                    value={permissions}
                  />
                </>
              ) : (
                <div className="grid gap-2">
                  {selectedCustomRole && (
                    <PermissionChipList permissions={selectedCustomRole.permissions} />
                  )}
                  <p className="text-xs leading-5 text-[#50676b]">{ct("permissionsFromRole")}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {deliveryAvailable ? (
                  <>
                    <Button disabled={busy || customRoleMissing || pending === undefined} type="submit">
                      <Mail aria-hidden="true" size={16} />
                      {t("sendInvitation")}
                    </Button>
                    <Button
                      disabled={busy || customRoleMissing || pending === undefined || !email.trim()}
                      onClick={() => void submitLinkInvite()}
                      type="button"
                      variant="outline"
                    >
                      <Link2 aria-hidden="true" size={16} />
                      {t("createInviteLink")}
                    </Button>
                  </>
                ) : (
                  <Button disabled={busy || customRoleMissing || pending === undefined} type="submit">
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
              {pending.invitations.map((invitation) => {
                const renewal = renewalRole(invitation);
                return (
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
                        role: roleLabel(invitation),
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
                      custom={
                        invitation.customRoleId === undefined &&
                        isCustomCompanyPermissions(
                          invitation.role,
                          invitation.permissions,
                        )
                      }
                      permissions={invitation.permissions}
                    />
                  </div>
                  {invitation.canManage && (
                    <div className="flex flex-wrap gap-2">
                      {renewal !== null && pending.deliveryAvailable && (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            void runOperation(
                              () =>
                                send({
                                  companyId,
                                  email: invitation.email,
                                  ...renewal,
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
                      {renewal !== null && (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            void runOperation(async () => {
                              const result = await createLink({
                                companyId,
                                email: invitation.email,
                                ...renewal,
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
                      )}
                      <Button
                        disabled={busy}
                        onClick={() =>
                          void runOperation(
                            () =>
                              revoke({
                                companyId,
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
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
