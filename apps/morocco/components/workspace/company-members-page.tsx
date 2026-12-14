"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ChevronDown, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";

import { CompanyMembersSkeleton } from "@/components/loading/account-skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import {
  CompanyCustomRoles,
  CompanyRoleSelect,
  CreateCustomRole,
  type CompanyCustomRole,
  type CompanyRoleChoice,
} from "@/components/workspace/company-custom-roles";
import { CompanyInvitations } from "@/components/workspace/company-invitations";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import {
  CompanyPermissionsSelector,
  PermissionChipList,
} from "@/components/workspace/provider-team-controls";
import { RequireAuth } from "@/components/workspace/require-auth";
import { LeaveTeamButton, RemoveTeamMemberButton } from "@/components/workspace/team-membership-actions";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  COMPANY_MEMBER_ROLES,
  CUSTOM_COMPANY_ROLE_BASE,
  DEFAULT_COMPANY_ROLE_PERMISSIONS,
  isCustomCompanyPermissions,
  resolveCompanyPermissions,
  samePermissionList,
  type CompanyMemberPermission,
  type CompanyMemberRole,
} from "@/domain/provider-team-permissions";
import { useRouter } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { useTeamRoleLabel } from "@/lib/team-role-label";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

type Team = NonNullable<
  FunctionReturnType<typeof api.companies.team.getCompanyTeam>
>;
type Member = Team["members"][number];
type EditableStatus = Exclude<Member["status"], "archived">;
type MembershipDraft = {
  role: CompanyMemberRole;
  customRoleId: Id<"companyCustomRoles"> | undefined;
  status: EditableStatus;
  permissions: CompanyMemberPermission[];
  updatedAt: number;
};

const editableStatuses = ["active", "suspended"] as const;
const errorKeys = {
  COMPANY_TEAM_MEMBER_CHANGED: "changed",
  COMPANY_MEMBER_ACCOUNT_NOT_FOUND: "unavailable",
  COMPANY_MEMBER_NOT_FOUND: "unavailable",
  LAST_COMPANY_OWNER_REQUIRED: "lastOwner",
  COMPANY_OWNER_REQUIRED: "ownerRequired",
  COMPANY_CUSTOM_ROLE_NOT_FOUND: "roleUnavailable",
  ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP: "unavailable",
} as const;

export function CompanyMembersPage({ slug }: { slug: string }) {
  return (
    <RequireAuth loading={<CompanyMembersSkeleton />}>
      <CompanyMembersPageContent slug={slug} />
    </RequireAuth>
  );
}

function CompanyMembersPageContent({ slug }: { slug: string }) {
  const t = useTranslations("provider.companyTeam");
  const pt = useTranslations("provider.professionalTeam");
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
          <CardDescription className="mt-2">
            {t("accessDeniedDescription")}
          </CardDescription>
        </CardContent>
      </Card>
    );
  }

  const members = [...team.members].sort((left, right) =>
    left.displayName.localeCompare(right.displayName, locale),
  );

  return (
    <div className="grid min-w-0 gap-5">
      <DashboardHeading title={t("title")} type={team.displayName} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <CardDescription>{t("description")}</CardDescription>
        {!team.canManage && (
          <span className="rounded-full bg-[#edf5f1] px-3 py-1 text-xs font-semibold text-[#35645b]">
            {t("readOnly")}
          </span>
        )}
        <div className="ms-auto">
          {team.canLeave ? (
            <LeaveTeamButton
              listingName={team.displayName}
              onConfirm={async () => {
                await leave({ companyId: team.companyId });
                router.replace(pathnames.workspaceHome);
              }}
            />
          ) : (
            <p className="text-xs text-[#50676b]">
              {pt("soleOwnerCannotLeave")}
            </p>
          )}
        </div>
      </div>

      {team.canManage && (
        <CompanyInvitations
          canGrantTeamManage={team.canGrantTeamManage}
          canManageCustomRoles={team.canManageCustomRoles}
          companyId={team.companyId}
          customRoles={team.customRoles}
          key={team.companyId}
        />
      )}

      <Card className="overflow-hidden">
        {members.length === 0 ? (
          <CardContent>
            <CardDescription>{t("emptyTitle")}</CardDescription>
          </CardContent>
        ) : (
          <ul
            aria-label={t("title")}
            className="divide-y divide-[#dce6e3]"
            role="list"
          >
            {members.map((member) => (
              <CompanyMemberRow
                canGrantTeamManage={team.canGrantTeamManage}
                canManageCustomRoles={team.canManageCustomRoles}
                canManageOwners={team.canManageOwners}
                companyId={team.companyId}
                customRoles={team.customRoles}
                isViewer={member.membershipId === team.viewerMembershipId}
                key={member.membershipId}
                member={member}
              />
            ))}
          </ul>
        )}
      </Card>

      {team.canManageCustomRoles && (
        <CompanyCustomRoles companyId={team.companyId} customRoles={team.customRoles} />
      )}
    </div>
  );
}

