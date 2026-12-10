"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { UserRoundPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";

import { AdminTeamMemberSkeleton, AdminTeamMembersSkeleton } from "@/components/loading/admin-skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS, DELEGABLE_ADMINISTRATIVE_ROLE_KEYS } from "@/convex/authorization/catalog";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

type TeamMember = NonNullable<FunctionReturnType<typeof api.authorization.queries.getTeamMember>>;
type Access = TeamMember["access"];
type AccessDraft = { expected: Access; access: Access };

const permissionLabels = {
  "platform.admins.invite": "inviteAdmins",
  "platform.admins.remove": "removeAdmins",
  "platform.roles.manage": "manageRoles",
  "platform.permissions.manage": "managePermissions",
  "platform.settings.manage": "manageSettings",
  "platform.audit.read": "readAudit",
  "admin.providers.review": "reviewProviders",
  "admin.verification.review": "reviewVerification",
  "admin.leads.review": "reviewLeadOversight",
  "geography.manage": "manageGeography",
  "taxonomy.manage": "manageTaxonomies",
  "professionals.manage": "manageProfessionals",
  "professionals.publish": "publishProfessionals",
  "professionals.members.manage": "manageProfessionalMembers",
  "companies.manage": "manageCompanies",
  "companies.publish": "publishCompanies",
  "companies.members.manage": "manageCompanyMembers",
  "affiliations.manage": "manageAffiliations",
  "privacy.requests.manage": "reviewPrivacyRequests",
  "claims.manage": "reviewClaims",
  "accounts.suspend": "suspendAccounts",
} as const;

