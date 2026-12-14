"use client";

import { useMutation, useQuery } from "convex/react";
import { LoaderCircle, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LeadAssignmentDto, LeadProviderRef } from "@/convex/leads/validators";
import type { CompanyMemberRole, ProfessionalMemberRole } from "@/domain/provider-team-permissions";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { useTeamRoleLabel } from "@/lib/team-role-label";
import { cn } from "@/lib/utils";

const errorKeys = {
  LEAD_ASSIGNMENT_CHANGED: "changed",
  LEAD_ASSIGNEE_UNAVAILABLE: "unavailable",
} as const;

const inactiveValue = "inactive";

export function LeadAssigneeName({ assignment }: { assignment: LeadAssignmentDto | undefined }) {
  const t = useTranslations("leadsInbox.assignment");
  const assignee = assignment?.assignee;
  if (assignee?.status === "active") {
    return <bdi className="wrap-anywhere">{assignee.displayName}</bdi>;
  }
  return <span>{t(assignee?.status === "inactive" ? "inactive" : "unassigned")}</span>;
}

type LeadAssignee = {
  memberId: Id<"professionalMembers"> | Id<"companyMembers">;
  displayName: string;
  role: ProfessionalMemberRole | CompanyMemberRole;
  customRoleName?: string;
};

/** Team members who can be given a Lead, for either listing type. */
function useLeadAssignees(provider: LeadProviderRef): LeadAssignee[] | undefined {
  const professionalMembers = useQuery(
    api.leads.assignment.listProfessionalLeadAssignees,
    provider.kind === "professional" ? { professionalId: provider.id } : "skip",
  );
  const companyMembers = useQuery(
    api.leads.assignment.listCompanyLeadAssignees,
    provider.kind === "company" ? { companyId: provider.id } : "skip",
  );
  return provider.kind === "professional" ? professionalMembers : companyMembers;
}

export function LeadAssignment({ assignment, leadId, provider }: {
  assignment: LeadAssignmentDto | undefined;
  leadId: Id<"leads">;
  provider: LeadProviderRef;
}) {
  const t = useTranslations("leadsInbox.assignment");
  const roleLabel = useTeamRoleLabel();
  const locale = useLocale();
  const assigneeId = useId();
  const helpId = useId();
  const members = useLeadAssignees(provider);
  const saveProfessionalAssignment = useMutation(api.leads.assignment.setProfessionalLeadAssignee);
  const saveCompanyAssignment = useMutation(api.leads.assignment.setCompanyLeadAssignee);
  const [draft, setDraft] = useState<{ value: string; revision: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);

  const assignee = assignment?.assignee;
  const revision = assignment?.revision ?? 0;
  const currentMember = assignee?.status === "active" ? assignee : null;
  const currentValue = currentMember?.memberId ?? (assignee?.status === "inactive" ? inactiveValue : "");
  const candidate = members?.find(({ memberId }) => memberId === draft?.value);
  const stale = draft !== null && draft.revision !== revision;
  const unavailable = draft !== null && draft.value !== "" && members !== undefined && candidate === undefined;
  const selectedValue = draft && !stale && !unavailable ? draft.value : currentValue;
  const hasChange = members !== undefined && selectedValue !== currentValue;
  const feedback = error ?? (stale ? t("changed") : unavailable ? t("unavailable") : null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasChange || saving.current) return;
    saving.current = true;
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const memberId = candidate?.memberId ?? null;
      if (provider.kind === "professional") {
        await saveProfessionalAssignment({
          professionalId: provider.id,
          leadId,
          memberId: memberId as Id<"professionalMembers"> | null,
          expectedRevision: revision,
        });
      } else {
        await saveCompanyAssignment({
          companyId: provider.id,
          leadId,
          memberId: memberId as Id<"companyMembers"> | null,
          expectedRevision: revision,
        });
      }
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

  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><UserRound aria-hidden="true" size={18} /></span>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form aria-busy={pending || members === undefined || undefined} className="grid gap-3" onSubmit={submit}>
          <div className="grid min-w-0 gap-1.5 text-sm font-semibold text-[#29464b]">
            <label htmlFor={assigneeId}>{t("assignee")}</label>
            <p className="text-sm leading-relaxed font-normal text-[#50676b]" id={helpId}>{t("help")}</p>
            <select
              aria-describedby={helpId}
              className={cn(fieldClassName, "min-h-11 min-w-0 rounded-lg bg-white px-3 text-sm")}
              disabled={pending || members === undefined}
              id={assigneeId}
              onChange={(event) => {
                setDraft({ value: event.currentTarget.value, revision });
                setSaved(false);
                setError(null);
              }}
              value={selectedValue}
            >
              <option value="">{t("unassigned")}</option>
              {assignee?.status === "inactive" && <option disabled value={inactiveValue}>{t("inactive")}</option>}
              {currentMember && !members?.some(({ memberId }) => memberId === currentMember.memberId) && (
                <option disabled value={currentMember.memberId}>{currentMember.displayName}</option>
              )}
              {[...(members ?? [])].sort((a, b) => a.displayName.localeCompare(b.displayName, locale)).map((member) => (
                <option key={member.memberId} value={member.memberId}>
                  {t("teamMember", { name: member.displayName, role: roleLabel(member) })}
                </option>
              ))}
            </select>
          </div>
          {assignee?.status === "inactive" && (
            <p className="text-sm leading-relaxed text-[#50676b]">{t("inactiveHelp")}</p>
          )}
          {feedback && <p className="text-sm text-[#942529]" role="alert">{feedback}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!hasChange || pending} type="submit">
              {pending && <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
              {t(pending ? "saving" : "save")}
            </Button>
            <output className="text-sm text-[#09645f]">{saved ? t("saved") : ""}</output>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