function CompanyMemberRow({
  canGrantTeamManage,
  canManageCustomRoles,
  canManageOwners,
  companyId,
  customRoles,
  isViewer,
  member,
}: {
  canGrantTeamManage: boolean;
  canManageCustomRoles: boolean;
  canManageOwners: boolean;
  companyId: Id<"companies">;
  customRoles: readonly CompanyCustomRole[];
  isViewer: boolean;
  member: Member;
}) {
  const remove = useMutation(api.companies.team.removeCompanyTeamMember);
  const t = useTranslations("provider.companyTeam");
  const roleLabel = useTeamRoleLabel();
  const nameId = useId();
  const status = member.status;

  return (
    <li
      aria-labelledby={nameId}
      className="@container grid min-w-0 px-4 py-4 sm:px-5"
      role="listitem"
    >
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-[minmax(12rem,1fr)_minmax(0,1.65fr)]">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              member.role === "owner"
                ? "bg-[#e3f3ec] text-[#085d56]"
                : "bg-[#edf5f1] text-[#09645f]",
            )}
          >
            {member.role === "owner" ? (
              <ShieldCheck aria-hidden="true" size={18} />
            ) : (
              <UserRound aria-hidden="true" size={18} />
            )}
          </span>
          <div className="grid min-w-0 flex-1 gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="wrap-anywhere" id={nameId}>
                <bdi>{member.displayName}</bdi>
              </CardTitle>
              {isViewer && (
                <Badge className="border-[#cbe0d9] bg-[#eef7f4] text-[#095d57]">
                  {t("you")}
                </Badge>
              )}
              {status === "suspended" && (
                <Badge className="border-[#e8c6c6] bg-[#fdf0f0] text-[#942529]">
                  {t("status.suspended")}
                </Badge>
              )}
            </div>
            {member.email && (
              <p className="text-sm wrap-anywhere text-[#29464b]">
                <span className="sr-only">{t("email")}: </span>
                <bdi dir="ltr">{member.email}</bdi>
              </p>
            )}
            <p className="text-sm text-[#50676b]">
              {t(`crmAccess.${member.crmScope}`)}
            </p>
            <PermissionChipList
              custom={member.hasCustomPermissions}
              isOwner={member.role === "owner"}
              permissions={member.permissions}
            />
            {member.isRemovable && (
              <div className="-ms-3 pt-0.5">
                <RemoveTeamMemberButton
                  memberName={member.displayName}
                  onConfirm={() =>
                    remove({
                      companyId,
                      membershipId: member.membershipId,
                      expectedUpdatedAt: member.updatedAt,
                    })
                  }
                />
              </div>
            )}
          </div>
        </div>

        {member.isEditable && status !== "archived" ? (
          <CompanyMemberEditor
            canGrantTeamManage={canGrantTeamManage}
            canManageCustomRoles={canManageCustomRoles}
            canManageOwners={canManageOwners}
            companyId={companyId}
            customRoles={customRoles}
            member={member}
            status={status}
          />
        ) : (
          <dl className="grid grid-cols-2 gap-3 text-sm @2xl:self-center">
            <div>
              <dt className="text-xs font-semibold text-[#50676b]">{t("role")}</dt>
              <dd className="mt-1">{roleLabel(member)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#50676b]">
                {t("memberStatus")}
              </dt>
              <dd className="mt-1">{t(`status.${status}`)}</dd>
            </div>
          </dl>
        )}
      </div>
    </li>
  );
}

