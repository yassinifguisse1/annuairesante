"use client";

import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Building2, LoaderCircle, Pencil, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { AffiliationsSkeleton } from "@/components/loading/account-skeletons";
import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Badge } from "@/components/ui/badge";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  SettingsActionButton,
  SettingsFeedback,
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

type Owner =
  | { side: "professional"; professionalId: Id<"professionals"> }
  | { side: "company"; companyId: Id<"companies"> };
type Side = Owner["side"];
type Workspace =
  | FunctionReturnType<
      typeof api.affiliations.queries.getProfessionalAffiliationWorkspace
    >
  | FunctionReturnType<
      typeof api.affiliations.queries.getCompanyAffiliationWorkspace
    >;
type Affiliation = Workspace["rows"][number];
type CandidateId = Workspace["managedCandidates"][number]["id"];
type Status = Affiliation["status"];
type Group = "incoming" | "active" | "outgoing" | "history";
type Success =
  | "requestSaved"
  | "accepted"
  | "declined"
  | "cancelled"
  | "ended"
  | "branchRequested";
type Operation = () => Promise<unknown>;

const groupOrder = ["incoming", "active", "outgoing", "history"] as const;
const pendingFor = {
  professional: "pending_professional",
  company: "pending_company",
} as const;

function affiliationGroup(status: Status, side: Side): Group {
  if (status === "active") return "active";
  if (status === pendingFor[side]) return "incoming";
  if (status === "pending_company" || status === "pending_professional")
    return "outgoing";
  return "history";
}

function counterpartId(affiliation: Affiliation, side: Side) {
  return side === "professional"
    ? affiliation.companyId
    : affiliation.professionalId;
}

function counterpartName(affiliation: Affiliation, side: Side) {
  return side === "professional"
    ? affiliation.companyName
    : affiliation.professionalName;
}

const mutations = api.affiliations.mutations;
const operations = {
  professional: {
    request: mutations.requestAffiliationFromProfessional,
    rerequest: mutations.rerequestAffiliationFromProfessional,
    accept: mutations.acceptAffiliationAsProfessional,
    decline: mutations.declineAffiliationAsProfessional,
    cancel: mutations.cancelAffiliationAsProfessional,
    end: mutations.endAffiliationAsProfessional,
    requestBranch: mutations.requestBranchFromProfessional,
    rerequestBranch: mutations.rerequestBranchFromProfessional,
    acceptBranch: mutations.acceptBranchAsProfessional,
    declineBranch: mutations.declineBranchAsProfessional,
    cancelBranch: mutations.cancelBranchAsProfessional,
    endBranch: mutations.endBranchAsProfessional,
  },
  company: {
    request: mutations.requestAffiliationFromCompany,
    rerequest: mutations.rerequestAffiliationFromCompany,
    accept: mutations.acceptAffiliationAsCompany,
    decline: mutations.declineAffiliationAsCompany,
    cancel: mutations.cancelAffiliationAsCompany,
    end: mutations.endAffiliationAsCompany,
    requestBranch: mutations.requestBranchFromCompany,
    rerequestBranch: mutations.rerequestBranchFromCompany,
    acceptBranch: mutations.acceptBranchAsCompany,
    declineBranch: mutations.declineBranchAsCompany,
    cancelBranch: mutations.cancelBranchAsCompany,
    endBranch: mutations.endBranchAsCompany,
  },
} as const;

function useAffiliationMutations(side: Side) {
  const refs = operations[side];
  return {
    request: useMutation(refs.request),
    rerequest: useMutation(refs.rerequest),
    accept: useMutation(refs.accept),
    decline: useMutation(refs.decline),
    cancel: useMutation(refs.cancel),
    end: useMutation(refs.end),
    requestBranch: useMutation(refs.requestBranch),
    rerequestBranch: useMutation(refs.rerequestBranch),
    acceptBranch: useMutation(refs.acceptBranch),
    declineBranch: useMutation(refs.declineBranch),
    cancelBranch: useMutation(refs.cancelBranch),
    endBranch: useMutation(refs.endBranch),
  };
}

