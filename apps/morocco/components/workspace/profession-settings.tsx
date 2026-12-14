"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { Check, LoaderCircle, Plus, Search, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import {
  SettingsActionButton,
  SettingsFeedback,
  SettingsSelect,
} from "@/components/workspace/settings-controls";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import { workspaceTableActionClass } from "@/components/workspace/workspace-data-table";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";
import {
  getConvexErrorCode,
  providerErrorMessageKey,
} from "@/lib/provider-errors";

const MIN_CUSTOM_LABEL_LENGTH = 2;
const MAXIMUM_PROFESSIONAL_PROFESSIONS = 16;
const MAXIMUM_PROFESSIONAL_SPECIALTIES = 32;
const MAXIMUM_CUSTOM_PROFESSIONS = 6;
const MAX_CUSTOM_PROFESSION_LENGTH = 80;
const MAXIMUM_CUSTOM_SPECIALTIES = 12;
const MAX_CUSTOM_SPECIALTY_LENGTH = 100;

type Profession = ProfessionalWorkspace["professions"][number];
type Specialty = ProfessionalWorkspace["specialties"][number];
type ProfessionDraft =
  | {
      mode: "add";
      professionIds: Id<"professions">[];
      primaryProfessionId?: Id<"professions"> | undefined;
    }
  | { mode: "edit"; professionId: Id<"professions">; isPrimary: boolean };
