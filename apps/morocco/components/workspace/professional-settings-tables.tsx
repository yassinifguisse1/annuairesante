"use client";

import { useMutation, useQuery } from "convex/react";
import { LoaderCircle, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { ContactSettings } from "@/components/workspace/contact-method-form";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import { ProviderCoverageSettings } from "@/components/workspace/provider-coverage-settings";
import { ProviderServicesSettings } from "@/components/workspace/provider-services-settings";
import { SettingsFeedback } from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";
import {
  getConvexErrorCode,
  providerErrorMessageKey,
} from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const MAXIMUM_CUSTOM_LANGUAGES = 12;
const MAX_CUSTOM_LANGUAGE_LENGTH = 60;
const MIN_CUSTOM_LABEL_LENGTH = 2;

type ListingProps = { workspace: ProfessionalWorkspace; locale: AppLocale };
type Feedback = { kind: "success" | "error"; message: string };
type NamedLanguage = { nameFr: string; nameAr: string; nameEn?: string };

function normalizeLookup(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .trim()
    .replaceAll(/\s+/g, " ")
    .toLowerCase();
}

function languageMatchesQuery(entry: NamedLanguage, queryKey: string): boolean {
  return [entry.nameFr, entry.nameAr, entry.nameEn].some(
    (name) => name !== undefined && normalizeLookup(name).includes(queryKey),
  );
}

function languageExactMatch(entry: NamedLanguage, queryKey: string): boolean {
  return [entry.nameFr, entry.nameAr, entry.nameEn].some(
    (name) => name !== undefined && normalizeLookup(name) === queryKey,
  );
}

export function ProfessionalServicesSettings({
  workspace,
  locale,
}: ListingProps) {
  const add = useMutation(api.professionals.relations.assignService);
  const edit = useMutation(api.professionals.relations.updateServiceAssignment);
  const remove = useMutation(api.professionals.relations.removeService);
  const addCustom = useMutation(
    api.professionals.customAttributes.addCustomService,
  );
  const removeCustom = useMutation(
    api.professionals.customAttributes.removeCustomService,
  );
  const professionalId = workspace.managed._id;
  return (
    <ProviderServicesSettings
      assigned={workspace.services}
      customServices={workspace.managed.customServices ?? []}
      locale={locale}
      onAdd={(serviceId) => add({ professionalId, serviceId })}
      onAddCustom={(label) => addCustom({ professionalId, label })}
      onEdit={(row, serviceId) =>
        edit({
          professionalId,
          assignmentId: row.assignmentId,
          expectedServiceId: row.serviceId,
          serviceId,
        })
      }
      onRemove={(serviceId) => remove({ professionalId, serviceId })}
      onRemoveCustom={(label) => removeCustom({ professionalId, label })}
    />
  );
}

export function ProfessionalLanguagesSettings({
  workspace,
  locale,
}: ListingProps) {
  const t = useTranslations("provider");
  const inputId = useId();
  const catalogLanguages = useQuery(
    api.professionals.queries.listSpokenLanguages,
    {},
  );
  const assignLanguage = useMutation(
    api.professionals.relations.assignLanguage,
  );
  const removeLanguage = useMutation(
    api.professionals.relations.removeLanguage,
  );
  const addCustomLanguage = useMutation(
    api.professionals.customAttributes.addCustomLanguage,
  );
  const removeCustomLanguage = useMutation(
    api.professionals.customAttributes.removeCustomLanguage,
  );
  const professionalId = workspace.managed._id;

  const [inputValue, setInputValue] = useState("");
  const working = useRef(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const customLanguages = workspace.managed.customLanguages ?? [];
  const assignedIds = new Set(workspace.languages.map((row) => row.languageId));

  const trimmedInput = inputValue.trim().replaceAll(/\s+/g, " ");
  const normalizedInput = normalizeLookup(trimmedInput);

  const unassignedCatalog = (catalogLanguages ?? []).filter(
    (language) => !assignedIds.has(language._id),
  );
  const filteredCatalog = normalizedInput
    ? unassignedCatalog.filter((language) =>
        languageMatchesQuery(language, normalizedInput),
      )
    : unassignedCatalog;

  const exactCatalogMatch =
    normalizedInput.length > 0
      ? (catalogLanguages ?? []).find((language) =>
          languageExactMatch(language, normalizedInput),
        )
      : undefined;
  const exactAssignedCatalog =
    exactCatalogMatch !== undefined && assignedIds.has(exactCatalogMatch._id);
  const exactAssignedCustom =
    normalizedInput.length > 0 &&
    customLanguages.some((label) => normalizeLookup(label) === normalizedInput);
  const alreadyAdded = exactAssignedCatalog || exactAssignedCustom;

  const isTooLong = trimmedInput.length > MAX_CUSTOM_LANGUAGE_LENGTH;
  const customLimitReached = customLanguages.length >= MAXIMUM_CUSTOM_LANGUAGES;
  const willAddCanonical =
    exactCatalogMatch !== undefined && !exactAssignedCatalog;
  const canSubmitInput =
    trimmedInput.length >= MIN_CUSTOM_LABEL_LENGTH &&
    !alreadyAdded &&
    !isTooLong &&
    (willAddCanonical || !customLimitReached);

  const totalCount = workspace.languages.length + customLanguages.length;

  function errorMessage(error: unknown): string {
    const code = getConvexErrorCode(error);
    if (code === "DUPLICATE_CUSTOM_LANGUAGE") {
      return t("customLanguages.duplicate");
    }
    if (code === "INVALID_CUSTOM_LANGUAGE") {
      return t("customLanguages.invalidLength");
    }
    if (code === "CUSTOM_LANGUAGE_LIMIT") {
      return t("customLanguages.limitReached");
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
      setFeedback({ kind: "error", message: errorMessage(error) });
      return false;
    } finally {
      working.current = false;
      setPendingKey(null);
    }
  }

  async function handleAssignCatalog(
    languageId: Id<"languages">,
    clearInput = false,
  ) {
    const ok = await runOperation(
      `add-catalog:${languageId}`,
      () => assignLanguage({ professionalId, languageId }),
      t("customLanguages.addedCustom"),
    );
    if (ok && clearInput) setInputValue("");
  }

  async function handleRemoveCatalog(languageId: Id<"languages">) {
    await runOperation(
      `remove-catalog:${languageId}`,
      () => removeLanguage({ professionalId, languageId }),
      t("customLanguages.removedItem"),
    );
  }

  async function handleRemoveCustom(label: string) {
    await runOperation(
      `remove-custom:${label}`,
      () => removeCustomLanguage({ professionalId, label }),
      t("customLanguages.removedItem"),
    );
  }

  async function handleSubmitInput(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingKey !== null || !canSubmitInput) return;

    if (exactCatalogMatch && !exactAssignedCatalog) {
      await handleAssignCatalog(exactCatalogMatch._id, true);
      return;
    }

    const ok = await runOperation(
      "add-custom",
      () => addCustomLanguage({ professionalId, label: trimmedInput }),
      t("customLanguages.addedCustom"),
    );
    if (ok) setInputValue("");
  }

  return (
    <DashboardSection
      description={t("customLanguages.description")}
      title={t("nav.languages")}
    >
      <SettingsFeedback feedback={feedback} />

      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#142d32]">
            {t("customLanguages.selectedHeading")}
          </h3>
          <span className="inline-flex min-h-6 items-center rounded-full bg-[#eef4f2] px-2.5 text-xs font-semibold text-[#29464b] tabular-nums">
            {totalCount}
          </span>
        </div>

        {totalCount === 0 ? (
          <p className="rounded-xl border border-dashed border-[#c9dcd5] bg-[#fafcfb] px-4 py-5 text-center text-sm text-[#50676b]">
            {t("emptyLanguages")}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {workspace.languages.map((row) => {
              const name = catalogLabel(row, locale);
              const isRemoving =
                pendingKey === `remove-catalog:${row.languageId}`;
              return (
                <li
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#bddfd5] bg-[#edf8f4] ps-3.5 pe-2 text-sm font-semibold text-[#142d32]"
                  key={row.assignmentId}
                >
                  <span className="wrap-anywhere">{name}</span>
                  <button
                    aria-label={t("settings.removeTitle", { name })}
                    className="grid size-7 shrink-0 place-items-center rounded-full text-[#3a5d62] transition-colors hover:bg-[#d6eee6] hover:text-[#872e2e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={pendingKey !== null}
                    onClick={() => void handleRemoveCatalog(row.languageId)}
                    type="button"
                  >
                    {isRemoving ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="animate-spin motion-reduce:animate-none"
                        size={14}
                      />
                    ) : (
                      <X aria-hidden="true" size={14} />
                    )}
                  </button>
                </li>
              );
            })}

            {customLanguages.map((label) => {
              const isRemoving = pendingKey === `remove-custom:${label}`;
              return (
                <li
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#c9dcd5] bg-white ps-3.5 pe-2 text-sm font-semibold text-[#142d32]"
                  key={`custom:${label}`}
                >
                  <span className="wrap-anywhere">{label}</span>
                  <Badge className="border-[#dce6e3] bg-[#f4f8f7] px-2 py-0.5 text-[0.7rem] text-[#3a5d62]">
                    {t("customLanguages.customBadge")}
                  </Badge>
                  <button
                    aria-label={t("settings.removeTitle", { name: label })}
                    className="grid size-7 shrink-0 place-items-center rounded-full text-[#50676b] transition-colors hover:bg-[#fff1f1] hover:text-[#872e2e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={pendingKey !== null}
                    onClick={() => void handleRemoveCustom(label)}
                    type="button"
                  >
                    {isRemoving ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="animate-spin motion-reduce:animate-none"
                        size={14}
                      />
                    ) : (
                      <X aria-hidden="true" size={14} />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="grid gap-4 rounded-2xl border border-[#dce6e3] bg-[#f5f9f7] p-4 sm:p-5">
        <form className="grid gap-2" onSubmit={handleSubmitInput}>
          <label
            className="text-sm font-semibold text-[#29464b]"
            htmlFor={inputId}
          >
            {t("customLanguages.inputLabel")}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#567176]"
                size={17}
              />
              <input
                autoComplete="off"
                className={cn(
                  fieldClassName,
                  "bg-white ps-10",
                  inputValue ? "pe-10" : "",
                )}
                id={inputId}
                maxLength={MAX_CUSTOM_LANGUAGE_LENGTH + 20}
                onChange={(event) => {
                  setInputValue(event.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder={t("customLanguages.inputPlaceholder")}
                type="text"
                value={inputValue}
              />
              {inputValue ? (
                <button
                  aria-label={t("customLanguages.clearSearch")}
                  className="absolute end-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[#567176] transition-colors hover:bg-[#eaf2ef] hover:text-[#142d32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
                  onClick={() => setInputValue("")}
                  type="button"
                >
                  <X aria-hidden="true" size={15} />
                </button>
              ) : null}
            </div>
            <button
              className={cn(primaryButtonClassName, "shrink-0")}
              disabled={pendingKey !== null || !canSubmitInput}
              type="submit"
            >
              {pendingKey === "add-custom" ||
              (exactCatalogMatch &&
                pendingKey === `add-catalog:${exactCatalogMatch._id}`) ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="shrink-0 animate-spin motion-reduce:animate-none"
                  size={16}
                />
              ) : (
                <Plus aria-hidden="true" className="shrink-0" size={16} />
              )}
              {trimmedInput.length >= MIN_CUSTOM_LABEL_LENGTH &&
              !willAddCanonical &&
              canSubmitInput
                ? t("customLanguages.addCustomButton", { name: trimmedInput })
                : t("customLanguages.addButton")}
            </button>
          </div>

          {alreadyAdded ? (
            <p className="text-xs font-medium text-[#567176]">
              {t("customLanguages.alreadyAdded")}
            </p>
          ) : isTooLong ? (
            <p className="text-xs font-medium text-[#872e2e]" role="alert">
              {t("customLanguages.tooLong")}
            </p>
          ) : !willAddCanonical &&
            customLimitReached &&
            trimmedInput.length >= MIN_CUSTOM_LABEL_LENGTH ? (
            <p className="text-xs font-medium text-[#872e2e]" role="alert">
              {t("customLanguages.limitReached")}
            </p>
          ) : null}
        </form>

        <div className="grid gap-2">
          <p className="text-xs font-semibold tracking-wide text-[#567176] uppercase">
            {t("customLanguages.catalogHeading")}
          </p>

          {catalogLanguages === undefined ? (
            <p className="flex items-center gap-2 text-sm text-[#567176]">
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                size={15}
              />
              {t("settings.loadingOptions")}
            </p>
          ) : filteredCatalog.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredCatalog.map((language) => {
                const isAdding = pendingKey === `add-catalog:${language._id}`;
                return (
                  <button
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 py-1.5 text-start text-sm font-medium text-[#142d32] shadow-2xs transition-colors hover:border-[#087f78] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={pendingKey !== null}
                    key={language._id}
                    onClick={() =>
                      void handleAssignCatalog(
                        language._id,
                        normalizedInput.length > 0,
                      )
                    }
                    type="button"
                  >
                    {isAdding ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="shrink-0 animate-spin text-[#087f78] motion-reduce:animate-none"
                        size={15}
                      />
                    ) : (
                      <Plus
                        aria-hidden="true"
                        className="shrink-0 text-[#087f78]"
                        size={15}
                      />
                    )}
                    <span className="wrap-anywhere">
                      {catalogLabel(language, locale)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#567176]">
              {normalizedInput && !alreadyAdded
                ? t("customLanguages.noCatalogMatch", { name: trimmedInput })
                : t("customLanguages.allCatalogAdded")}
            </p>
          )}
        </div>
      </div>
    </DashboardSection>
  );
}

export function ProfessionalCoverageSettings({
  workspace,
  locale,
}: ListingProps) {
  const add = useMutation(api.professionals.coverage.addServiceArea);
  const edit = useMutation(api.professionals.coverage.updateServiceArea);
  const remove = useMutation(api.professionals.coverage.removeServiceArea);
  const professionalId = workspace.managed._id;
  return (
    <ProviderCoverageSettings
      kind="professional"
      areas={workspace.serviceAreas}
      locale={locale}
      onAdd={(selection) => add({ professionalId, ...selection })}
      onEdit={(row, selection) =>
        edit({
          professionalId,
          serviceAreaId: row.serviceAreaId,
          expectedUpdatedAt: row.updatedAt,
          ...selection,
        })
      }
      onRemove={(serviceAreaId) => remove({ serviceAreaId })}
    />
  );
}

export function ProfessionalContactsSettings({
  workspace,
}: {
  workspace: ProfessionalWorkspace;
}) {
  const t = useTranslations("provider");
  const add = useMutation(api.professionals.contacts.addContactMethod);
  const edit = useMutation(api.professionals.contacts.updateContactMethod);
  const remove = useMutation(api.professionals.contacts.archiveContactMethod);
  const professionalId = workspace.managed._id;
  return (
    <DashboardSection title={t("nav.contacts")}>
      <ContactSettings
        contacts={workspace.contactMethods}
        onAdd={(draft) => add({ professionalId, ...draft })}
        onEdit={(contactMethodId, draft) => edit({ contactMethodId, ...draft })}
        onRemove={(contactMethodId) => remove({ contactMethodId })}
      />
    </DashboardSection>
  );
}
