"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  CompanyMemberRole,
  ProfessionalMemberRole,
} from "@/domain/provider-team-permissions";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { useTeamRoleLabel } from "@/lib/team-role-label";

type Target =
  | { type: "professional"; id: Id<"professionals"> }
  | { type: "company"; id: Id<"companies"> };
type Role = ProfessionalMemberRole | CompanyMemberRole;
type Member = {
  membershipId: Id<"professionalMembers"> | Id<"companyMembers">;
  countryUserId: Id<"countryUsers">;
  displayName: string | null;
  role: Role;
  customRoleName?: string;
  status: "active" | "archived" | "suspended";
};
/** Select value standing for a member's current Custom Company Role. */
const customRoleValue = "custom";
type Feedback = { kind: "success" | "error"; message: string };

const rolesByType = {
  professional: ["owner", "manager", "secretary", "editor"] as const satisfies readonly ProfessionalMemberRole[],
  company: ["owner", "manager", "sales", "staff"] as const satisfies readonly CompanyMemberRole[],
};

function useMemberErrors() {
  const t = useTranslations("adminListingManagement.members.errors");
  return (error: unknown) => {
    switch (getConvexErrorCode(error)) {
      case "LAST_PROFESSIONAL_OWNER":
      case "LAST_COMPANY_OWNER_REQUIRED":
        return t("lastOwner");
      case "ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP":
        return t("adminAccount");
      case "COUNTRY_USER_NOT_FOUND":
        return t("inactiveAccount");
      case "DUPLICATE_PROFESSIONAL_MEMBER":
      case "DUPLICATE_COMPANY_MEMBER":
        return t("duplicate");
      case "COMPANY_MEMBER_LIMIT":
      case "PROFESSIONAL_MEMBER_LIMIT":
        return t("limit");
      case "ARCHIVED_COMPANY_IMMUTABLE":
        return t("archived");
      case "FORBIDDEN":
        return t("forbidden");
      default:
        return t("generic");
    }
  };
}

/**
 * Entity-scoped membership roster for administrators holding
 * `professionals.members.manage` or `companies.members.manage`. Accounts are
 * identified by the reference shown in Personal Account Settings, never by email.
 */
