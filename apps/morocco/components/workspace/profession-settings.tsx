"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { LoaderCircle, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import {
  SettingsActionButton,
  SettingsSelect,
} from "@/components/workspace/settings-controls";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import { workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";

type Profession = ProfessionalWorkspace["professions"][number];
type Specialty = ProfessionalWorkspace["specialties"][number];
type ProfessionDraft = { professionId: Id<"professions">; isPrimary: boolean };
type SpecialtyDraft = {
  professionId: Id<"professions">;
  specialtyId: Id<"specialties">;
};

type EditorProps<Draft> = {
  pending: boolean;
  onCancel: () => void;
  onChange: () => void;
  onSubmit: (draft: Draft) => Promise<boolean>;
};

export function ProfessionSettings({
  locale,
  workspace,
}: {
  locale: AppLocale;
  workspace: ProfessionalWorkspace;
}) {
  const t = useTranslations("provider");
  const relations = api.professionals.relations;
  const addProfession = useMutation(relations.assignProfession);
  const editProfession = useMutation(relations.updateProfessionAssignment);
  const removeProfession = useMutation(relations.removeProfession);
  const addSpecialty = useMutation(relations.assignSpecialty);
  const editSpecialty = useMutation(relations.updateSpecialtyAssignment);
  const removeSpecialty = useMutation(relations.removeSpecialty);
  const setPrimarySpecialty = useMutation(
    api.professionals.primaryActions.setMyProfessionalSpecialtyPrimary,
  );
  const professionalId = workspace.managed._id;
  const assignedProfessions = new Map(
    workspace.professions.map((row) => [row.professionId, row]),
  );

  return (
    <div className="grid min-w-0 gap-4">
      <DashboardSection title={t("settings.professions")}>
        <SettingsDataTable
          addLabel={t("addProfession")}
          columns={[
            {
              id: "profession",
              header: t("settings.profession"),
              cell: ({ row: { original } }) => (
                <div className="grid gap-1">
                  <span className="font-semibold wrap-anywhere">
                    {catalogLabel(original, locale)}
                  </span>
                  {original.isPrimary && (
                    <Badge className="w-fit border-[#bddfd5] bg-[#edf8f4] text-[#126044]">
                      {t("isPrimary")}
                    </Badge>
                  )}
                </div>
              ),
            },
          ]}
          empty={t("settings.emptyProfessions")}
          label={t("settings.professions")}
          onAdd={(draft: ProfessionDraft) =>
            addProfession({ professionalId, ...draft })
          }
          onEdit={(row, draft) =>
            editProfession({
              professionalId,
              assignmentId: row.assignmentId,
              expectedUpdatedAt: row.updatedAt,
              ...draft,
            })
          }
          onRemove={({ professionId }) =>
            removeProfession({ professionalId, professionId })
          }
          renderEditor={({ row, ...props }) => (
            <ProfessionEditor
              assigned={workspace.professions}
              hasSpecialties={
                row !== null &&
                workspace.specialties.some(
                  ({ professionId }) => professionId === row.professionId,
                )
              }
              initial={row}
              locale={locale}
              typeVerified={workspace.managed.verificationStatus === "professional_verified"}
              {...props}
            />
          )}
          rowId={({ assignmentId }) => assignmentId}
          rowName={(row) => catalogLabel(row, locale)}
          rows={workspace.professions}
        />
      </DashboardSection>

      <DashboardSection title={t("settings.specialties")}>
        <SettingsDataTable
          addLabel={t("addSpecialty")}
          columnClasses={{ profession: "hidden sm:table-cell" }}
          columns={[
            {
              id: "specialty",
              header: t("settings.specialty"),
              cell: ({ row: { original } }) => (
                <div className="grid gap-1">
                  <span className="font-semibold wrap-anywhere">
                    {catalogLabel(original, locale)}
                  </span>
                  <span className="text-xs text-[#50676b] sm:hidden">
                    {professionName(original.professionId)}
                  </span>
                  {original.isPrimary && (
                    <Badge className="w-fit border-[#bddfd5] bg-[#edf8f4] text-[#126044]">
                      {t("isPrimary")}
                    </Badge>
                  )}
                </div>
              ),
            },
            {
              id: "profession",
              header: t("settings.profession"),
              cell: ({ row: { original } }) =>
                professionName(original.professionId),
            },
          ]}
          empty={t(
            workspace.professions.length
              ? "settings.emptySpecialties"
              : "settings.addProfessionFirst",
          )}
          label={t("settings.specialties")}
          onAdd={(draft: SpecialtyDraft) =>
            addSpecialty({ professionalId, ...draft })
          }
          onEdit={(row, draft) =>
            editSpecialty({
              professionalId,
              assignmentId: row.assignmentId,
              expectedUpdatedAt: row.updatedAt,
              ...draft,
            })
          }
          onRemove={({ specialtyId }) =>
            removeSpecialty({ professionalId, specialtyId })
          }
          renderExtraRowActions={(specialty, { disabled, pendingKey, runAction }) => {
            if (specialty.isPrimary) return null;
            const actionKey = `primary-specialty:${specialty.assignmentId}`;
            const isPending = pendingKey === actionKey;
            return (
              <button
                className={`${workspaceTableActionClass} px-2 disabled:opacity-50`}
                disabled={disabled}
                onClick={() =>
                  void runAction(
                    () =>
                      setPrimarySpecialty({
                        professionalId,
                        assignmentId: specialty.assignmentId,
                      }),
                    actionKey,
                    t("settings.primaryUpdated"),
                  )
                }
                type="button"
              >
                {isPending ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="shrink-0 animate-spin motion-reduce:animate-none"
                    size={15}
                  />
                ) : (
                  <Star aria-hidden="true" className="hidden sm:block" size={15} />
                )}
                {isPending ? t("settings.settingPrimary") : t("settings.setPrimary")}
              </button>
            );
          }}
          renderEditor={({ row, ...props }) => (
            <SpecialtyEditor
              assigned={workspace.specialties}
              initial={row}
              locale={locale}
              professions={workspace.professions}
              {...props}
            />
          )}
          rowId={({ assignmentId }) => assignmentId}
          rowName={(row) => catalogLabel(row, locale)}
          rows={workspace.specialties}
        />
      </DashboardSection>
    </div>
  );

  function professionName(professionId: Id<"professions">) {
    const profession = assignedProfessions.get(professionId);
    return profession ? catalogLabel(profession, locale) : "—";
  }
}

