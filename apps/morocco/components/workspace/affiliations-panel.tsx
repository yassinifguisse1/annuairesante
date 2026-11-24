"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { LoaderCircle, Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Badge } from "@/components/ui/badge";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  SettingsActionButton,
  SettingsFeedback,
  SettingsLoading,
} from "@/components/workspace/settings-controls";
import {
  WorkspaceDataTable,
  workspaceTableActionClass,
} from "@/components/workspace/workspace-data-table";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { providerErrorMessageKey } from "@/lib/provider-errors";

type Props =
  | { side: "professional"; professionalId: Id<"professionals"> }
  | { side: "company"; companyId: Id<"companies"> };
type SuccessKey =
  | "requestSaved"
  | "accepted"
  | "declined"
  | "cancelled"
  | "ended"
  | "branchRequested";
type ConfirmKey =
  "confirmDecline" | "confirmCancel" | "confirmEnd" | "confirmEndBranch";
type AffiliationRow = FunctionReturnType<
  typeof api.affiliations.queries.getProfessionalAffiliationWorkspace
>["rows"][number];
type AffiliationId = AffiliationRow["id"];

type AffiliationTableRow = {
  affiliation: AffiliationRow;
  name: string;
  statusLabel: string;
  actions: ReactNode;
};

const groupOrder = ["incoming", "active", "outgoing", "history"] as const;

const tableColumns = [
  {
    id: "counterpart",
    cell: ({ row: { original } }) => (
      <p className="font-semibold wrap-anywhere">
        <bdi>{original.name}</bdi>
      </p>
    ),
  },
  {
    id: "status",
    cell: ({ row: { original } }) => (
      <Badge
        className={
          original.affiliation.status === "active"
            ? "border-[#bddfd5] bg-[#edf8f4] text-[#126044]"
            : "border-[#dce6e3] bg-[#f4f8f7] text-[#345459]"
        }
      >
        {original.statusLabel}
      </Badge>
    ),
  },
  {
    id: "actions",
    cell: ({ row: { original } }) => (
      <div className="flex flex-wrap justify-end gap-1">{original.actions}</div>
    ),
  },
] as const satisfies readonly ColumnDef<AffiliationTableRow>[];