export function AdminListingMembers({ target, name }: Readonly<{ target: Target; name: string }>) {
  const t = useTranslations("adminListingManagement.members");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const canQuery = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const professionalMembers = useQuery(
    api.professionals.queries.listProfessionalMembers,
    canQuery && target.type === "professional" ? { professionalId: target.id } : "skip",
  );
  const companyMembers = useQuery(
    api.companies.queries.listCompanyMembers,
    canQuery && target.type === "company" ? { companyId: target.id } : "skip",
  );
  const members: Member[] | undefined = target.type === "professional" ? professionalMembers : companyMembers;
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const activeOwners = members?.filter((member) => member.role === "owner" && member.status === "active").length ?? 0;

  return (
    <section aria-labelledby="admin-listing-members" className="grid min-w-0 gap-4">
      <div>
        <h2 className="text-lg font-semibold text-[#172e32]" id="admin-listing-members">{t("title")}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-[#50676b]">{t("description", { name })}</p>
      </div>
      {feedback && (
        <p
          className={feedback.kind === "success"
            ? "rounded-xl border border-[#087f7830] bg-[#eefaf7] px-4 py-3 text-sm font-semibold text-[#09645f]"
            : "rounded-xl bg-[#fff5f5] px-4 py-3 text-sm font-semibold text-[#9b2c2c]"}
          role={feedback.kind === "success" ? "status" : "alert"}
        >
          {feedback.message}
        </p>
      )}
      <AddMemberForm onFeedback={setFeedback} target={target} />
      {members === undefined ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">{t("loading")}</p>
      ) : members.length === 0 ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`}>{t("empty")}</p>
      ) : (
        <div className={`${adminReviewPanelClass} overflow-hidden`}>
          <Table aria-label={t("roster")} className="min-w-[40rem]" scrollLabel={t("roster")}>
            <TableHeader className="bg-[#f4f8f7]">
              <TableRow>
                <TableHead scope="col">{t("columns.member")}</TableHead>
                <TableHead scope="col">{t("columns.role")}</TableHead>
                <TableHead scope="col">{t("columns.status")}</TableHead>
                <TableHead className="text-end" scope="col">{t("columns.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <MemberRow
                  isLastOwner={member.role === "owner" && member.status === "active" && activeOwners <= 1}
                  key={member.membershipId}
                  member={member}
                  onFeedback={setFeedback}
                  target={target}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

function AddMemberForm({ target, onFeedback }: Readonly<{ target: Target; onFeedback: (feedback: Feedback | null) => void }>) {
  const t = useTranslations("adminListingManagement.members");
  const roleLabels = useTranslations("provider.role");
  const errorMessage = useMemberErrors();
  const referenceId = useId();
  const roleId = useId();
  const [reference, setReference] = useState("");
  const [selected, setSelected] = useState("");
  const [role, setRole] = useState<Role>("owner");
  const [busy, setBusy] = useState(false);
  const candidate = useQuery(
    api.providers.memberCandidates.findMemberCandidate,
    selected ? { accountReference: selected, listingType: target.type } : "skip",
  );
  const assignProfessional = useMutation(api.professionals.mutations.assignProfessionalMember);
  const assignCompany = useMutation(api.companies.mutations.assignCompanyMember);

  function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFeedback(null);
    setSelected(reference.trim());
  }

  async function add() {
    if (!candidate?.canHoldMembership || busy) return;
    setBusy(true);
    onFeedback(null);
    try {
      if (target.type === "professional") {
        await assignProfessional({
          professionalId: target.id,
          countryUserId: candidate.countryUserId,
          role: (rolesByType.professional.find((entry) => entry === role) ?? "manager"),
        });
      } else {
        await assignCompany({
          companyId: target.id,
          countryUserId: candidate.countryUserId,
          role: (rolesByType.company.find((entry) => entry === role) ?? "manager"),
        });
      }
      onFeedback({ kind: "success", message: t("added", { name: candidate.displayName }) });
      setReference("");
      setSelected("");
    } catch (error) {
      onFeedback({ kind: "error", message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`}>
      <h3 className="text-base font-semibold text-[#172e32]">{t("add")}</h3>
      <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={find}>
        <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={referenceId}>
          {t("accountReference")}
          <input
            className={fieldClassName}
            dir="ltr"
            id={referenceId}
            maxLength={128}
            onChange={(event) => setReference(event.currentTarget.value)}
            required
            value={reference}
          />
        </label>
        <button className={secondaryButtonClassName} disabled={!reference.trim()} type="submit">{t("find")}</button>
      </form>
      <p className="text-xs leading-5 text-[#50676b]">{t("referenceHelp")}</p>
      {selected && candidate === undefined && <p className="text-sm text-[#50676b]" role="status">{t("searching")}</p>}
      {selected && candidate === null && <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">{t("notFound")}</p>}
      {candidate && (
        <div className="grid gap-3 rounded-xl bg-[#f2f8f5] p-3">
          <p className="text-sm text-[#243e42]">
            <bdi className="font-semibold">{candidate.displayName}</bdi>
            {" · "}
            <bdi dir="ltr">{candidate.email}</bdi>
          </p>
          {candidate.canHoldMembership ? (
            <div className="grid gap-2 sm:grid-cols-[minmax(0,14rem)_auto] sm:items-end">
              <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={roleId}>
                {t("role")}
                <select
                  className={fieldClassName}
                  id={roleId}
                  onChange={(event) => setRole(event.currentTarget.value as Role)}
                  value={role}
                >
                  {rolesByType[target.type].map((entry) => (
                    <option key={entry} value={entry}>{roleLabels(entry)}</option>
                  ))}
                </select>
              </label>
              <button className={primaryButtonClassName} disabled={busy} onClick={() => void add()} type="button">
                {t("addSubmit")}
              </button>
            </div>
          ) : (
            <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">
              {candidate.hasAdministrativeAccess ? t("errors.adminAccount") : t("errors.inactiveAccount")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function MemberRow({ member, target, isLastOwner, onFeedback }: Readonly<{
  member: Member;
  target: Target;
  isLastOwner: boolean;
  onFeedback: (feedback: Feedback | null) => void;
}>) {
  const t = useTranslations("adminListingManagement.members");
  const roleLabels = useTranslations("provider.role");
  const memberRoleLabel = useTeamRoleLabel();
  const errorMessage = useMemberErrors();
  const roleId = useId();
  const [busy, setBusy] = useState(false);
  const updateProfessional = useMutation(api.professionals.mutations.updateProfessionalMemberRole);
  const updateCompany = useMutation(api.companies.mutations.updateCompanyMember);
  const archiveProfessional = useMutation(api.professionals.mutations.archiveProfessionalMember);
  const archiveCompany = useMutation(api.companies.mutations.archiveCompanyMember);
  const name = member.displayName ?? t("notRecorded");
  const removed = member.status === "archived";

  async function changeRole(role: Role) {
    if (busy || (role === member.role && member.customRoleName === undefined)) return;
    setBusy(true);
    onFeedback(null);
    try {
      if (target.type === "professional") {
        await updateProfessional({
          membershipId: member.membershipId as Id<"professionalMembers">,
          role: (rolesByType.professional.find((entry) => entry === role) ?? "manager"),
        });
      } else {
        await updateCompany({
          membershipId: member.membershipId as Id<"companyMembers">,
          role: (rolesByType.company.find((entry) => entry === role) ?? "manager"),
        });
      }
      onFeedback({ kind: "success", message: t("roleChanged", { name, role: roleLabels(role) }) });
    } catch (error) {
      onFeedback({ kind: "error", message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    onFeedback(null);
    const allowLastOwnerRemoval = isLastOwner ? { allowLastOwnerRemoval: true } : {};
    if (target.type === "professional") {
      await archiveProfessional({ membershipId: member.membershipId as Id<"professionalMembers">, ...allowLastOwnerRemoval });
    } else {
      await archiveCompany({ membershipId: member.membershipId as Id<"companyMembers">, ...allowLastOwnerRemoval });
    }
    onFeedback({ kind: "success", message: t("removed", { name }) });
  }

  return (
    <TableRow>
      <TableCell className="min-w-0">
        <p className="font-semibold text-[#172e32] wrap-anywhere"><bdi>{name}</bdi></p>
        <code className="text-xs text-[#50676b] wrap-anywhere" dir="ltr">{member.countryUserId}</code>
      </TableCell>
      <TableCell>
        {removed ? memberRoleLabel(member) : (
          <>
            <label className="sr-only" htmlFor={roleId}>{t("changeRole", { name })}</label>
            <select
              className={`${fieldClassName} min-h-11 w-auto py-1`}
              disabled={busy}
              id={roleId}
              onChange={(event) => void changeRole(event.currentTarget.value as Role)}
              value={member.customRoleName === undefined ? member.role : customRoleValue}
            >
              {/* Only the Company's Owners assign custom roles; an administrator can replace one. */}
              {member.customRoleName !== undefined && (
                <option disabled value={customRoleValue}>{member.customRoleName}</option>
              )}
              {rolesByType[target.type].map((entry) => (
                <option key={entry} value={entry}>{roleLabels(entry)}</option>
              ))}
            </select>
          </>
        )}
      </TableCell>
      <TableCell>{t(`status.${member.status}`)}</TableCell>
      <TableCell className="text-end">
        {!removed && (
          <ApprovalDialog
            cancelLabel={t("cancel")}
            confirmLabel={isLastOwner ? t("removeLastOwner") : t("remove")}
            description={isLastOwner ? t("removeLastOwnerDescription", { name }) : t("removeDescription", { name })}
            destructive
            getErrorMessage={errorMessage}
            onConfirm={remove}
            title={t("removeTitle", { name })}
            triggerAriaLabel={t("removeMember", { name })}
            triggerLabel={t("remove")}
          />
        )}
      </TableCell>
    </TableRow>
  );
}