function ProfessionEditor({
  assigned,
  hasSpecialties,
  initial,
  locale,
  typeVerified,
  onSubmit,
  ...props
}: EditorProps<ProfessionDraft> & {
  assigned: Profession[];
  hasSpecialties: boolean;
  initial: Profession | null;
  locale: AppLocale;
  typeVerified: boolean;
}) {
  const t = useTranslations("provider");
  const professions = useQuery(
    api.taxonomies.queries.listActiveProfessions,
    {},
  );
  const [professionId, setProfessionId] = useState<Id<"professions"> | "">(
    initial?.professionId ?? "",
  );
  const [isPrimary, setIsPrimary] = useState(
    initial?.isPrimary ?? assigned.length === 0,
  );
  const options = professions?.filter(
    ({ _id }) =>
      _id === initial?.professionId ||
      !assigned.some(({ professionId }) => professionId === _id),
  );
  const canSave = Boolean(
    professionId &&
    options?.some(({ _id }) => _id === professionId) &&
    (!initial ||
      professionId !== initial.professionId ||
      isPrimary !== initial.isPrimary),
  );
  // A different primary Profession lowers `professional_verified` (B4).
  const primaryChanges = initial
    ? isPrimary !== initial.isPrimary || (isPrimary && professionId !== initial.professionId)
    : isPrimary;

  return (
    <AssignmentForm
      {...props}
      addLabel={t("addProfession")}
      editing={initial !== null}
      canSave={canSave}
      onSubmit={() => {
        if (professionId) void onSubmit({ professionId, isPrimary });
      }}
    >
      <SettingsSelect
        disabled={props.pending || hasSpecialties}
        empty={options?.length === 0 && !initial}
        label={t("settings.profession")}
        loading={professions === undefined}
        onChange={(event) =>
          setProfessionId(event.target.value as Id<"professions"> | "")
        }
        value={professionId}
      >
        {initial &&
          !options?.some(({ _id }) => _id === initial.professionId) && (
            <option value={initial.professionId}>
              {catalogLabel(initial, locale)}
            </option>
          )}
        {options?.map((row) => (
          <option key={row._id} value={row._id}>
            {catalogLabel(row, locale)}
          </option>
        ))}
      </SettingsSelect>
      {hasSpecialties && (
        <p className="text-sm text-[#50676b]">{t("errors.specialtyDepends")}</p>
      )}
      <label className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]">
        <input
          checked={isPrimary}
          disabled={props.pending}
          onChange={(event) => setIsPrimary(event.target.checked)}
          type="checkbox"
        />
        {t("isPrimary")}
      </label>
      {typeVerified && primaryChanges && (
        <p className="rounded-lg border border-[#e7c98f] bg-[#fff8ea] p-2.5 text-sm text-[#5b3d0f]" role="alert">
          {t("listingControl.primaryProfessionWarning")}
        </p>
      )}
    </AssignmentForm>
  );
}

const SPECIALTIES_PER_PAGE = 64;