type SpecialtyDraft =
  | {
      mode: "add";
      professionId: Id<"professions">;
      specialtyIds: Id<"specialties">[];
    }
  | {
      mode: "edit";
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
  const addProfessions = useMutation(relations.assignProfessions);
  const editProfession = useMutation(relations.updateProfessionAssignment);
  const removeProfession = useMutation(relations.removeProfession);
  const addSpecialties = useMutation(relations.assignSpecialties);
  const editSpecialty = useMutation(relations.updateSpecialtyAssignment);
  const removeSpecialty = useMutation(relations.removeSpecialty);
  const setPrimarySpecialty = useMutation(
    api.professionals.primaryActions.setMyProfessionalSpecialtyPrimary,
  );
  const addCustomProfession = useMutation(
    api.professionals.customAttributes.addCustomProfession,
  );
  const removeCustomProfession = useMutation(
    api.professionals.customAttributes.removeCustomProfession,
  );
  const addCustomSpecialty = useMutation(
    api.professionals.customAttributes.addCustomSpecialty,
  );
  const removeCustomSpecialty = useMutation(
    api.professionals.customAttributes.removeCustomSpecialty,
  );
  const catalogProfessions = useQuery(
    api.taxonomies.queries.listActiveProfessions,
    {},
  );
  const professionalId = workspace.managed._id;
  const customProfessions = workspace.managed.customProfessions ?? [];
  const customSpecialties = workspace.managed.customSpecialties ?? [];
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
          onAdd={(draft: ProfessionDraft) => {
            if (draft.mode !== "add") return Promise.resolve();
            return addProfessions({
              professionalId,
              professionIds: draft.professionIds,
              ...(draft.primaryProfessionId
                ? { primaryProfessionId: draft.primaryProfessionId }
                : {}),
            });
          }}
          onEdit={(row, draft) => {
            if (draft.mode !== "edit") return Promise.resolve();
            return editProfession({
              professionalId,
              assignmentId: row.assignmentId,
              expectedUpdatedAt: row.updatedAt,
              professionId: draft.professionId,
              isPrimary: draft.isPrimary,
            });
          }}
          onRemove={({ professionId }) =>
            removeProfession({ professionalId, professionId })
          }
          renderEditor={({ row, ...props }) => (
            <ProfessionEditor
              assigned={workspace.professions}
              customProfessions={customProfessions}
              hasSpecialties={
                row !== null &&
                workspace.specialties.some(
                  ({ professionId }) => professionId === row.professionId,
                )
              }
              initial={row}
              locale={locale}
              onAddCustom={
                row === null
                  ? async (label) => {
                      await addCustomProfession({ professionalId, label });
                      props.onCancel();
                    }
                  : undefined
              }
              typeVerified={workspace.managed.verificationStatus === "professional_verified"}
              {...props}
            />
          )}
          rowId={({ assignmentId }) => assignmentId}
          rowName={(row) => catalogLabel(row, locale)}
          rows={workspace.professions}
        />
        <CustomTaxonomySection
          assignedCatalog={workspace.professions}
          catalogEntries={catalogProfessions}
          customItems={customProfessions}
          kind="profession"
          maxItems={MAXIMUM_CUSTOM_PROFESSIONS}
          maxLength={MAX_CUSTOM_PROFESSION_LENGTH}
          onAddCatalog={(professionId) =>
            addProfession({
              professionalId,
              professionId: professionId as Id<"professions">,
              isPrimary: workspace.professions.length === 0,
            })
          }
          onAddCustom={(label) =>
            addCustomProfession({ professionalId, label })
          }
          onRemoveCustom={(label) =>
            removeCustomProfession({ professionalId, label })
          }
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
          onAdd={(draft: SpecialtyDraft) => {
            if (draft.mode !== "add") return Promise.resolve();
            return addSpecialties({
              professionalId,
              professionId: draft.professionId,
              specialtyIds: draft.specialtyIds,
            });
          }}
          onEdit={(row, draft) => {
            if (draft.mode !== "edit") return Promise.resolve();
            return editSpecialty({
              professionalId,
              assignmentId: row.assignmentId,
              expectedUpdatedAt: row.updatedAt,
              professionId: draft.professionId,
              specialtyId: draft.specialtyId,
            });
          }}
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
              customSpecialties={customSpecialties}
              initial={row}
              locale={locale}
              onAddCustom={
                row === null
                  ? async (label) => {
                      await addCustomSpecialty({ professionalId, label });
                      props.onCancel();
                    }
                  : undefined
              }
              professions={workspace.professions}
              {...props}
            />
          )}
          rowId={({ assignmentId }) => assignmentId}
          rowName={(row) => catalogLabel(row, locale)}
          rows={workspace.specialties}
        />
        <CustomTaxonomySection
          assignedCatalog={workspace.specialties}
          customItems={customSpecialties}
          kind="specialty"
          maxItems={MAXIMUM_CUSTOM_SPECIALTIES}
          maxLength={MAX_CUSTOM_SPECIALTY_LENGTH}
          onAddCustom={(label) =>
            addCustomSpecialty({ professionalId, label })
          }
          onRemoveCustom={(label) =>
            removeCustomSpecialty({ professionalId, label })
          }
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
  customProfessions,
  hasSpecialties,
  initial,
  locale,
  onAddCustom,
  typeVerified,
  onSubmit,
  ...props
}: EditorProps<ProfessionDraft> & {
  assigned: Profession[];
  customProfessions: readonly string[];
  hasSpecialties: boolean;
  initial: Profession | null;
  locale: AppLocale;
  onAddCustom?: ((label: string) => Promise<void>) | undefined;
  typeVerified: boolean;
}) {
  const t = useTranslations("provider");
  const isEditing = initial !== null;
  const professions = useQuery(
    api.taxonomies.queries.listActiveProfessions,
    {},
  );
  const [professionId, setProfessionId] = useState<Id<"professions"> | "">(
    initial?.professionId ?? "",
  );
  const [selectedIds, setSelectedIds] = useState<Id<"professions">[]>([]);
  const [isPrimary, setIsPrimary] = useState(
    initial?.isPrimary ?? assigned.length === 0,
  );
  const [primaryChoice, setPrimaryChoice] = useState<Id<"professions"> | "">("");

  const options = professions?.filter(
    ({ _id }) =>
      _id === initial?.professionId ||
      !assigned.some(({ professionId }) => professionId === _id),
  );
  const availableIdSet = new Set((options ?? []).map(({ _id }) => _id));
  const validSelectedIds = selectedIds.filter((id) => availableIdSet.has(id));
  const remainingSlots = Math.max(
    0,
    MAXIMUM_PROFESSIONAL_PROFESSIONS - assigned.length,
  );

  const effectivePrimaryForMulti: Id<"professions"> | undefined =
    !isEditing && assigned.length === 0 && validSelectedIds.length > 1
      ? validSelectedIds.includes(primaryChoice as Id<"professions">)
        ? (primaryChoice as Id<"professions">)
        : validSelectedIds[0]
      : undefined;

  const canSave = isEditing
    ? Boolean(
        professionId &&
        availableIdSet.has(professionId) &&
        (professionId !== initial.professionId ||
          isPrimary !== initial.isPrimary),
      )
    : validSelectedIds.length > 0 && validSelectedIds.length <= remainingSlots;

  // A different primary Profession lowers `professional_verified` (B4).
  const primaryChanges = isEditing
    ? isPrimary !== initial.isPrimary ||
      (isPrimary && professionId !== initial.professionId)
    : validSelectedIds.length === 1 && isPrimary;

  const pickerOptions: CatalogOption[] = [
    ...(initial && !options?.some(({ _id }) => _id === initial.professionId)
      ? [toCatalogOption(initial.professionId, initial)]
      : []),
    ...(options ?? []).map((row) => toCatalogOption(row._id, row)),
  ];
  const optionById = new Map(pickerOptions.map((option) => [option.id, option]));

  const addButtonLabel =
    !isEditing && validSelectedIds.length > 1
      ? t("professionPicker.addProfessionsCount", {
          count: validSelectedIds.length,
        })
      : t("addProfession");

  return (
    <AssignmentForm
      {...props}
      addLabel={addButtonLabel}
      editing={isEditing}
      canSave={canSave}
      onSubmit={() => {
        if (isEditing) {
          if (professionId) {
            void onSubmit({ mode: "edit", professionId, isPrimary });
          }
          return;
        }
        if (validSelectedIds.length === 0) return;
        const primaryProfessionId =
          validSelectedIds.length === 1
            ? isPrimary
              ? validSelectedIds[0]
              : undefined
            : effectivePrimaryForMulti;
        void onSubmit({
          mode: "add",
          professionIds: validSelectedIds,
          ...(primaryProfessionId ? { primaryProfessionId } : {}),
        });
      }}
    >
      {isEditing ? (
        <SearchableCatalogPicker
          disabled={props.pending || hasSpecialties}
          empty={options?.length === 0 && !initial}
          label={t("settings.profession")}
          loading={professions === undefined}
          locale={locale}
          mode="single"
          onSelect={(nextId) => {
            setProfessionId(nextId as Id<"professions">);
            props.onChange();
          }}
          options={pickerOptions}
          searchPlaceholder={t("professionPicker.searchProfession")}
          value={professionId}
        />
      ) : (
        <SearchableCatalogPicker
          customOption={
            onAddCustom
              ? {
                  assignedCatalog: assigned,
                  existingLabels: customProfessions,
                  maxItems: MAXIMUM_CUSTOM_PROFESSIONS,
                  maxLength: MAX_CUSTOM_PROFESSION_LENGTH,
                  buttonLabel: (name) =>
                    t("customProfessions.addCustomButton", { name }),
                  onAddCustom,
                }
              : undefined
          }
          disabled={props.pending}
          empty={options?.length === 0}
          label={t("settings.profession")}
          loading={professions === undefined}
          locale={locale}
          maxSelectable={remainingSlots}
          mode="multiple"
          onClearSelection={() => {
            setSelectedIds([]);
            setPrimaryChoice("");
            props.onChange();
          }}
          onToggle={(id) => {
            const nextId = id as Id<"professions">;
            setSelectedIds((prev) =>
              prev.includes(nextId)
                ? prev.filter((item) => item !== nextId)
                : [...prev, nextId],
            );
            props.onChange();
          }}
          options={pickerOptions}
          searchPlaceholder={t("professionPicker.searchProfession")}
          selectedValues={validSelectedIds}
        />
      )}
      {hasSpecialties && (
        <p className="text-sm text-[#50676b]">{t("errors.specialtyDepends")}</p>
      )}
      {(isEditing || validSelectedIds.length <= 1) && (
        <label className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]">
          <input
            checked={isPrimary}
            disabled={props.pending}
            onChange={(event) => setIsPrimary(event.target.checked)}
            type="checkbox"
          />
          {t("isPrimary")}
        </label>
      )}
      {!isEditing && assigned.length === 0 && validSelectedIds.length > 1 && (
        <SettingsSelect
          disabled={props.pending}
          label={t("professionPicker.primaryChoice")}
          onChange={(event) =>
            setPrimaryChoice(event.target.value as Id<"professions"> | "")
          }
          value={effectivePrimaryForMulti ?? ""}
        >
          {validSelectedIds.map((id) => {
            const option = optionById.get(id);
            return (
              <option key={id} value={id}>
                {option ? catalogLabel(option, locale) : id}
              </option>
            );
          })}
        </SettingsSelect>
      )}
      {typeVerified && primaryChanges && (
        <p className="rounded-lg border border-[#e7c98f] bg-[#fff8ea] p-2.5 text-sm text-[#5b3d0f]" role="alert">
          {t("listingControl.primaryProfessionWarning")}
        </p>
      )}
    </AssignmentForm>
  );
}