export function AdminTeam() {
  const t = useTranslations("adminTeam");
  const locale = useLocale();
  const team = useQuery(api.authorization.queries.listTeam, {});
  const [findOpen, setFindOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [selected, setSelected] = useState("");
  const member = useQuery(api.authorization.queries.getTeamMember, selected ? { accountReference: selected } : "skip");
  const members = team ? [...team.members].sort((a, b) => a.displayName.localeCompare(b.displayName, locale)) : [];

  function findAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSelected(reference.trim());
  }

  return (
    <section className="grid min-w-0 gap-5">
      <header className="grid gap-2">
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-[#142d32] sm:text-4xl">{t("title")}</h1>
        <p className="text-sm leading-6 text-[#50676b]">{t("description")}</p>
      </header>
      <div className="grid min-w-0 items-start gap-4 @4xl/admin:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader className="gap-3">
            <CardTitle>{t("members")}</CardTitle>
            <Button aria-expanded={findOpen} className="justify-self-start" onClick={() => setFindOpen(!findOpen)} variant="outline">
              <UserRoundPlus aria-hidden="true" size={17} />
              {t("add")}
            </Button>
            {findOpen && (
              <form className="grid gap-2 rounded-xl bg-[#f2f8f5] p-3" onSubmit={findAccount}>
                <label className="text-sm font-semibold">
                  {t("accountReference")}
                  <input className={cn(fieldClassName, "mt-1")} dir="ltr" maxLength={128} onChange={(event) => setReference(event.currentTarget.value)} required value={reference} />
                </label>
                <p className="text-xs leading-5 text-[#50676b]">{t("referenceHelp")}</p>
                <Button className="justify-self-start" type="submit" disabled={!reference.trim()}>{t("find")}</Button>
              </form>
            )}
          </CardHeader>
          <CardContent>
            {team === undefined ? (
              <AdminTeamMembersSkeleton />
            ) : (
              <ul aria-label={t("members")} className="max-h-[30rem] divide-y divide-[#dce6e3] overflow-y-auto">
                {members.map((entry) => {
                  const active = member?.countryUserId === entry.countryUserId;
                  return (
                    <li key={entry.countryUserId}>
                      <button
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "grid min-h-11 w-full min-w-0 gap-0.5 rounded-lg px-2.5 py-2 text-start hover:bg-[#f2f8f5] focus-visible:outline-2 focus-visible:outline-[#087f78]",
                          active && "bg-[#eaf5f1]",
                        )}
                        onClick={() => setSelected(entry.countryUserId)}
                        type="button"
                      >
                        <span className="wrap-anywhere font-semibold"><bdi>{entry.displayName}</bdi></span>
                        <span className="wrap-anywhere text-sm text-[#50676b]"><bdi>{entry.email}</bdi></span>
                        {entry.status !== "active" && <span className="text-xs text-[#50676b]">{t(`status.${entry.status}`)}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {team?.truncated && <p className="mt-3 text-sm text-[#50676b]">{t("truncated")}</p>}
          </CardContent>
        </Card>
        {member ? (
          <TeamAccessEditor key={member.countryUserId} member={member} />
        ) : selected && member === undefined ? (
          <AdminTeamMemberSkeleton />
        ) : (
          <Card>
            <CardContent>
              <p className="text-sm text-[#50676b]" role="status">
                {t(selected ? "accountNotFound" : "selectMember")}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </section>
  );
}

function sameAccess(left: Access, right: Access) {
  return left.roleKeys.length === right.roleKeys.length &&
    left.permissionKeys.length === right.permissionKeys.length &&
    left.roleKeys.every((key) => right.roleKeys.includes(key)) &&
    left.permissionKeys.every((key) => right.permissionKeys.includes(key));
}

function toggleKey<Key extends string>(values: Key[], key: Key): Key[] {
  return values.includes(key) ? values.filter((value) => value !== key) : [...values, key];
}

function TeamAccessEditor({ member }: { member: TeamMember }) {
  const t = useTranslations("adminTeam");
  const saveAccess = useMutation(api.authorization.admin.updateTeamMemberAccess);
  const [draft, setDraft] = useState<AccessDraft | null>(null);
  const [feedback, setFeedback] = useState<"saved" | "conflict" | "providerAccount" | "saveFailed" | null>(null);
  const [pending, setPending] = useState(false);
  const access = draft?.access ?? member.access;
  const stale = draft !== null && !sameAccess(draft.expected, member.access);
  const changed = !sameAccess(access, member.access);

  function changeAccess(values: Partial<Access>) {
    setDraft({ expected: draft?.expected ?? member.access, access: { ...access, ...values } });
    setFeedback(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !changed || stale || pending) return;
    setPending(true);
    setFeedback(null);
    try {
      await saveAccess({ countryUserId: member.countryUserId, ...draft });
      setDraft(null);
      setFeedback("saved");
    } catch (error) {
      const code = getConvexErrorCode(error);
      setFeedback(code === "ADMIN_ACCESS_CHANGED" ? "conflict"
        : code === "PROVIDER_ACCOUNT_CANNOT_BE_ADMIN" ? "providerAccount" : "saveFailed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="wrap-anywhere"><bdi>{member.displayName}</bdi></CardTitle>
        <p className="wrap-anywhere text-sm text-[#50676b]"><bdi>{member.email}</bdi></p>
        <Badge className="mt-1 w-fit">{t(`status.${member.status}`)}</Badge>
      </CardHeader>
      <CardContent className="grid gap-4">
        {member.protectedAccess ? (
          <p className="text-sm text-[#50676b]">{t("protected")}</p>
        ) : (
          <form className="grid gap-4" onSubmit={save}>
            <fieldset className="grid min-w-0 gap-1.5" disabled={pending || stale}>
              <legend className="mb-2 font-semibold">{t("roles")}</legend>
              {DELEGABLE_ADMINISTRATIVE_ROLE_KEYS.map((role) => (
                <label className="flex min-h-11 items-center gap-2 rounded-lg bg-[#f4f8f6] px-3 text-sm" key={role}>
                  <input checked={access.roleKeys.includes(role)} className="size-4 shrink-0 accent-[#09645f]" disabled={member.status !== "active" && !access.roleKeys.includes(role)} onChange={() => changeAccess({ roleKeys: toggleKey(access.roleKeys, role) })} type="checkbox" />
                  {t(`role.${role}`)}
                </label>
              ))}
            </fieldset>
            <fieldset className="grid min-w-0 gap-1.5 sm:grid-cols-2" disabled={pending || stale}>
              <legend className="mb-2 font-semibold">{t("directPermissions")}</legend>
              {DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS.map((key) => (
                <label className="flex min-h-11 items-center gap-2 rounded-lg bg-[#f4f8f6] px-3 text-sm" key={key}>
                  <input checked={access.permissionKeys.includes(key)} className="size-4 shrink-0 accent-[#09645f]" disabled={member.status !== "active" && !access.permissionKeys.includes(key)} onChange={() => changeAccess({ permissionKeys: toggleKey(access.permissionKeys, key) })} type="checkbox" />
                  {t(`permission.${permissionLabels[key]}`)}
                </label>
              ))}
            </fieldset>
            {feedback === "saved" && <p className="text-sm text-[#09645f]" role="status">{t(feedback)}</p>}
            {(stale || feedback === "conflict") && <p className="text-sm text-[#942529]" role="alert">{t("conflict")}</p>}
            {feedback === "saveFailed" && <p className="text-sm text-[#942529]" role="alert">{t(feedback)}</p>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={!changed || stale || pending} type="submit">{t(pending ? "saving" : "save")}</Button>
              {draft && <Button disabled={pending} onClick={() => { setDraft(null); setFeedback(null); }} variant="outline">{t("discard")}</Button>}
              {(access.roleKeys.length > 0 || access.permissionKeys.length > 0) && (
                <Button disabled={pending || stale} onClick={() => changeAccess({ roleKeys: [], permissionKeys: [] })} variant="ghost">{t("clear")}</Button>
              )}
            </div>
          </form>
        )}
        <details className="rounded-xl border border-[#dce6e3] p-3">
          <summary className="cursor-pointer font-semibold">{t("effectivePermissions")}</summary>
          {member.effectivePermissionKeys.length === 0 ? (
            <p className="mt-2 text-sm text-[#50676b]">{t("noPermissions")}</p>
          ) : (
            <ul className="mt-2 grid gap-1.5 ps-5 text-sm [list-style:disc] sm:grid-cols-2">
              {member.effectivePermissionKeys.map((key) => (
                <li key={key}>{Object.hasOwn(permissionLabels, key) ? t(`permission.${permissionLabels[key as keyof typeof permissionLabels]}`) : key}</li>
              ))}
            </ul>
          )}
        </details>
      </CardContent>
    </Card>
  );
}