function useAffiliationFeedback() {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  async function complete(action: Operation, success: Success) {
    setFeedback(null);
    await action();
    setFeedback({ kind: "success", message: t(success) });
  }

  async function run(action: Operation, success: Success) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    try {
      await complete(action, success);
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

  return { busy, feedback, clear: () => setFeedback(null), complete, run };
}

type RequestFeedback = ReturnType<typeof useAffiliationFeedback>;
type AffiliationMutations = ReturnType<typeof useAffiliationMutations>;

export function AffiliationsPanel(owner: Readonly<Owner>) {
  const professional = useQuery(
    api.affiliations.queries.getProfessionalAffiliationWorkspace,
    owner.side === "professional"
      ? { professionalId: owner.professionalId }
      : "skip",
  );
  const company = useQuery(
    api.affiliations.queries.getCompanyAffiliationWorkspace,
    owner.side === "company" ? { companyId: owner.companyId } : "skip",
  );
  const workspace = owner.side === "professional" ? professional : company;
  if (workspace === undefined) return <AffiliationsSkeleton />;
  const key =
    owner.side === "professional" ? owner.professionalId : owner.companyId;
  return <AffiliationTable key={key} owner={owner} workspace={workspace} />;
}

type TableRow = {
  affiliation: Affiliation;
  group: Group;
  name: string;
  statusLabel: string;
};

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
          original.group === "active"
            ? "border-[#bddfd5] bg-[#edf8f4] text-[#126044]"
            : "border-[#dce6e3] bg-[#f4f8f7] text-[#345459]"
        }
      >
        {original.statusLabel}
      </Badge>
    ),
  },
  { id: "actions" },
] as const satisfies readonly ColumnDef<TableRow>[];

function AffiliationTable({
  owner,
  workspace,
}: Readonly<{ owner: Owner; workspace: Workspace }>) {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const actions = useAffiliationMutations(owner.side);
  const state = useAffiliationFeedback();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<Affiliation["id"] | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const professional = owner.side === "professional";
  const title = t(professional ? "professionalTitle" : "companyTitle");
  const rows = useMemo(
    () =>
      workspace.rows
        .map((affiliation) => ({
          affiliation,
          group: affiliationGroup(affiliation.status, owner.side),
          name: counterpartName(affiliation, owner.side),
          statusLabel: t(`status.${affiliation.status}`),
        }))
        .sort(
          (a, b) => groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group),
        ),
    [owner.side, t, workspace.rows],
  );
  const headers = {
    counterpart: t(professional ? "organization" : "healthcareProfessional"),
    status: t("statusColumn"),
    actions: providerT("settings.actions"),
  };
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    autoResetPageIndex: false,
    data: rows,
    columns: tableColumns.map((column) => ({
      ...column,
      header: headers[column.id],
    })),
    getRowId: ({ affiliation }) => affiliation.id,
    getCoreRowModel: getCoreRowModel(),
  });

  function closeAdd() {
    setAdding(false);
    requestAnimationFrame(() => addButton.current?.focus());
  }

  function closeEditor() {
    setEditingId(null);
    requestAnimationFrame(() => {
      (editButton.current?.isConnected
        ? editButton.current
        : addButton.current
      )?.focus();
    });
  }

  async function request(id: CandidateId, rerequest = false) {
    const submit = rerequest ? actions.rerequest : actions.request;
    const args =
      owner.side === "professional"
        ? {
            professionalId: owner.professionalId,
            companyId: id as Id<"companies">,
          }
        : {
            professionalId: id as Id<"professionals">,
            companyId: owner.companyId,
          };
    const saved = await state.run(() => submit(args), "requestSaved");
    if (saved && !rerequest) closeAdd();
  }

  return (
    <DashboardSection
      description={t(
        professional ? "professionalDescription" : "companyDescription",
      )}
      title={title}
    >
      <div className="flex justify-end">
        <button
          aria-expanded={adding}
          className={primaryButtonClassName}
          disabled={state.busy || adding}
          onClick={() => {
            setEditingId(null);
            setAdding(true);
            state.clear();
          }}
          ref={addButton}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
          {t("addTitle")}
        </button>
      </div>
      {adding && (
        <AffiliationRequestForm
          busy={state.busy}
          onCancel={() => {
            closeAdd();
            state.clear();
          }}
          onChange={state.clear}
          onRequest={request}
          owner={owner}
          workspace={workspace}
        />
      )}
      {state.busy && (
        <output className="flex items-center gap-2 text-sm text-[#50676b]">
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
            size={16}
          />
          {providerT("saving")}
        </output>
      )}
      <SettingsFeedback feedback={state.feedback} />
      <div className="min-w-0 overflow-hidden rounded-xl border border-[#dce6e3]">
        <WorkspaceDataTable
          columnClasses={{ actions: "text-end" }}
          empty={
            <p className="text-center text-[#50676b]">
              {t("emptyAffiliations")}
            </p>
          }
          label={title}
          renderRowActions={(row) => (
            <AffiliationRowActions
              actions={actions}
              editing={editingId === row.affiliation.id}
              editDisabled={adding}
              onCloseEditor={closeEditor}
              onEdit={(button) => {
                editButton.current = button;
                state.clear();
                setEditingId(row.affiliation.id);
              }}
              onRerequest={() =>
                request(counterpartId(row.affiliation, owner.side), true)
              }
              row={row}
              state={state}
            />
          )}
          renderRowDetails={({ affiliation, group, name }) =>
            group === "active" && editingId === affiliation.id ? (
              <AffiliationBranchEditor
                actions={actions}
                affiliation={affiliation}
                name={name}
                onClose={closeEditor}
                side={owner.side}
                state={state}
              />
            ) : null
          }
          table={table}
        />
      </div>
    </DashboardSection>
  );
}

