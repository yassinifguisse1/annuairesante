"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { Check, LoaderCircle, Search, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type ReactNode } from "react";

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
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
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
  const pickerOptions: CatalogOption[] = [
    ...(initial && !options?.some(({ _id }) => _id === initial.professionId)
      ? [toCatalogOption(initial.professionId, initial)]
      : []),
    ...(options ?? []).map((row) => toCatalogOption(row._id, row)),
  ];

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
      <SearchableCatalogPicker
        disabled={props.pending || hasSpecialties}
        empty={options?.length === 0 && !initial}
        label={t("settings.profession")}
        loading={professions === undefined}
        locale={locale}
        onSelect={(nextId) => {
          setProfessionId(nextId as Id<"professions">);
          props.onChange();
        }}
        options={pickerOptions}
        searchPlaceholder={t("professionPicker.searchProfession")}
        value={professionId}
      />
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

const SPECIALTIES_PER_PAGE = 128;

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
  const pickerOptions: CatalogOption[] = [
    ...(showCurrent ? [toCatalogOption(initial.specialtyId, initial)] : []),
    ...options.map((row) => toCatalogOption(row._id, row)),
  ];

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
      <div className="grid gap-3">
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
        <SearchableCatalogPicker
          disabled={props.pending || !assignedProfession}
          disabledMessage={
            !assignedProfession ? t("settings.chooseProfessionFirst") : undefined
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
          onSelect={(nextId) => {
            setSpecialtyId(nextId as Id<"specialties">);
            props.onChange();
          }}
          options={pickerOptions}
          searchPlaceholder={t("professionPicker.searchSpecialty")}
          value={assignedProfession ? specialtyId : ""}
        />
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

function SearchableCatalogPicker({
  disabled,
  disabledMessage,
  empty,
  label,
  loading,
  locale,
  onSelect,
  options,
  searchPlaceholder,
  value,
}: {
  disabled?: boolean | undefined;
  disabledMessage?: string | undefined;
  empty?: boolean | undefined;
  label: string;
  loading?: boolean | undefined;
  locale: AppLocale;
  onSelect: (id: string) => void;
  options: CatalogOption[];
  searchPlaceholder: string;
  value: string;
}) {
  const t = useTranslations("provider");
  const labelId = useId();
  const searchId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const normalizedQuery = normalizePickerQuery(query);
  const filtered = normalizedQuery
    ? options.filter((option) => matchesCatalogOption(option, normalizedQuery))
    : options;
  const selectedOption = options.find((option) => option.id === value);
  const isInteractive =
    !disabled && !loading && !disabledMessage && !(empty && options.length === 0);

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
          <span className="text-xs font-medium text-[#50676b]">
            {t("professionPicker.resultsCount", { count: filtered.length })}
          </span>
        )}
      </div>
      {selectedOption && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#09645f]">
          <Check
            aria-hidden="true"
            className="shrink-0 text-[#087f78]"
            size={14}
          />
          <span className="wrap-anywhere">
            {t("professionPicker.selected", {
              name: catalogLabel(selectedOption, locale),
            })}
          </span>
        </p>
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
            role="radiogroup"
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
            ) : empty && options.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-[#50676b]">
                {t("settings.noOptions")}
              </p>
            ) : filtered.length === 0 ? (
              <div className="grid justify-items-center gap-2 px-3 py-6 text-center">
                <p className="text-sm text-[#50676b]">
                  {t("professionPicker.noMatches", { query: query.trim() })}
                </p>
                <button
                  className="rounded-full border border-[#142d3220] bg-[#f5f9f7] px-3 py-1.5 text-xs font-semibold text-[#09645f] transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
                  onClick={() => setQuery("")}
                  type="button"
                >
                  {t("professionPicker.clearSearch")}
                </button>
              </div>
            ) : (
              <div className="grid gap-1">
                {filtered.map((option, index) => {
                  const isSelected = option.id === value;
                  return (
                    <button
                      aria-checked={isSelected}
                      className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60 ${
                        isSelected
                          ? "bg-[#edf8f4] font-semibold text-[#09645f] ring-1 ring-inset ring-[#087f7845]"
                          : "font-medium text-[#142d32] hover:bg-[#f5f9f7]"
                      }`}
                      disabled={disabled}
                      key={option.id}
                      onClick={() => onSelect(option.id)}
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
                        const buttons =
                          listRef.current?.querySelectorAll<HTMLButtonElement>(
                            'button[role="radio"]:not(:disabled)',
                          );
                        if (!buttons || buttons.length === 0) return;
                        const nextIndex =
                          event.key === "ArrowDown"
                            ? (index + 1) % buttons.length
                            : event.key === "ArrowUp"
                              ? (index - 1 + buttons.length) % buttons.length
                              : event.key === "Home"
                                ? 0
                                : buttons.length - 1;
                        buttons[nextIndex]?.focus();
                      }}
                      role="radio"
                      type="button"
                    >
                      <span className="min-w-0 wrap-anywhere">
                        {catalogLabel(option, locale)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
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
              </div>
            )}
          </div>
        </div>
      )}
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
