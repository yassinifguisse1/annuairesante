"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { SelectField } from "@/components/ui/select";
import {
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { CompanyLeadAssignmentDto } from "@/convex/leads/assignmentValidators";
import { isAssignmentStaleError } from "@/lib/lead-errors";

export function CompanyLeadAssignmentPanel({
  assignment,
  canManage,
  companyId,
  leadId,
}: {
  assignment: CompanyLeadAssignmentDto | null;
  canManage: boolean;
  companyId: Id<"companies">;
  leadId: Id<"leads">;
}) {
  const t = useTranslations("leadAssignment");
  const provider = useTranslations("provider");
  const candidates = useQuery(
    api.leads.assignmentQueries.listEligibleCompanyLeadAssignmentMembers,
    canManage ? { companyId } : "skip",
  );

  return (
    <section
      aria-labelledby="company-lead-assignment-heading"
      className="border-t border-[#142d3214] p-4 min-[640px]:p-5"
    >
      <h2
        className="text-[0.7rem] font-[760] tracking-[0.09em] text-[#567176] uppercase"
        id="company-lead-assignment-heading"
      >
        {t("title")}
      </h2>
      <p className="mt-2 text-sm font-semibold leading-6 text-[#29464b]">
        {assignment === null
          ? t("unassigned")
          : t("assignedTo", {
              name: assignment.assignee.displayName,
              role: provider(`role.${assignment.assignee.role}`),
            })}
      </p>

      {canManage ? (
        candidates === undefined ? (
          <p className="mt-4 text-sm text-[#567176]" role="status">
            {t("loading")}
          </p>
        ) : candidates.length === 0 ? (
          <p className="mt-4 text-sm text-[#567176]">
            {t("noEligibleMembers")}
          </p>
        ) : (
          <AssignmentEditor
            assignment={assignment}
            candidates={candidates}
            companyId={companyId}
            key={assignment?.updatedAt ?? "unassigned"}
            leadId={leadId}
          />
        )
      ) : assignment !== null ? (
        <p className="mt-3 text-sm font-bold text-[#09645f]">
          {t("assignedToYou")}
        </p>
      ) : null}
    </section>
  );
}

function AssignmentEditor({
  assignment,
  candidates,
  companyId,
  leadId,
}: {
  assignment: CompanyLeadAssignmentDto | null;
  candidates: Array<{
    membershipId: Id<"companyMembers">;
    displayName: string;
    role: "owner" | "manager" | "sales" | "staff";
  }>;
  companyId: Id<"companies">;
  leadId: Id<"leads">;
}) {
  const t = useTranslations("leadAssignment");
  const provider = useTranslations("provider");
  const setAssignment = useMutation(
    api.leads.assignmentMutations.setCompanyLeadAssignment,
  );
  const [selected, setSelected] = useState(
    assignment?.assignee.membershipId ?? "",
  );
  const [pending, setPending] = useState(false);
  const [confirmingUnassign, setConfirmingUnassign] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function updateAssignment(
    assigneeCompanyMemberId: Id<"companyMembers"> | null,
  ) {
    setPending(true);
    setMessage(null);
    setIsError(false);
    try {
      await setAssignment({
        companyId,
        leadId,
        assigneeCompanyMemberId,
        expectedUpdatedAt: assignment?.updatedAt ?? null,
      });
      setConfirmingUnassign(false);
      setMessage(t("updated"));
    } catch (error) {
      setIsError(true);
      setMessage(
        isAssignmentStaleError(error) ? t("conflict") : t("error"),
      );
    } finally {
      setPending(false);
    }
  }

  const changed = selected !== (assignment?.assignee.membershipId ?? "");

  return (
    <div className="mt-3 grid gap-3">
      <label className="grid gap-1.5 text-sm font-bold text-[#29464b]">
        {t("teamMember")}
        <SelectField
          className="min-h-11 w-full rounded-xl border border-[#142d3233] bg-white px-3 text-base font-normal text-[#171d1f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          disabled={pending}
          onValueChange={(value) => {
            setSelected(value as Id<"companyMembers"> | "");
            setMessage(null);
          }}
          options={[
            { value: "", label: t("selectMember") },
            ...candidates.map((candidate) => ({
              value: candidate.membershipId,
              label: `${candidate.displayName} — ${provider(`role.${candidate.role}`)}`,
            })),
          ]}
          value={selected}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          className={primaryButtonClassName}
          disabled={!changed || selected === "" || pending}
          onClick={() => void updateAssignment(selected as Id<"companyMembers">)}
          type="button"
        >
          {pending
            ? t("saving")
            : assignment === null
              ? t("assign")
              : t("reassign")}
        </button>
        {assignment !== null ? (
          <button
            className={`${secondaryButtonClassName} border-[#aa343433] text-[#a42b2b] hover:bg-[#fff5f5]`}
            disabled={pending}
            onClick={() => setConfirmingUnassign(true)}
            type="button"
          >
            {t("unassign")}
          </button>
        ) : null}
      </div>

      {confirmingUnassign ? (
        <div
          aria-labelledby="unassign-confirmation-heading"
          className="rounded-xl border border-[#aa34342e] bg-[#fff8f7] p-3"
          role="group"
        >
          <p className="font-bold text-[#762525]" id="unassign-confirmation-heading">
            {t("confirmTitle")}
          </p>
          <p className="mt-1 text-sm leading-6 text-[#704e4e]">
            {t("confirmDescription")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className={`${secondaryButtonClassName} border-[#aa343433] text-[#a42b2b]`}
              disabled={pending}
              onClick={() => void updateAssignment(null)}
              type="button"
            >
              {pending ? t("saving") : t("confirmUnassign")}
            </button>
            <button
              className={secondaryButtonClassName}
              disabled={pending}
              onClick={() => setConfirmingUnassign(false)}
              type="button"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : null}

      {message ? (
        <p
          aria-live="polite"
          className={`text-sm font-semibold ${isError ? "text-[#a42b2b]" : "text-[#087f78]"}`}
          role={isError ? "alert" : "status"}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