function SpecialtyEditor({
  assigned,
  initial,
  locale,
  professions,
  onSubmit,
  ...props
}: EditorProps<SpecialtyDraft> & {
  assigned: Specialty[];
  initial: Specialty | null;
  locale: AppLocale;
  professions: Profession[];
}) {
  const t = useTranslations("provider");
  const [professionId, setProfessionId] = useState<Id<"professions"> | "">(
    initial?.professionId ??
      (professions.length === 1 ? (professions[0]?.professionId ?? "") : ""),
  );
  const [specialtyId, setSpecialtyId] = useState<Id<"specialties"> | "">(
    initial?.specialtyId ?? "",
  );
  const assignedProfession = professions.some(
    (row) => row.professionId === professionId,
  );
  const specialties = usePaginatedQuery(
    api.taxonomies.queries.listSpecialtiesForProfession,
    professionId && assignedProfession ? { professionId } : "skip",
    { initialNumItems: SPECIALTIES_PER_PAGE },
  );
  const options = specialties.results.filter(
    ({ _id }) =>
      _id === initial?.specialtyId ||
      !assigned.some(({ specialtyId }) => specialtyId === _id),
  );
  const showCurrent =
    initial &&
    initial.professionId === professionId &&
    !options.some(({ _id }) => _id === initial.specialtyId);
  const canSave = Boolean(
    assignedProfession &&
    specialtyId &&
    options.some(({ _id }) => _id === specialtyId) &&
    (professionId !== initial?.professionId ||
      specialtyId !== initial.specialtyId),
  );

  return (
    <AssignmentForm
      {...props}
      addLabel={t("addSpecialty")}
      editing={initial !== null}
      canSave={canSave}
      onSubmit={() => {
        if (professionId && specialtyId)
          void onSubmit({ professionId, specialtyId });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SettingsSelect
          disabled={props.pending || professions.length === 0}
          label={t("settings.profession")}
          onChange={(event) => {
            setProfessionId(event.target.value as Id<"professions"> | "");
            setSpecialtyId("");
          }}
          placeholder={
            professions.length === 0
              ? t("settings.addProfessionFirst")
              : undefined
          }
          value={assignedProfession ? professionId : ""}
        >
          {professions.map((row) => (
            <option key={row.professionId} value={row.professionId}>
              {catalogLabel(row, locale)}
            </option>
          ))}
        </SettingsSelect>
        <SettingsSelect
          disabled={props.pending || !assignedProfession}
          empty={
            options.length === 0 &&
            specialties.status === "Exhausted" &&
            !showCurrent
          }
          label={t("settings.specialty")}
          loading={
            assignedProfession && specialties.status === "LoadingFirstPage"
          }
          onChange={(event) =>
            setSpecialtyId(event.target.value as Id<"specialties"> | "")
          }
          placeholder={t(
            assignedProfession
              ? "selectSpecialty"
              : "settings.chooseProfessionFirst",
          )}
          value={assignedProfession ? specialtyId : ""}
        >
          {showCurrent && (
            <option value={initial.specialtyId}>
              {catalogLabel(initial, locale)}
            </option>
          )}
          {options.map((row) => (
            <option key={row._id} value={row._id}>
              {catalogLabel(row, locale)}
            </option>
          ))}
        </SettingsSelect>
      </div>
      {(specialties.status === "CanLoadMore" ||
        specialties.status === "LoadingMore") && (
        <button
          className={`${secondaryButtonClassName} w-fit`}
          disabled={props.pending || specialties.isLoading}
          onClick={() => specialties.loadMore(SPECIALTIES_PER_PAGE)}
          type="button"
        >
          {t(
            specialties.isLoading
              ? "settings.loadingOptions"
              : "settings.moreSpecialties",
          )}
        </button>
      )}
    </AssignmentForm>
  );
}

function AssignmentForm({
  addLabel,
  canSave,
  children,
  editing,
  onCancel,
  onChange,
  onSubmit,
  pending,
}: Omit<EditorProps<never>, "onSubmit"> & {
  addLabel: string;
  canSave: boolean;
  children: ReactNode;
  editing: boolean;
  onSubmit: () => void;
}) {
  const t = useTranslations("provider");

  return (
    <form
      aria-busy={pending}
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      onChange={onChange}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave && !pending) onSubmit();
      }}
    >
      {children}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          className={secondaryButtonClassName}
          disabled={pending}
          onClick={onCancel}
          type="button"
        >
          {t("settings.cancel")}
        </button>
        <SettingsActionButton
          action={editing ? "save" : "add"}
          disabled={!canSave}
          pending={pending}
          type="submit"
        >
          {editing ? t("save") : addLabel}
        </SettingsActionButton>
      </div>
    </form>
  );
}
