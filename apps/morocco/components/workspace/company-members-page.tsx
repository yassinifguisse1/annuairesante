"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";

import { CompanyMembersSkeleton } from "@/components/loading/account-skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { CompanyInvitations } from "@/components/workspace/company-invitations";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { RequireAuth } from "@/components/workspace/require-auth";
import { LeaveTeamButton, RemoveTeamMemberButton } from "@/components/workspace/team-membership-actions";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useRouter } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

type Team = NonNullable<FunctionReturnType<typeof api.companies.team.getCompanyTeam>>;
type Member = Team["members"][number];
type EditableStatus = Exclude<Member["status"], "archived">;
type MembershipDraft = { role: Member["role"]; status: EditableStatus; updatedAt: number };

const roles = ["owner", "manager", "sales", "staff"] as const;
const editableStatuses = ["active", "suspended"] as const;
const errorKeys = {
  COMPANY_TEAM_MEMBER_CHANGED: "changed",
  COMPANY_MEMBER_ACCOUNT_NOT_FOUND: "unavailable",
  COMPANY_MEMBER_NOT_FOUND: "unavailable",
  LAST_COMPANY_OWNER_REQUIRED: "lastOwner",
} as const;

function crmAccessKey({ hasCrmAccess, status, role }: Member) {
  if (status !== "active") return "inactive";
  if (!hasCrmAccess) return "none";
  if (role === "owner" || role === "manager") return "all";
  return "assigned";
}

export function CompanyMembersPage({ slug }: { slug: string }) {
  return (
    <RequireAuth loading={<CompanyMembersSkeleton />}>
      <CompanyMembersPageContent slug={slug} />
    </RequireAuth>
  );
}