export function AffiliationsPanel(props: Props) {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const professionalWorkspace = useQuery(
    api.affiliations.queries.getProfessionalAffiliationWorkspace,
    props.side === "professional"
      ? { professionalId: props.professionalId }
      : "skip",
  );
  const companyWorkspace = useQuery(
    api.affiliations.queries.getCompanyAffiliationWorkspace,
    props.side === "company" ? { companyId: props.companyId } : "skip",
  );
  const workspace =
    props.side === "professional" ? professionalWorkspace : companyWorkspace;
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<AffiliationId | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const requestInput = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement | null>(null);
  const editHeading = useRef<HTMLHeadingElement>(null);
  const [slug, setSlug] = useState("");
  const normalizedSlug = slug.trim().toLowerCase();
  const companyCandidate = useQuery(
    api.affiliations.queries.findPublishedCompanyCandidateBySlug,
    props.side === "professional" && normalizedSlug.length > 1
      ? { professionalId: props.professionalId, slug: normalizedSlug }
      : "skip",
  );
  const professionalCandidate = useQuery(
    api.affiliations.queries.findPublishedProfessionalCandidateBySlug,
    props.side === "company" && normalizedSlug.length > 1
      ? { companyId: props.companyId, slug: normalizedSlug }
      : "skip",
  );
  const externalCandidate =
    props.side === "professional" ? companyCandidate : professionalCandidate;
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const mutations = api.affiliations.mutations;
  const isProfessional = props.side === "professional";
  const requestAffiliation = useMutation(
    isProfessional
      ? mutations.requestAffiliationFromProfessional
      : mutations.requestAffiliationFromCompany,
  );
  const rerequestAffiliation = useMutation(
    isProfessional
      ? mutations.rerequestAffiliationFromProfessional
      : mutations.rerequestAffiliationFromCompany,
  );
  const acceptAffiliation = useMutation(
    isProfessional
      ? mutations.acceptAffiliationAsProfessional
      : mutations.acceptAffiliationAsCompany,
  );
  const declineAffiliation = useMutation(
    isProfessional
      ? mutations.declineAffiliationAsProfessional
      : mutations.declineAffiliationAsCompany,
  );
  const cancelAffiliation = useMutation(
    isProfessional
      ? mutations.cancelAffiliationAsProfessional
      : mutations.cancelAffiliationAsCompany,
  );
  const endAffiliation = useMutation(
    isProfessional
      ? mutations.endAffiliationAsProfessional
      : mutations.endAffiliationAsCompany,
  );
  const requestBranch = useMutation(
    isProfessional
      ? mutations.requestBranchFromProfessional
      : mutations.requestBranchFromCompany,
  );
  const rerequestBranch = useMutation(
    isProfessional
      ? mutations.rerequestBranchFromProfessional
      : mutations.rerequestBranchFromCompany,
  );
  const acceptBranch = useMutation(
    isProfessional
      ? mutations.acceptBranchAsProfessional
      : mutations.acceptBranchAsCompany,
  );
  const declineBranch = useMutation(
    isProfessional
      ? mutations.declineBranchAsProfessional
      : mutations.declineBranchAsCompany,
  );
  const cancelBranch = useMutation(
    isProfessional
      ? mutations.cancelBranchAsProfessional
      : mutations.cancelBranchAsCompany,
  );
  const endBranch = useMutation(
    isProfessional
      ? mutations.endBranchAsProfessional
      : mutations.endBranchAsCompany,
  );

  const groups = useMemo(() => {
    const rows = workspace?.rows ?? [];
    const incomingStatus =
      props.side === "professional"
        ? "pending_professional"
        : "pending_company";
    const outgoingStatus =
      props.side === "professional"
        ? "pending_company"
        : "pending_professional";
    return {
      active: rows.filter((row) => row.status === "active"),
      incoming: rows.filter((row) => row.status === incomingStatus),
      outgoing: rows.filter((row) => row.status === outgoingStatus),
      history: rows.filter((row) =>
        ["declined", "cancelled", "ended"].includes(row.status),
      ),
    };
  }, [props.side, workspace?.rows]);

  async function run(action: () => Promise<unknown>, success: SuccessKey) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      setFeedback({ kind: "success", message: t(success) });
      return true;
    } catch (error) {
      setFeedback({
        kind: "error",
        message: providerT(providerErrorMessageKey(error)),
      });
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function request(
    candidateId: Id<"professionals"> | Id<"companies">,
    rerequest = false,
  ) {
    const args =
      props.side === "professional"
        ? {
            professionalId: props.professionalId,
            companyId: candidateId as Id<"companies">,
          }
        : {
            professionalId: candidateId as Id<"professionals">,
            companyId: props.companyId,
          };
    const submit = rerequest ? rerequestAffiliation : requestAffiliation;
    const saved = await run(() => submit(args), "requestSaved");
    if (saved && !rerequest) closeAddForm();
  }

  function closeAddForm() {
    setAdding(false);
    setSlug("");
    requestAnimationFrame(() => addButton.current?.focus());
  }

  function closeBranchEditor() {
    setEditingId(null);
    requestAnimationFrame(() => {
      (editButton.current?.isConnected
        ? editButton.current
        : addButton.current
      )?.focus();
    });
  }

  function renderConfirmation(
    label: string,
    title: string,
    description: ConfirmKey,
    operation: () => Promise<unknown>,
    success: SuccessKey,
  ) {
    return (
      <ApprovalDialog
        cancelLabel={providerT("settings.cancel")}
        confirmLabel={label}
        description={t(description)}
        destructive
        disabled={busy}
        getErrorMessage={(error) => providerT(providerErrorMessageKey(error))}
        onConfirm={async () => {
          setFeedback(null);
          await operation();
          setFeedback({ kind: "success", message: t(success) });
        }}
        pendingLabel={providerT("saving")}
        title={title}
        triggerAriaLabel={title}
        triggerLabel={label}
      />
    );
  }

  function counterpartName(row: AffiliationRow) {
    return isProfessional ? row.companyName : row.professionalName;
  }

  function renderActions(row: AffiliationRow, kind: keyof typeof groups) {
    const args = { affiliationId: row.id };

    switch (kind) {
      case "incoming":
        return (
          <>
            <button
              className={workspaceTableActionClass}
              disabled={busy}
              onClick={() =>
                void run(() => acceptAffiliation(args), "accepted")
              }
              type="button"
            >
              {t("accept")}
            </button>
            {renderConfirmation(
              t("decline"),
              t("confirmDecline"),
              "confirmDecline",
              () => declineAffiliation(args),
              "declined",
            )}
          </>
        );
      case "outgoing":
        return renderConfirmation(
          t("cancel"),
          t("cancel"),
          "confirmCancel",
          () => cancelAffiliation(args),
          "cancelled",
        );
      case "active":
        return (
          <>
            <button
              aria-expanded={editingId === row.id}
              aria-label={providerT("settings.editItem", {
                name: counterpartName(row),
              })}
              className={workspaceTableActionClass}
              disabled={busy || adding}
              onClick={(event) => {
                setFeedback(null);
                editButton.current = event.currentTarget;
                if (editingId === row.id) {
                  closeBranchEditor();
                } else {
                  setEditingId(row.id);
                  requestAnimationFrame(() => editHeading.current?.focus());
                }
              }}
              type="button"
            >
              <Pencil
                aria-hidden="true"
                className="hidden sm:block"
                size={15}
              />
              {providerT("settings.edit")}
            </button>
            {renderConfirmation(
              providerT("remove"),
              t("removeAffiliationTitle", { name: counterpartName(row) }),
              "confirmEnd",
              async () => {
                await endAffiliation(args);
                if (editingId === row.id) closeBranchEditor();
              },
              "ended",
            )}
          </>
        );
      case "history":
        return (
          <button
            className={workspaceTableActionClass}
            disabled={busy}
            onClick={() =>
              void request(
                isProfessional ? row.companyId : row.professionalId,
                true,
              )
            }
            type="button"
          >
            {t("requestAgain")}
          </button>
        );
    }
  }

  function renderBranches(row: AffiliationRow) {
    const incoming = isProfessional
      ? "pending_professional"
      : "pending_company";
    const outgoing = isProfessional
      ? "pending_company"
      : "pending_professional";
    const linkByBranch = new Map(
      row.branches.map((link) => [link.branchId, link]),
    );
    const available = row.availableBranches.filter((branch) => {
      const status = linkByBranch.get(branch.id)?.status;
      return (
        status === undefined ||
        status === "declined" ||
        status === "cancelled" ||
        status === "ended"
      );
    });

    return (
      <>
        {row.branches.length > 0 && (
          <ul className="grid gap-2">
            {row.branches.map((link) => {
              const args = { branchLinkId: link.id };
              const name = link.branchLabel ?? t("unnamedBranch");

              return (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce6e3] bg-white px-3 py-2"
                  key={link.id}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold wrap-anywhere">
                      <bdi>{name}</bdi>
                    </p>
                    <p className="text-xs text-[#50676b]">
                      {t(`status.${link.status}`)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {link.status === incoming && (
                      <>
                        <button
                          className={workspaceTableActionClass}
                          disabled={busy}
                          onClick={() =>
                            void run(() => acceptBranch(args), "accepted")
                          }
                          type="button"
                        >
                          {t("accept")}
                        </button>
                        {renderConfirmation(
                          t("decline"),
                          t("confirmDecline"),
                          "confirmDecline",
                          () => declineBranch(args),
                          "declined",
                        )}
                      </>
                    )}
                    {link.status === outgoing &&
                      renderConfirmation(
                        t("cancel"),
                        t("cancel"),
                        "confirmCancel",
                        () => cancelBranch(args),
                        "cancelled",
                      )}
                    {link.status === "active" &&
                      renderConfirmation(
                        providerT("remove"),
                        t("removeAffiliationTitle", { name }),
                        "confirmEndBranch",
                        () => endBranch(args),
                        "ended",
                      )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {available.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {available.map((branch) => {
              const args = { affiliationId: row.id, branchId: branch.id };
              const submit = linkByBranch.has(branch.id)
                ? rerequestBranch
                : requestBranch;
              return (
                <button
                  className={secondaryButtonClassName}
                  disabled={busy}
                  key={branch.id}
                  onClick={() =>
                    void run(() => submit(args), "branchRequested")
                  }
                  type="button"
                >
                  {t("addBranch", {
                    name: branch.branchLabel ?? t("unnamedBranch"),
                  })}
                </button>
              );
            })}
          </div>
        )}
        {row.branches.length === 0 && available.length === 0 && (
          <p className="text-sm text-[#50676b]">{t("noBranches")}</p>
        )}
      </>
    );
  }

  const tableRows = groupOrder.flatMap((kind) =>
    groups[kind].map((affiliation) => ({
      affiliation,
      name: counterpartName(affiliation),
      statusLabel: t(`status.${affiliation.status}`),
      actions: renderActions(affiliation, kind),
    })),
  );
  const tableHeaders = {
    counterpart: t(isProfessional ? "organization" : "healthcareProfessional"),
    status: t("statusColumn"),
    actions: providerT("settings.actions"),
  };
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable<AffiliationTableRow>({
    autoResetPageIndex: false,
    data: tableRows,
    columns: tableColumns.map((column) => ({
      ...column,
      header: tableHeaders[column.id],
    })),
    getRowId: ({ affiliation }) => affiliation.id,
    getCoreRowModel: getCoreRowModel(),
  });

  if (workspace === undefined) return <SettingsLoading />;

  const title = t(isProfessional ? "professionalTitle" : "companyTitle");
  const listed = new Set<string>(
    workspace.rows.map((row) =>
      isProfessional ? row.companyId : row.professionalId,
    ),
  );
  const managedCandidates = workspace.managedCandidates.filter(
    ({ id }) => !listed.has(id),
  );
  const candidateListed = externalCandidate && listed.has(externalCandidate.id);
  const requestForm = (
    <form
      aria-busy={busy}
      className="grid gap-3 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && externalCandidate && !candidateListed)
          void request(externalCandidate.id);
      }}
    >
      <p className="text-sm text-[#50676b]">
        {t(isProfessional ? "professionalAddHelp" : "companyAddHelp")}
      </p>
      {managedCandidates.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {managedCandidates.map((candidate) => (
            <button
              className={secondaryButtonClassName}
              disabled={busy}
              key={candidate.id}
              onClick={() => void request(candidate.id)}
              type="button"
            >
              <bdi>{candidate.displayName}</bdi>
            </button>
          ))}
        </div>
      )}
      <label className="grid max-w-md gap-1.5 text-sm font-semibold text-[#29464b]">
        {t("slugLabel")}
        <input
          autoCapitalize="none"
          className={fieldClassName}
          dir="ltr"
          disabled={busy}
          onChange={(event) => {
            setSlug(event.target.value);
            setFeedback(null);
          }}
          placeholder={t("slugPlaceholder")}
          ref={requestInput}
          value={slug}
        />
      </label>
      {normalizedSlug.length > 1 && (!externalCandidate || candidateListed) && (
        <p className="text-sm text-[#50676b]" role="status">
          {t(
            candidateListed
              ? "alreadyListed"
              : externalCandidate === undefined
                ? "loading"
                : "notFound",
          )}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          className={secondaryButtonClassName}
          disabled={busy}
          onClick={() => {
            closeAddForm();
            setFeedback(null);
          }}
          type="button"
        >
          {providerT("settings.cancel")}
        </button>
        {externalCandidate && !candidateListed && (
          <SettingsActionButton action="add" pending={busy} type="submit">
            {t("request", { name: externalCandidate.displayName })}
          </SettingsActionButton>
        )}
      </div>
    </form>
  );
  const status = (
    <>
      {busy && (
        <p
          className="flex items-center gap-2 text-sm text-[#50676b]"
          role="status"
        >
          <LoaderCircle
            className="animate-spin motion-reduce:animate-none"
            size={16}
            aria-hidden="true"
          />
          {providerT("saving")}
        </p>
      )}
      <SettingsFeedback feedback={feedback} />
    </>
  );

  function renderBranchEditor(row: AffiliationRow): ReactNode {
    if (row.id !== editingId || row.status !== "active") return null;
    return (
      <div className="grid min-w-0 gap-3 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3
              className="font-semibold wrap-anywhere"
              ref={editHeading}
              tabIndex={-1}
            >
              {t("editBranches", { name: counterpartName(row) })}
            </h3>
            <p className="mt-1 text-sm text-[#50676b]">
              {t("editBranchesHelp")}
            </p>
          </div>
          <button
            className={secondaryButtonClassName}
            onClick={closeBranchEditor}
            type="button"
          >
            {t("done")}
          </button>
        </div>
        {renderBranches(row)}
      </div>
    );
  }

  return (
    <DashboardSection
      description={t(
        isProfessional ? "professionalDescription" : "companyDescription",
      )}
      title={title}
    >
      <div className="flex justify-end">
        <button
          aria-expanded={adding}
          className={primaryButtonClassName}
          disabled={busy || adding}
          onClick={() => {
            setEditingId(null);
            setAdding(true);
            setFeedback(null);
            requestAnimationFrame(() => requestInput.current?.focus());
          }}
          ref={addButton}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
          {t("addTitle")}
        </button>
      </div>
      {adding && requestForm}
      {status}
      <div className="min-w-0 overflow-hidden rounded-xl border border-[#dce6e3]">
        <WorkspaceDataTable
          columnClasses={{ actions: "text-end" }}
          empty={
            <p className="text-center text-[#50676b]">
              {t("emptyAffiliations")}
            </p>
          }
          label={title}
          renderRowDetails={({ affiliation }) =>
            renderBranchEditor(affiliation)
          }
          table={table}
        />
      </div>
    </DashboardSection>
  );
}