const SPECIALTIES_PER_PAGE = 128;

function SpecialtyEditor({
  assigned,
  customSpecialties,
  initial,
  locale,
  onAddCustom,
  professions,
  onSubmit,
  ...props
}: EditorProps<SpecialtyDraft> & {
  assigned: Specialty[];
  customSpecialties: readonly string[];
  initial: Specialty | null;
  locale: AppLocale;
  onAddCustom?: ((label: string) => Promise<void>) | undefined;
  professions: Profession[];
}) {
  const t = useTranslations("provider");
  const isEditing = initial !== null;
  const [professionId, setProfessionId] = useState<Id<"professions"> | "">(
    initial?.professionId ??
      (professions.length === 1 ? (professions[0]?.professionId ?? "") : ""),
  );
  const [specialtyId, setSpecialtyId] = useState<Id<"specialties"> | "">(
    initial?.specialtyId ?? "",
  );
  const [selectedIds, setSelectedIds] = useState<Id<"specialties">[]>([]);
  const assignedProfession = professions.some(
    (row) => row.professionId === professionId,
  );
  const specialties = usePaginatedQuery(
    api.taxonomies.queries.listSpecialtiesForProfession,
    professionId && assignedProfession ? { professionId } : "skip",
    { initialNumItems: SPECIALTIES_PER_PAGE },
  );
  const options = specialties.results
    .filter(
      ({ _id }) =>
        _id === initial?.specialtyId ||
        !assigned.some(({ specialtyId }) => specialtyId === _id),
    )
    .sort(
      (left, right) =>
        (left.sortOrder ?? Number.MAX_SAFE_INTEGER) -
          (right.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        catalogLabel(left, locale).localeCompare(
          catalogLabel(right, locale),
          locale,
        ),
    );
  const availableIdSet = new Set(options.map(({ _id }) => _id));
  const validSelectedIds = selectedIds.filter((id) => availableIdSet.has(id));
  const remainingSlots = Math.max(
    0,
    MAXIMUM_PROFESSIONAL_SPECIALTIES - assigned.length,
  );
  const showCurrent =
    initial &&
    initial.professionId === professionId &&
    !options.some(({ _id }) => _id === initial.specialtyId);
  const canSave = isEditing
    ? Boolean(
        assignedProfession &&
        specialtyId &&
        availableIdSet.has(specialtyId) &&
        (professionId !== initial.professionId ||
          specialtyId !== initial.specialtyId),
      )
    : Boolean(
        assignedProfession &&
        validSelectedIds.length > 0 &&
        validSelectedIds.length <= remainingSlots,
      );
  const pickerOptions: CatalogOption[] = [
    ...(showCurrent ? [toCatalogOption(initial.specialtyId, initial)] : []),
    ...options.map((row) => toCatalogOption(row._id, row)),
  ];

  const addButtonLabel =
    !isEditing && validSelectedIds.length > 1
      ? t("professionPicker.addSpecialtiesCount", {
          count: validSelectedIds.length,
        })
      : t("addSpecialty");

  return (
    <AssignmentForm
      {...props}
      addLabel={addButtonLabel}
      editing={isEditing}
      canSave={canSave}
      onSubmit={() => {
        if (!professionId) return;
        if (isEditing) {
          if (specialtyId) {
            void onSubmit({ mode: "edit", professionId, specialtyId });
          }
          return;
        }
        if (validSelectedIds.length > 0) {
          void onSubmit({
            mode: "add",
            professionId,
            specialtyIds: validSelectedIds,
          });
        }
      }}
    >
      <div className="grid gap-3">
        <SettingsSelect
          disabled={props.pending || professions.length === 0}
          label={t("settings.profession")}
          onChange={(event) => {
            setProfessionId(event.target.value as Id<"professions"> | "");
            setSpecialtyId("");
            setSelectedIds([]);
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
        {isEditing ? (
          <SearchableCatalogPicker
            disabled={props.pending || !assignedProfession}
            disabledMessage={
              !assignedProfession
                ? t("settings.chooseProfessionFirst")
                : undefined
            }
            empty={
              options.length === 0 &&
              specialties.status === "Exhausted" &&
              !showCurrent
            }
            key={professionId || "none"}
            label={t("settings.specialty")}
            loading={
              assignedProfession && specialties.status === "LoadingFirstPage"
            }
            locale={locale}
            mode="single"
            onSelect={(nextId) => {
              setSpecialtyId(nextId as Id<"specialties">);
              props.onChange();
            }}
            options={pickerOptions}
            searchPlaceholder={t("professionPicker.searchSpecialty")}
            value={assignedProfession ? specialtyId : ""}
          />
        ) : (
          <SearchableCatalogPicker
            customOption={
              onAddCustom
                ? {
                    assignedCatalog: assigned,
                    existingLabels: customSpecialties,
                    maxItems: MAXIMUM_CUSTOM_SPECIALTIES,
                    maxLength: MAX_CUSTOM_SPECIALTY_LENGTH,
                    buttonLabel: (name) =>
                      t("customSpecialties.addCustomButton", { name }),
                    onAddCustom,
                  }
                : undefined
            }
            disabled={props.pending || !assignedProfession}
            disabledMessage={
              !assignedProfession
                ? t("settings.chooseProfessionFirst")
                : undefined
            }
            empty={
              options.length === 0 &&
              specialties.status === "Exhausted" &&
              !showCurrent
            }
            key={professionId || "none"}
            label={t("settings.specialty")}
            loading={
              assignedProfession && specialties.status === "LoadingFirstPage"
            }
            locale={locale}
            maxSelectable={remainingSlots}
            mode="multiple"
            onClearSelection={() => {
              setSelectedIds([]);
              props.onChange();
            }}
            onToggle={(id) => {
              const nextId = id as Id<"specialties">;
              setSelectedIds((prev) =>
                prev.includes(nextId)
                  ? prev.filter((item) => item !== nextId)
                  : [...prev, nextId],
              );
              props.onChange();
            }}
            options={pickerOptions}
            searchPlaceholder={t("professionPicker.searchSpecialty")}
            selectedValues={assignedProfession ? validSelectedIds : []}
          />
        )}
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

type CatalogOption = {
  id: string;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};

function toCatalogOption(
  id: string,
  row: { nameFr: string; nameAr: string; nameEn?: string | undefined },
): CatalogOption {
  return {
    id,
    nameFr: row.nameFr,
    nameAr: row.nameAr,
    ...(row.nameEn === undefined ? {} : { nameEn: row.nameEn }),
  };
}

function normalizePickerQuery(value: string) {
  return value
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .replaceAll(/[إأآا]/g, "ا")
    .replaceAll(/ى/g, "ي")
    .replaceAll(/ة/g, "ه")
    .trim()
    .toLowerCase();
}

function matchesCatalogOption(option: CatalogOption, normalizedQuery: string) {
  if (!normalizedQuery) return true;
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const haystack = [option.nameFr, option.nameAr, option.nameEn]
    .filter((text): text is string => Boolean(text))
    .map(normalizePickerQuery)
    .join(" ");
  return tokens.every((token) => haystack.includes(token));
}

function exactCatalogMatch(
  entry: { nameFr: string; nameAr: string; nameEn?: string | undefined },
  normalizedQuery: string,
) {
  return [entry.nameFr, entry.nameAr, entry.nameEn].some(
    (text) => text !== undefined && normalizePickerQuery(text) === normalizedQuery,
  );
}

type PickerCustomOption = {
  assignedCatalog: ReadonlyArray<{
    nameFr: string;
    nameAr: string;
    nameEn?: string | undefined;
  }>;
  existingLabels: readonly string[];
  maxItems: number;
  maxLength: number;
  buttonLabel: (name: string) => string;
  onAddCustom: (label: string) => Promise<void>;
};

type SearchableCatalogPickerCommonProps = {
  customOption?: PickerCustomOption | undefined;
  disabled?: boolean | undefined;
  disabledMessage?: string | undefined;
  empty?: boolean | undefined;
  label: string;
  loading?: boolean | undefined;
  locale: AppLocale;
  options: CatalogOption[];
  searchPlaceholder: string;
};

type SearchableCatalogPickerProps =
  | (SearchableCatalogPickerCommonProps & {
      mode: "single";
      value: string;
      onSelect: (id: string) => void;
    })
  | (SearchableCatalogPickerCommonProps & {
      mode: "multiple";
      selectedValues: readonly string[];
      maxSelectable?: number | undefined;
      onToggle: (id: string) => void;
      onClearSelection: () => void;
    });

function SearchableCatalogPicker(props: SearchableCatalogPickerProps) {
  const {
    customOption,
    disabled,
    disabledMessage,
    empty,
    label,
    loading,
    locale,
    options,
    searchPlaceholder,
  } = props;
  const isMultiple = props.mode === "multiple";
  const t = useTranslations("provider");
  const labelId = useId();
  const searchId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [customPending, setCustomPending] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const trimmedQuery = query.trim().replaceAll(/\s+/g, " ");
  const normalizedQuery = normalizePickerQuery(trimmedQuery);
  const filtered = normalizedQuery
    ? options.filter((option) => matchesCatalogOption(option, normalizedQuery))
    : options;

  const selectedSet = new Set(
    isMultiple ? props.selectedValues : props.value ? [props.value] : [],
  );
  const optionById = new Map(options.map((option) => [option.id, option]));
  const selectedOptions = (
    isMultiple ? props.selectedValues : props.value ? [props.value] : []
  )
    .map((id) => optionById.get(id))
    .filter((option): option is CatalogOption => option !== undefined);

  const selectionLimitReached =
    isMultiple &&
    props.maxSelectable !== undefined &&
    selectedSet.size >= props.maxSelectable;

  const isInteractive =
    !disabled &&
    !loading &&
    !disabledMessage &&
    !(empty && options.length === 0 && !customOption);

  const canOfferCustom =
    Boolean(customOption) &&
    trimmedQuery.length >= MIN_CUSTOM_LABEL_LENGTH &&
    trimmedQuery.length <= (customOption?.maxLength ?? 0) &&
    (customOption?.existingLabels.length ?? 0) < (customOption?.maxItems ?? 0) &&
    !options.some((option) => exactCatalogMatch(option, normalizedQuery)) &&
    !(customOption?.assignedCatalog ?? []).some((entry) =>
      exactCatalogMatch(entry, normalizedQuery),
    ) &&
    !(customOption?.existingLabels ?? []).some(
      (existing) => normalizePickerQuery(existing) === normalizedQuery,
    );

  async function handlePickerAddCustom() {
    if (!customOption || !canOfferCustom || customPending) return;
    setCustomPending(true);
    setCustomError(null);
    try {
      await customOption.onAddCustom(trimmedQuery);
    } catch (error) {
      setCustomError(t(providerErrorMessageKey(error)));
    } finally {
      setCustomPending(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label
          className="text-sm font-semibold text-[#29464b]"
          htmlFor={searchId}
          id={labelId}
        >
          {label}
        </label>
        {!loading && !disabledMessage && options.length > 0 && (
          <span className="text-xs font-medium tabular-nums text-[#50676b]">
            {t("professionPicker.resultsCount", { count: filtered.length })}
          </span>
        )}
      </div>
      {isMultiple ? (
        selectedOptions.length > 0 ? (
          <div className="grid gap-1.5 rounded-xl border border-[#bddfd5] bg-[#edf8f4]/70 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#09645f]">
                <Check
                  aria-hidden="true"
                  className="shrink-0 text-[#087f78]"
                  size={14}
                />
                {t("professionPicker.selectedCount", {
                  count: selectedOptions.length,
                })}
              </span>
              <button
                className="text-xs font-semibold text-[#316863] underline-offset-2 transition-colors hover:text-[#142d32] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:opacity-50"
                disabled={disabled}
                onClick={props.onClearSelection}
                type="button"
              >
                {t("professionPicker.clearSelection")}
              </button>
            </div>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {selectedOptions.map((option) => {
                const optionName = catalogLabel(option, locale);
                return (
                  <li
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#087f7835] bg-white ps-2.5 pe-1 py-0.5 text-xs font-semibold text-[#09645f]"
                    key={option.id}
                  >
                    <span className="wrap-anywhere">{optionName}</span>
                    <button
                      aria-label={t("professionPicker.removeSelected", {
                        name: optionName,
                      })}
                      className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[#316863] transition-colors hover:bg-[#edf8f4] hover:text-[#142d32] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f78] disabled:opacity-50"
                      disabled={disabled}
                      onClick={() => props.onToggle(option.id)}
                      type="button"
                    >
                      <X aria-hidden="true" size={12} />
                    </button>
                  </li>
                );
              })}
            </ul>
            {selectionLimitReached && props.maxSelectable !== undefined && (
              <p className="text-xs font-medium text-[#50676b]">
                {t("professionPicker.limitHint", { max: props.maxSelectable })}
              </p>
            )}
          </div>
        ) : (
          !loading &&
          !disabledMessage &&
          options.length > 0 && (
            <p className="text-xs text-[#50676b]">
              {t("professionPicker.multiHint")}
            </p>
          )
        )
      ) : (
        selectedOptions[0] && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#09645f]">
            <Check
              aria-hidden="true"
              className="shrink-0 text-[#087f78]"
              size={14}
            />
            <span className="wrap-anywhere">
              {t("professionPicker.selected", {
                name: catalogLabel(selectedOptions[0], locale),
              })}
            </span>
          </p>
        )
      )}
      {disabledMessage ? (
        <div
          aria-labelledby={labelId}
          className="flex min-h-12 items-center rounded-xl border border-dashed border-[#142d3224] bg-white/70 px-4 py-3 text-sm text-[#50676b]"
          role="status"
        >
          {disabledMessage}
        </div>
      ) : (
        <div className="grid gap-2">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-[#6b8185]"
              size={16}
            />
            <input
              aria-label={searchPlaceholder}
              autoComplete="off"
              className={`${fieldClassName} min-h-11 ps-10 pe-10 disabled:cursor-not-allowed disabled:opacity-60`}
              disabled={!isInteractive}
              id={searchId}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                }
              }}
              placeholder={searchPlaceholder}
              type="text"
              value={query}
            />
            {query.length > 0 && isInteractive && (
              <button
                aria-label={t("professionPicker.clearSearch")}
                className="absolute top-1/2 end-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#50676b] transition-colors hover:bg-[#edf5f3] hover:text-[#142d32] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f78]"
                onClick={() => setQuery("")}
                type="button"
              >
                <X aria-hidden="true" size={15} />
              </button>
            )}
          </div>
          <div
            aria-busy={loading || undefined}
            aria-labelledby={labelId}
            className="max-h-60 overflow-y-auto rounded-xl border border-[#142d3220] bg-white p-1.5"
            ref={listRef}
            role={isMultiple ? "group" : "radiogroup"}
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-[#50676b]">
                <LoaderCircle
                  aria-hidden="true"
                  className="shrink-0 animate-spin motion-reduce:animate-none"
                  size={16}
                />
                <span>{t("settings.loadingOptions")}</span>
              </div>
            ) : empty && options.length === 0 && !canOfferCustom ? (
              <p className="px-3 py-6 text-center text-sm text-[#50676b]">
                {t("settings.noOptions")}
              </p>
            ) : filtered.length === 0 ? (
              <div className="grid justify-items-center gap-2 px-3 py-6 text-center">
                <p className="text-sm text-[#50676b]">
                  {t("professionPicker.noMatches", { query: trimmedQuery })}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {canOfferCustom && customOption && (
                    <button
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#087f78] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#076a64] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={customPending}
                      onClick={() => void handlePickerAddCustom()}
                      type="button"
                    >
                      {customPending ? (
                        <LoaderCircle
                          aria-hidden="true"
                          className="shrink-0 animate-spin motion-reduce:animate-none"
                          size={14}
                        />
                      ) : (
                        <Plus aria-hidden="true" className="shrink-0" size={14} />
                      )}
                      <span className="wrap-anywhere">
                        {customOption.buttonLabel(trimmedQuery)}
                      </span>
                    </button>
                  )}
                  <button
                    className="rounded-full border border-[#142d3220] bg-[#f5f9f7] px-3 py-1.5 text-xs font-semibold text-[#09645f] transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
                    onClick={() => setQuery("")}
                    type="button"
                  >
                    {t("professionPicker.clearSearch")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-1">
                {filtered.map((option, index) => {
                  const isSelected = selectedSet.has(option.id);
                  const optionDisabled =
                    Boolean(disabled) ||
                    (isMultiple && !isSelected && selectionLimitReached);
                  return (
                    <button
                      aria-checked={isSelected}
                      className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? "bg-[#edf8f4] font-semibold text-[#09645f] ring-1 ring-inset ring-[#087f7845]"
                          : "font-medium text-[#142d32] hover:bg-[#f5f9f7]"
                      }`}
                      disabled={optionDisabled}
                      key={option.id}
                      onClick={() => {
                        if (isMultiple) {
                          props.onToggle(option.id);
                        } else {
                          props.onSelect(option.id);
                        }
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key !== "ArrowDown" &&
                          event.key !== "ArrowUp" &&
                          event.key !== "Home" &&
                          event.key !== "End"
                        ) {
                          return;
                        }
                        event.preventDefault();
                        const selector = isMultiple
                          ? 'button[role="checkbox"]:not(:disabled)'
                          : 'button[role="radio"]:not(:disabled)';
                        const buttons =
                          listRef.current?.querySelectorAll<HTMLButtonElement>(
                            selector,
                          );
                        if (!buttons || buttons.length === 0) return;
                        const currentPos = Array.from(buttons).indexOf(
                          event.currentTarget,
                        );
                        const activeIndex = currentPos >= 0 ? currentPos : index;
                        const nextIndex =
                          event.key === "ArrowDown"
                            ? (activeIndex + 1) % buttons.length
                            : event.key === "ArrowUp"
                              ? (activeIndex - 1 + buttons.length) %
                                buttons.length
                              : event.key === "Home"
                                ? 0
                                : buttons.length - 1;
                        buttons[nextIndex]?.focus();
                      }}
                      role={isMultiple ? "checkbox" : "radio"}
                      type="button"
                    >
                      <span className="min-w-0 wrap-anywhere">
                        {catalogLabel(option, locale)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex size-5 shrink-0 items-center justify-center border transition-colors ${
                          isMultiple ? "rounded-md" : "rounded-full"
                        } ${
                          isSelected
                            ? "border-[#087f78] bg-[#087f78] text-white"
                            : "border-[#142d3230] bg-white"
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
                {canOfferCustom && customOption && (
                  <div className="mt-1 border-t border-[#e5ecea] pt-1.5">
                    <button
                      className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm font-semibold text-[#09645f] transition-colors hover:bg-[#eefaf7] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={customPending}
                      onClick={() => void handlePickerAddCustom()}
                      type="button"
                    >
                      {customPending ? (
                        <LoaderCircle
                          aria-hidden="true"
                          className="shrink-0 animate-spin motion-reduce:animate-none"
                          size={15}
                        />
                      ) : (
                        <Plus aria-hidden="true" className="shrink-0" size={15} />
                      )}
                      <span className="min-w-0 wrap-anywhere">
                        {customOption.buttonLabel(trimmedQuery)}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          {customError && (
            <p className="text-xs font-medium text-[#b42318]" role="alert">
              {customError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function CustomTaxonomySection({
  assignedCatalog,
  catalogEntries,
  customItems,
  kind,
  maxItems,
  maxLength,
  onAddCatalog,
  onAddCustom,
  onRemoveCustom,
}: {
  assignedCatalog: ReadonlyArray<{
    nameFr: string;
    nameAr: string;
    nameEn?: string | undefined;
  }>;
  catalogEntries?:
    | ReadonlyArray<{
        _id: string;
        nameFr: string;
        nameAr: string;
        nameEn?: string | undefined;
      }>
    | undefined;
  customItems: readonly string[];
  kind: "profession" | "specialty";
  maxItems: number;
  maxLength: number;
  onAddCatalog?: ((id: string) => Promise<unknown>) | undefined;
  onAddCustom: (label: string) => Promise<unknown>;
  onRemoveCustom: (label: string) => Promise<unknown>;
}) {
  const t = useTranslations("provider");
  const namespace =
    kind === "profession" ? "customProfessions" : "customSpecialties";
  const inputId = useId();
  const [inputValue, setInputValue] = useState("");
  const working = useRef(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const trimmed = inputValue.trim().replaceAll(/\s+/g, " ");
  const normalized = normalizePickerQuery(trimmed);

  const exactAssignedCatalog =
    normalized.length > 0 &&
    assignedCatalog.some((entry) => exactCatalogMatch(entry, normalized));
  const exactAssignedCustom =
    normalized.length > 0 &&
    customItems.some((item) => normalizePickerQuery(item) === normalized);
  const alreadyAdded = exactAssignedCatalog || exactAssignedCustom;

  const exactUnassignedCatalog =
    normalized.length > 0 && !exactAssignedCatalog && onAddCatalog
      ? (catalogEntries ?? []).find((entry) =>
          exactCatalogMatch(entry, normalized),
        )
      : undefined;

  const isTooLong = trimmed.length > maxLength;
  const limitReached = customItems.length >= maxItems;
  const canSubmit =
    trimmed.length >= MIN_CUSTOM_LABEL_LENGTH &&
    !alreadyAdded &&
    !isTooLong &&
    (exactUnassignedCatalog !== undefined || !limitReached);

  function describeError(error: unknown): string {
    const code = getConvexErrorCode(error);
    if (
      code === "DUPLICATE_CUSTOM_PROFESSION" ||
      code === "DUPLICATE_CUSTOM_SPECIALTY"
    ) {
      return t(`${namespace}.duplicate`);
    }
    if (
      code === "INVALID_CUSTOM_PROFESSION" ||
      code === "INVALID_CUSTOM_SPECIALTY"
    ) {
      return t(`${namespace}.invalidLength`);
    }
    if (
      code === "CUSTOM_PROFESSION_LIMIT" ||
      code === "CUSTOM_SPECIALTY_LIMIT"
    ) {
      return t(`${namespace}.limitReached`);
    }
    return t(providerErrorMessageKey(error));
  }

  async function runOperation(
    key: string,
    operation: () => Promise<unknown>,
    successMessage: string,
  ): Promise<boolean> {
    if (working.current) return false;
    working.current = true;
    setPendingKey(key);
    setFeedback(null);
    try {
      await operation();
      setFeedback({ kind: "success", message: successMessage });
      return true;
    } catch (error) {
      setFeedback({ kind: "error", message: describeError(error) });
      return false;
    } finally {
      working.current = false;
      setPendingKey(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingKey !== null || !canSubmit) return;

    if (exactUnassignedCatalog && onAddCatalog) {
      const ok = await runOperation(
        `add-catalog:${exactUnassignedCatalog._id}`,
        () => onAddCatalog(exactUnassignedCatalog._id),
        t(`${namespace}.addedCustom`),
      );
      if (ok) setInputValue("");
      return;
    }

    const ok = await runOperation(
      "add-custom",
      () => onAddCustom(trimmed),
      t(`${namespace}.addedCustom`),
    );
    if (ok) setInputValue("");
  }

  async function handleRemove(label: string) {
    await runOperation(
      `remove-custom:${label}`,
      () => onRemoveCustom(label),
      t(`${namespace}.removedItem`),
    );
  }

  return (
    <div className="mt-4 grid gap-3 border-t border-[#e5ecea] pt-4">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#142d32]">
            {t(`${namespace}.heading`)}
          </h3>
          {customItems.length > 0 && (
            <span className="text-xs font-medium tabular-nums text-[#50676b]">
              {customItems.length}/{maxItems}
            </span>
          )}
        </div>
        <p className="text-xs leading-5 text-[#50676b]">
          {t(`${namespace}.description`)}
        </p>
      </div>

      <SettingsFeedback feedback={feedback} />

      {customItems.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {customItems.map((label) => {
            const removing = pendingKey === `remove-custom:${label}`;
            return (
              <li
                className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-[#bddfd5] bg-[#edf8f4] ps-3 pe-1.5 py-1 text-sm font-medium text-[#124b47]"
                key={label}
              >
                <span className="wrap-anywhere">{label}</span>
                <Badge className="border-[#087f782b] bg-white/80 px-1.5 py-0 text-[0.68rem] font-semibold text-[#09645f]">
                  {t(`${namespace}.customBadge`)}
                </Badge>
                <button
                  aria-label={t(`${namespace}.removeAria`, { name: label })}
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[#316863] transition-colors hover:bg-[#087f781c] hover:text-[#142d32] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={pendingKey !== null}
                  onClick={() => void handleRemove(label)}
                  type="button"
                >
                  {removing ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="animate-spin motion-reduce:animate-none"
                      size={13}
                    />
                  ) : (
                    <X aria-hidden="true" size={13} />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form className="grid gap-1.5" onSubmit={(event) => void handleSubmit(event)}>
        <label
          className="text-xs font-semibold text-[#29464b]"
          htmlFor={inputId}
        >
          {t(`${namespace}.inputLabel`)}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            autoComplete="off"
            className={`${fieldClassName} min-h-10 flex-1`}
            dir="auto"
            disabled={pendingKey !== null}
            id={inputId}
            maxLength={maxLength + 10}
            onChange={(event) => {
              setInputValue(event.target.value);
              if (feedback) setFeedback(null);
            }}
            placeholder={t(`${namespace}.inputPlaceholder`)}
            type="text"
            value={inputValue}
          />
          <button
            className={`${primaryButtonClassName} min-h-10 shrink-0 px-4`}
            disabled={pendingKey !== null || !canSubmit}
            type="submit"
          >
            {pendingKey === "add-custom" ||
            pendingKey?.startsWith("add-catalog:") ? (
              <LoaderCircle
                aria-hidden="true"
                className="shrink-0 animate-spin motion-reduce:animate-none"
                size={15}
              />
            ) : (
              <Plus aria-hidden="true" className="shrink-0" size={15} />
            )}
            <span>{t(`${namespace}.addButton`)}</span>
          </button>
        </div>
        {alreadyAdded && (
          <p className="text-xs font-medium text-[#50676b]">
            {t(`${namespace}.alreadyAdded`)}
          </p>
        )}
        {isTooLong && (
          <p className="text-xs font-medium text-[#b42318]">
            {t(`${namespace}.tooLong`)}
          </p>
        )}
        {!alreadyAdded && !isTooLong && limitReached && !exactUnassignedCatalog && (
          <p className="text-xs font-medium text-[#50676b]">
            {t(`${namespace}.limitReached`)}
          </p>
        )}
      </form>
    </div>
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