function CompanyMembersPageContent({ slug }: { slug: string }) {
  const t = useTranslations("provider.companyTeam");
  const locale = useLocale();
  const team = useQuery(api.companies.team.getCompanyTeam, { slug });
  const leave = useMutation(api.companies.team.leaveCompany);
  const router = useRouter();

  if (team === undefined) return <CompanyMembersLoading />;
  if (team === null) {
    return (
      <Card>
        <CardContent>
          <h1 className="text-xl font-semibold">{t("accessDeniedTitle")}</h1>
          <CardDescription className="mt-2">{t("accessDeniedDescription")}</CardDescription>
        </CardContent>
      </Card>
    );
  }

  const members = [...team.members].sort((left, right) => left.displayName.localeCompare(right.displayName, locale));
  return (
    <div className="grid min-w-0 gap-5">
      <DashboardHeading title={t("title")} type={team.displayName} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <CardDescription>{t("description")}</CardDescription>
        {!team.canManage && <span className="rounded-full bg-[#edf5f1] px-3 py-1 text-xs font-semibold text-[#35645b]">{t("readOnly")}</span>}
        <div className="ms-auto">
          <LeaveTeamButton listingName={team.displayName} onConfirm={async () => {
            await leave({ companyId: team.companyId });
            router.replace(pathnames.workspaceHome);
          }} />
        </div>
      </div>
      {team.canManage && <CompanyInvitations companyId={team.companyId} key={team.companyId} />}
      <Card className="overflow-hidden">
        {members.length === 0 ? (
          <CardContent><CardDescription>{t("emptyTitle")}</CardDescription></CardContent>
        ) : (
          <ul aria-label={t("title")} className="divide-y divide-[#dce6e3]" role="list">
            {members.map((member) => (
              <CompanyMemberRow canManage={team.canManage} companyId={team.companyId} isViewer={member.membershipId === team.viewerMembershipId} key={member.membershipId} member={member} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function CompanyMemberRow({ canManage, companyId, isViewer, member }: {
  canManage: boolean;
  companyId: Id<"companies">;
  isViewer: boolean;
  member: Member;
}) {
  const remove = useMutation(api.companies.team.removeCompanyTeamMember);
  const t = useTranslations("provider.companyTeam");
  const roleLabel = useTranslations("provider.role");
  const nameId = useId();
  const status = member.status;
  return (
    <li aria-labelledby={nameId} className="@container grid min-w-0 px-4 py-4 sm:px-5" role="listitem">
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf5f1] text-[#09645f]">
            <UserRound aria-hidden="true" size={18} />
          </span>
          <div className="grid min-w-0 gap-1">
            <CardTitle className="wrap-anywhere" id={nameId}><bdi>{member.displayName}</bdi></CardTitle>
            {member.email && <p className="text-sm wrap-anywhere text-[#29464b]"><span className="sr-only">{t("email")}: </span><bdi dir="ltr">{member.email}</bdi></p>}
            <p className="text-sm text-[#50676b]">{t(`crmAccess.${crmAccessKey(member)}`)}</p>
            {canManage && !isViewer && (
              <div className="-ms-3">
                <RemoveTeamMemberButton memberName={member.displayName} onConfirm={() => remove({
                  companyId, membershipId: member.membershipId, expectedUpdatedAt: member.updatedAt,
                })} />
              </div>
            )}
          </div>
        </div>
        {canManage && status !== "archived" ? (
          <CompanyMemberEditor companyId={companyId} member={member} status={status} />
        ) : (
          <dl className="grid grid-cols-2 gap-3 text-sm @2xl:self-center">
            <div>
              <dt className="text-xs font-semibold text-[#50676b]">{t("role")}</dt>
              <dd className="mt-1">{roleLabel(member.role)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#50676b]">{t("memberStatus")}</dt>
              <dd className="mt-1">{t(`status.${status}`)}</dd>
            </div>
          </dl>
        )}
      </div>
    </li>
  );
}

function CompanyMemberEditor({ companyId, member, status }: {
  companyId: Id<"companies">;
  member: Member;
  status: EditableStatus;
}) {
  const t = useTranslations("provider.companyTeam");
  const roleLabel = useTranslations("provider.role");
  const roleId = useId();
  const statusId = useId();
  const update = useMutation(api.companies.team.updateCompanyTeamMember);
  const [draft, setDraft] = useState<MembershipDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);
  const stale = draft !== null && draft.updatedAt !== member.updatedAt;
  const current = { role: member.role, status, updatedAt: member.updatedAt };
  const selection = draft !== null && !stale ? draft : current;
  const changed = selection.role !== current.role || selection.status !== current.status;
  const feedback = error ?? (stale && !pending ? t("changed") : null);

  function change(values: Partial<Pick<MembershipDraft, "role" | "status">>) {
    setDraft({ ...selection, ...values });
    setSaved(false);
    setError(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || saving.current) return;
    saving.current = true;
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      await update({
        companyId,
        membershipId: member.membershipId,
        role: selection.role,
        status: selection.status,
        expectedUpdatedAt: selection.updatedAt,
      });
      setDraft(null);
      setSaved(true);
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const key = code && Object.hasOwn(errorKeys, code) ? errorKeys[code as keyof typeof errorKeys] : "saveError";
      setError(t(key));
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  const selectClass = cn(fieldClassName, "min-h-11 min-w-0 rounded-lg bg-white px-3 text-sm");
  return (
    <form aria-busy={pending || undefined} className="grid min-w-0 gap-2.5" onSubmit={save}>
      <div className="grid min-w-0 grid-cols-2 items-end gap-2.5 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]">
          <label htmlFor={roleId}>{t("role")}</label>
          <select className={selectClass} disabled={pending} id={roleId} onChange={(event) => {
            const role = roles.find((value) => value === event.currentTarget.value);
            if (role) change({ role });
          }} value={selection.role}>
            {roles.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
          </select>
        </div>
        <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]">
          <label htmlFor={statusId}>{t("memberStatus")}</label>
          <select className={selectClass} disabled={pending} id={statusId} onChange={(event) => {
            const nextStatus = editableStatuses.find((value) => value === event.currentTarget.value);
            if (nextStatus) change({ status: nextStatus });
          }} value={selection.status}>
            {editableStatuses.map((value) => <option key={value} value={value}>{t(`status.${value}`)}</option>)}
          </select>
        </div>
        <Button className="col-span-2 justify-self-start @xl:col-span-1" disabled={!changed || pending} type="submit">
          {t(pending ? "saving" : "save")}
        </Button>
      </div>
      {feedback && <p className="text-sm text-[#942529]" role="alert">{feedback}</p>}
      {saved && <output className="text-sm text-[#09645f]">{t("saved")}</output>}
    </form>
  );
}

export function CompanyMembersLoading() {
  return <CompanyMembersSkeleton />;
}

export function CompanyMembersError({ reset }: { reset: () => void }) {
  const t = useTranslations("provider.companyTeam");
  return (
    <Card role="alert">
      <CardContent>
        <h1 className="text-xl font-semibold">{t("errorTitle")}</h1>
        <Button className="mt-4" onClick={reset} type="button" variant="outline">{t("tryAgain")}</Button>
      </CardContent>
    </Card>
  );
}