const COMPANY_SEARCH_DELAY_MS = 250;

function useDebouncedSearch(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function AffiliationRequestForm({
  busy,
  owner,
  workspace,
  onCancel,
  onChange,
  onRequest,
}: Readonly<{
  busy: boolean;
  owner: Owner;
  workspace: Workspace;
  onCancel: () => void;
  onChange: () => void;
  onRequest: (id: CandidateId) => Promise<void>;
}>) {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const [queryText, setQueryText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);

  const isProfessionalSide = owner.side === "professional";
  const trimmedQuery = queryText.trim();
  const normalizedSlug = trimmedQuery.toLowerCase();
  const debouncedQuery = useDebouncedSearch(
    trimmedQuery,
    COMPANY_SEARCH_DELAY_MS,
  );
  const canLookup = normalizedSlug.length > 1;
  const canSearchCompanies = isProfessionalSide && debouncedQuery.length >= 2;

  const companyResults = useQuery(
    api.affiliations.search.searchPublishedCompaniesForAffiliation,
    canSearchCompanies
      ? { professionalId: owner.professionalId, search: debouncedQuery }
      : "skip",
  );
  const professional = useQuery(
    api.affiliations.queries.findPublishedProfessionalCandidateBySlug,
    owner.side === "company" && canLookup
      ? { companyId: owner.companyId, slug: normalizedSlug }
      : "skip",
  );

  const listed = useMemo(
    () => new Set(workspace.rows.map((row) => counterpartId(row, owner.side))),
    [owner.side, workspace.rows],
  );
  const managed = workspace.managedCandidates.filter(
    ({ id }) => !listed.has(id),
  );

  // Company-side exact slug lookup (unchanged behavior).
  const professionalDuplicate =
    !isProfessionalSide && professional && listed.has(professional.id);
  const availableProfessional =
    !isProfessionalSide && !professionalDuplicate ? professional : null;

  // Professional-side search results.
  const searchPending =
    isProfessionalSide &&
    trimmedQuery.length >= 2 &&
    (debouncedQuery !== trimmedQuery || companyResults === undefined);
  const actionableCompanyMatch = useMemo(() => {
    if (!isProfessionalSide || !companyResults) return null;
    const eligible = companyResults.filter(
      (item) => item.canRespond && !listed.has(item.id),
    );
    const exactSlug = eligible.find((item) => item.slug === normalizedSlug);
    if (exactSlug) return exactSlug;
    return eligible.length === 1 ? eligible[0] ?? null : null;
  }, [companyResults, isProfessionalSide, listed, normalizedSlug]);

  return (
    <form
      aria-busy={busy}
      className="grid gap-3 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        if (isProfessionalSide && actionableCompanyMatch) {
          void onRequest(actionableCompanyMatch.id);
        } else if (!isProfessionalSide && availableProfessional) {
          void onRequest(availableProfessional.id);
        }
      }}
    >
      <p className="text-sm text-[#50676b]">
        {t(
          isProfessionalSide ? "professionalAddHelp" : "companyAddHelp",
        )}
      </p>
      {managed.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {managed.map((item) => (
            <button
              className={secondaryButtonClassName}
              disabled={busy}
              key={item.id}
              onClick={() => void onRequest(item.id)}
              type="button"
            >
              <bdi>{item.displayName}</bdi>
            </button>
          ))}
        </div>
      )}
      <label className="grid max-w-md gap-1.5 text-sm font-semibold text-[#29464b]">
        {t(isProfessionalSide ? "searchCompanyLabel" : "slugLabel")}
        <div className="relative">
          {isProfessionalSide ? (
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#6b8185]"
              size={16}
            />
          ) : null}
          <input
            autoCapitalize="none"
            className={
              isProfessionalSide ? `${fieldClassName} ps-10` : fieldClassName
            }
            dir={isProfessionalSide ? "auto" : "ltr"}
            disabled={busy}
            onChange={(event) => {
              setQueryText(event.target.value);
              onChange();
            }}
            placeholder={t(
              isProfessionalSide
                ? "searchCompanyPlaceholder"
                : "slugPlaceholder",
            )}
            ref={input}
            value={queryText}
          />
        </div>
      </label>

      {isProfessionalSide ? (
        <>
          {searchPending ? (
            <output className="flex items-center gap-2 text-sm text-[#50676b]">
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                size={15}
              />
              {t("searching")}
            </output>
          ) : canSearchCompanies && companyResults !== undefined ? (
            companyResults.length === 0 ? (
              <output className="text-sm text-[#50676b]">
                {t("noCompaniesFound")}
              </output>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {companyResults.map((item) => {
                  const alreadyListed = listed.has(item.id);
                  return (
                    <li
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce6e3] bg-white px-3.5 py-2.5"
                      key={item.id}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[#eaf4f1] text-[#09645f]">
                          <Building2 aria-hidden="true" size={16} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold wrap-anywhere text-[#142d32]">
                            <bdi>{item.displayName}</bdi>
                          </p>
                          <p
                            className="text-xs text-[#6b8185] wrap-anywhere"
                            dir="ltr"
                          >
                            {item.slug}
                          </p>
                          {!alreadyListed && !item.canRespond ? (
                            <p className="mt-1 text-xs leading-5 text-[#784910]">
                              {t("cannotRespondYet")}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      {alreadyListed ? (
                        <Badge className="border-[#dce6e3] bg-[#f4f8f7] text-[#345459]">
                          {t("alreadyInList")}
                        </Badge>
                      ) : item.canRespond ? (
                        <button
                          aria-label={t("request", { name: item.displayName })}
                          className={`${secondaryButtonClassName} min-h-9 shrink-0 px-3.5 text-xs`}
                          disabled={busy}
                          onClick={() => void onRequest(item.id)}
                          type="button"
                        >
                          {t("sendRequest")}
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}
        </>
      ) : (
        canLookup &&
        !availableProfessional && (
          <output className="text-sm text-[#50676b]">
            {t(lookupMessage(professionalDuplicate, professional))}
          </output>
        )
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          className={secondaryButtonClassName}
          disabled={busy}
          onClick={onCancel}
          type="button"
        >
          {providerT("settings.cancel")}
        </button>
        {!isProfessionalSide && availableProfessional && (
          <SettingsActionButton action="add" pending={busy} type="submit">
            {t("request", { name: availableProfessional.displayName })}
          </SettingsActionButton>
        )}
      </div>
    </form>
  );
}

function lookupMessage(
  duplicate: boolean | undefined | null,
  candidate: unknown,
) {
  if (duplicate) return "alreadyListed";
  return candidate === undefined ? "loading" : "notFound";
}

function AffiliationRowActions({
  actions,
  editDisabled,
  editing,
  onCloseEditor,
  onEdit,
  onRerequest,
  row,
  state,
}: Readonly<{
  actions: AffiliationMutations;
  editDisabled: boolean;
  editing: boolean;
  onCloseEditor: () => void;
  onEdit: (button: HTMLButtonElement) => void;
  onRerequest: () => Promise<void>;
  row: TableRow;
  state: RequestFeedback;
}>) {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const args = { affiliationId: row.affiliation.id };
  return (
    <div className="flex flex-wrap justify-end gap-1">
      {row.group === "active" && (
        <button
          aria-expanded={editing}
          aria-label={providerT("settings.editItem", { name: row.name })}
          className={workspaceTableActionClass}
          disabled={state.busy || editDisabled}
          onClick={(event) =>
            editing ? onCloseEditor() : onEdit(event.currentTarget)
          }
          type="button"
        >
          <Pencil aria-hidden="true" className="hidden sm:block" size={15} />
          {providerT("settings.edit")}
        </button>
      )}
      {row.group === "history" ? (
        <button
          className={workspaceTableActionClass}
          disabled={state.busy}
          onClick={() => void onRerequest()}
          type="button"
        >
          {t("requestAgain")}
        </button>
      ) : (
        <RequestActions
          group={row.group}
          name={row.name}
          onAccept={() => actions.accept(args)}
          onCancel={() => actions.cancel(args)}
          onDecline={() => actions.decline(args)}
          onEnd={async () => {
            await actions.end(args);
            if (editing) onCloseEditor();
          }}
          state={state}
        />
      )}
    </div>
  );
}

function AffiliationBranchEditor({
  actions,
  affiliation,
  name,
  onClose,
  side,
  state,
}: Readonly<{
  actions: AffiliationMutations;
  affiliation: Affiliation;
  name: string;
  onClose: () => void;
  side: Side;
  state: RequestFeedback;
}>) {
  const t = useTranslations("provider.affiliations");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const branchLinks = new Map(
    affiliation.branches.map((link) => [link.branchId, link.status]),
  );
  const available = affiliation.availableBranches.filter(({ id }) => {
    const status = branchLinks.get(id);
    return status === undefined || affiliationGroup(status, side) === "history";
  });

  return (
    <div className="grid min-w-0 gap-3 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            className="font-semibold wrap-anywhere"
            ref={heading}
            tabIndex={-1}
          >
            {t("editBranches", { name })}
          </h3>
          <p className="mt-1 text-sm text-[#50676b]">{t("editBranchesHelp")}</p>
        </div>
        <button
          className={secondaryButtonClassName}
          onClick={onClose}
          type="button"
        >
          {t("done")}
        </button>
      </div>
      {affiliation.branches.length > 0 && (
        <ul className="grid gap-2">
          {affiliation.branches.map((link) => {
            const args = { branchLinkId: link.id };
            const label = link.branchLabel ?? t("unnamedBranch");
            const group = affiliationGroup(link.status, side);
            return (
              <li
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce6e3] bg-white px-3 py-2"
                key={link.id}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold wrap-anywhere">
                    <bdi>{label}</bdi>
                  </p>
                  <p className="text-xs text-[#50676b]">
                    {t(`status.${link.status}`)}
                  </p>
                </div>
                {group !== "history" && (
                  <div className="flex flex-wrap gap-1">
                    <RequestActions
                      branch
                      group={group}
                      name={label}
                      onAccept={() => actions.acceptBranch(args)}
                      onCancel={() => actions.cancelBranch(args)}
                      onDecline={() => actions.declineBranch(args)}
                      onEnd={() => actions.endBranch(args)}
                      state={state}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {available.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {available.map((branch) => {
            const args = { affiliationId: affiliation.id, branchId: branch.id };
            const submit = branchLinks.has(branch.id)
              ? actions.rerequestBranch
              : actions.requestBranch;
            return (
              <button
                className={secondaryButtonClassName}
                disabled={state.busy}
                key={branch.id}
                onClick={() =>
                  void state.run(() => submit(args), "branchRequested")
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
      {affiliation.branches.length === 0 && available.length === 0 && (
        <p className="text-sm text-[#50676b]">{t("noBranches")}</p>
      )}
    </div>
  );
}

function RequestActions({
  branch,
  group,
  name,
  onAccept,
  onCancel,
  onDecline,
  onEnd,
  state,
}: Readonly<{
  branch?: boolean;
  group: Exclude<Group, "history">;
  name: string;
  onAccept: Operation;
  onCancel: Operation;
  onDecline: Operation;
  onEnd: Operation;
  state: RequestFeedback;
}>) {
  const t = useTranslations("provider.affiliations");
  const providerT = useTranslations("provider");
  const confirmation = {
    incoming: {
      label: t("decline"),
      title: t("confirmDecline"),
      description: t("confirmDecline"),
      operation: onDecline,
      success: "declined",
    },
    outgoing: {
      label: t("cancel"),
      title: t("cancel"),
      description: t("confirmCancel"),
      operation: onCancel,
      success: "cancelled",
    },
    active: {
      label: providerT("remove"),
      title: t("removeAffiliationTitle", { name }),
      description: t(branch ? "confirmEndBranch" : "confirmEnd"),
      operation: onEnd,
      success: "ended",
    },
  } as const;
  const { label, title, description, operation, success } = confirmation[group];

  return (
    <>
      {group === "incoming" && (
        <button
          className={workspaceTableActionClass}
          disabled={state.busy}
          onClick={() => void state.run(onAccept, "accepted")}
          type="button"
        >
          {t("accept")}
        </button>
      )}
      <ApprovalDialog
        cancelLabel={providerT("settings.cancel")}
        confirmLabel={label}
        description={description}
        destructive
        disabled={state.busy}
        getErrorMessage={(error) => providerT(providerErrorMessageKey(error))}
        onConfirm={() => state.complete(operation, success)}
        pendingLabel={providerT("saving")}
        title={title}
        triggerAriaLabel={title}
        triggerLabel={label}
      />
    </>
  );
}