function CompanyMemberEditor({
  canGrantTeamManage,
  canManageCustomRoles,
  canManageOwners,
  companyId,
  customRoles,
  member,
  status,
}: {
  canGrantTeamManage: boolean;
  canManageCustomRoles: boolean;
  canManageOwners: boolean;
  companyId: Id<"companies">;
  customRoles: readonly CompanyCustomRole[];
  member: Member;
  status: EditableStatus;
}) {
  const t = useTranslations("provider.companyTeam");
  const pt = useTranslations("provider.permissions");
  const ct = useTranslations("provider.customRoles");
  const roleId = useId();
  const statusId = useId();
  const update = useMutation(api.companies.team.updateCompanyTeamMember);
  const [draft, setDraft] = useState<MembershipDraft | null>(null);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);

  const stale = draft !== null && draft.updatedAt !== member.updatedAt;
  const current: MembershipDraft = {
    role: member.role,
    customRoleId: member.customRoleId,
    status,
    permissions: member.permissions,
    updatedAt: member.updatedAt,
  };
  const selection = draft !== null && !stale ? draft : current;
  const selectedCustomRole =
    selection.customRoleId === undefined
      ? null
      : customRoles.find((role) => role.customRoleId === selection.customRoleId) ?? null;
  const customRoleMissing =
    selection.customRoleId !== undefined && selectedCustomRole === null;
  const effectiveSelectionPermissions = resolveCompanyPermissions(
    selection.role,
    selection.permissions,
  );
  const changed =
    selection.role !== current.role ||
    selection.customRoleId !== current.customRoleId ||
    selection.status !== current.status ||
    !samePermissionList(effectiveSelectionPermissions, current.permissions);
  const feedback = error ?? (stale && !pending ? t("changed") : null);
  const availableRoles = canManageOwners
    ? COMPANY_MEMBER_ROLES
    : COMPANY_MEMBER_ROLES.filter((value) => value !== "owner");

  function change(
    values: Partial<Omit<MembershipDraft, "updatedAt">>,
  ) {
    setDraft({
      role: values.role ?? selection.role,
      customRoleId: "customRoleId" in values ? values.customRoleId : selection.customRoleId,
      status: values.status ?? selection.status,
      permissions: values.permissions ?? selection.permissions,
      updatedAt: current.updatedAt,
    });
    setSaved(false);
    setError(null);
  }

  function handleRoleChange(choice: CompanyRoleChoice<CompanyMemberRole>) {
    if (choice.customRoleId === undefined) {
      change({
        role: choice.role,
        customRoleId: undefined,
        permissions: [...DEFAULT_COMPANY_ROLE_PERMISSIONS[choice.role]],
      });
      return;
    }
    change({
      role: CUSTOM_COMPANY_ROLE_BASE,
      customRoleId: choice.customRoleId,
      permissions: [],
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || customRoleMissing || saving.current) return;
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
        ...(selection.customRoleId !== undefined
          ? { customRoleId: selection.customRoleId }
          : selection.role === "owner"
            ? {}
            : { permissions: effectiveSelectionPermissions }),
        expectedUpdatedAt: selection.updatedAt,
      });
      setDraft(null);
      setSaved(true);
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const key =
        code && Object.hasOwn(errorKeys, code)
          ? errorKeys[code as keyof typeof errorKeys]
          : "saveError";
      setError(t(key));
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  const cancelButton = (
    <button
      className="min-h-9 justify-self-start rounded-lg px-2.5 text-xs font-semibold text-[#50676b] hover:bg-[#edf5f1] hover:text-[#142d32]"
      disabled={pending}
      onClick={() => {
        setDraft(null);
        setError(null);
      }}
      type="button"
    >
      {t("cancel")}
    </button>
  );
  const selectClass = cn(
    fieldClassName,
    "min-h-11 min-w-0 rounded-lg bg-white px-3 text-sm",
  );

  return (
    <form
      aria-busy={pending || undefined}
      className="grid min-w-0 gap-3"
      onSubmit={save}
    >
      <div className="grid min-w-0 grid-cols-2 items-end gap-2.5 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]">
          <label htmlFor={roleId}>{t("role")}</label>
          <CompanyRoleSelect
            builtInRoles={availableRoles}
            className={selectClass}
            customRoles={customRoles}
            disabled={pending}
            id={roleId}
            onChange={handleRoleChange}
            value={
              selection.customRoleId === undefined
                ? { role: selection.role }
                : { customRoleId: selection.customRoleId }
            }
          />
        </div>

        <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]">
          <label htmlFor={statusId}>{t("memberStatus")}</label>
          <select
            className={selectClass}
            disabled={pending}
            id={statusId}
            onChange={(event) => {
              const nextStatus = editableStatuses.find(
                (value) => value === event.currentTarget.value,
              );
              if (nextStatus) change({ status: nextStatus });
            }}
            value={selection.status}
          >
            {editableStatuses.map((value) => (
              <option key={value} value={value}>
                {t(`status.${value}`)}
              </option>
            ))}
          </select>
        </div>

        <Button
          className="col-span-2 justify-self-start @xl:col-span-1"
          disabled={!changed || customRoleMissing || pending}
          type="submit"
        >
          {t(pending ? "saving" : "save")}
        </Button>
      </div>

      {canManageCustomRoles && (
        <CreateCustomRole
          companyId={companyId}
          customRoleCount={customRoles.length}
          disabled={pending}
          onCreated={(customRoleId) => handleRoleChange({ customRoleId })}
        />
      )}

      {selection.customRoleId !== undefined ? (
        <div className="grid gap-2.5">
          {selectedCustomRole && selection.customRoleId !== current.customRoleId && (
            <PermissionChipList permissions={selectedCustomRole.permissions} />
          )}
          <p className="text-xs leading-5 text-[#50676b]">{ct("permissionsFromRole")}</p>
          {changed && cancelButton}
        </div>
      ) : selection.role === "owner" ? (
        <p className="rounded-xl border border-[#d6e7e2] bg-[#f4f9f7] px-3 py-2 text-xs leading-5 text-[#355459]">
          {pt("ownerLockedDescription")}
        </p>
      ) : (
        <div className="grid gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-expanded={permissionsOpen}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#d0dfd9] bg-[#f7faf9] px-3 py-1.5 text-xs font-semibold text-[#1c4b47] transition-colors hover:bg-[#ebf4f1] focus-visible:outline-2 focus-visible:outline-[#087f78]"
              onClick={() => setPermissionsOpen((open) => !open)}
              type="button"
            >
              <SlidersHorizontal aria-hidden="true" size={14} />
              {pt("customizeToggle", {
                count: effectiveSelectionPermissions.length,
              })}
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "transition-transform",
                  permissionsOpen && "rotate-180",
                )}
                size={14}
              />
            </button>
            {changed && cancelButton}
          </div>

          {permissionsOpen && (
            <div className="rounded-xl border border-[#dce6e3] bg-[#fafcfb] p-3.5">
              <CompanyPermissionsSelector
                canGrantTeamManage={canGrantTeamManage}
                disabled={pending}
                onChange={(nextPermissions) =>
                  change({ permissions: nextPermissions })
                }
                onReset={() =>
                  change({
                    permissions: [
                      ...DEFAULT_COMPANY_ROLE_PERMISSIONS[selection.role],
                    ],
                  })
                }
                showReset={isCustomCompanyPermissions(
                  selection.role,
                  effectiveSelectionPermissions,
                )}
                value={effectiveSelectionPermissions}
              />
            </div>
          )}
        </div>
      )}

      {feedback && (
        <p className="text-sm text-[#942529]" role="alert">
          {feedback}
        </p>
      )}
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
        <Button
          className="mt-4"
          onClick={reset}
          type="button"
          variant="outline"
        >
          {t("tryAgain")}
        </Button>
      </CardContent>
    </Card>
  );
}
