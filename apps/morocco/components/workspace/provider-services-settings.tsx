"use client";

import { useQuery } from "convex/react";
import { CircleCheck, LoaderCircle, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  SettingsActionButton,
  SettingsFeedback,
  SettingsSelect,
} from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";
import {
  getConvexErrorCode,
  providerErrorMessageKey,
} from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const MAXIMUM_CUSTOM_SERVICES = 24;
const MAX_CUSTOM_SERVICE_LENGTH = 100;
const MIN_CUSTOM_LABEL_LENGTH = 2;

type Feedback = { kind: "success" | "error"; message: string };

type ServiceAssignment = {
  assignmentId: string;
  serviceId: Id<"services">;
  serviceCategoryId: Id<"serviceCategories">;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};

type NamedCatalogEntry = {
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};

function normalizeLookup(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .trim()
    .replaceAll(/\s+/g, " ")
    .toLowerCase();
}

function catalogMatchesQuery(entry: NamedCatalogEntry, queryKey: string) {
  return [entry.nameFr, entry.nameAr, entry.nameEn].some(
    (name) => name !== undefined && normalizeLookup(name).includes(queryKey),
  );
}

function catalogExactMatch(entry: NamedCatalogEntry, queryKey: string) {
  return [entry.nameFr, entry.nameAr, entry.nameEn].some(
    (name) => name !== undefined && normalizeLookup(name) === queryKey,
  );
}

export function ProviderServicesSettings<Row extends ServiceAssignment>({
  assigned,
  locale,
  onAdd,
  onRemove,
  customServices,
  onAddCustom,
  onRemoveCustom,
}: {
  assigned: Row[];
  locale: AppLocale;
  onAdd: (serviceId: Id<"services">) => Promise<unknown>;
  onEdit?: (row: Row, serviceId: Id<"services">) => Promise<unknown>;
  onRemove: (serviceId: Id<"services">) => Promise<unknown>;
  customServices?: readonly string[];
  onAddCustom?: (label: string) => Promise<unknown>;
  onRemoveCustom?: (label: string) => Promise<unknown>;
}) {
  const t = useTranslations("provider");
  const searchInputId = useId();
  const allServices = useQuery(api.taxonomies.queries.listActiveServices, {});
  const categories = useQuery(
    api.taxonomies.queries.listActiveServiceCategories,
    {},
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    Id<"serviceCategories"> | "all"
  >("all");
  const working = useRef(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const supportsCustom = Boolean(onAddCustom);
  const customList = customServices ?? [];
  const assignedIds = new Set(assigned.map((row) => row.serviceId));
  const categoryById = new Map(
    (categories ?? []).map((category) => [category._id, category]),
  );

  const trimmedQuery = searchQuery.trim().replaceAll(/\s+/g, " ");
  const normalizedQuery = normalizeLookup(trimmedQuery);
  const customLimitReached = customList.length >= MAXIMUM_CUSTOM_SERVICES;
  const isTooLong = trimmedQuery.length > MAX_CUSTOM_SERVICE_LENGTH;

  const unassignedServices = (allServices ?? []).filter(
    (service) => !assignedIds.has(service._id),
  );
  const categoryScopedServices =
    selectedCategoryId === "all"
      ? unassignedServices
      : unassignedServices.filter(
          (service) => service.serviceCategoryId === selectedCategoryId,
        );
  const filteredServices = normalizedQuery
    ? categoryScopedServices.filter((service) =>
        catalogMatchesQuery(service, normalizedQuery),
      )
    : categoryScopedServices;

  const exactAssignedCatalog =
    normalizedQuery.length > 0 &&
    assigned.some((row) => catalogExactMatch(row, normalizedQuery));
  const exactAssignedCustom =
    normalizedQuery.length > 0 &&
    customList.some((label) => normalizeLookup(label) === normalizedQuery);
  const alreadyAdded = exactAssignedCatalog || exactAssignedCustom;

  const exactUnassignedCatalog =
    normalizedQuery.length > 0 && !exactAssignedCatalog
      ? unassignedServices.find((service) =>
          catalogExactMatch(service, normalizedQuery),
        )
      : undefined;

  const canAddCustom =
    supportsCustom &&
    trimmedQuery.length >= MIN_CUSTOM_LABEL_LENGTH &&
    !alreadyAdded &&
    !isTooLong &&
    !customLimitReached &&
    !exactUnassignedCatalog;

  const totalCount = assigned.length + customList.length;

  function errorMessage(error: unknown): string {
    const code = getConvexErrorCode(error);
    if (code === "DUPLICATE_CUSTOM_SERVICE") {
      return t("customServices.duplicate");
    }
    if (code === "INVALID_CUSTOM_SERVICE") {
      return t("customServices.invalidLength");
    }
    if (code === "CUSTOM_SERVICE_LIMIT") {
      return t("customServices.limitReached");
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

  async function handleAddCatalog(
    serviceId: Id<"services">,
    clearQuery = false,
  ) {
    const ok = await runOperation(
      `add-catalog:${serviceId}`,
      () => onAdd(serviceId),
      t("settings.added"),
    );
    if (ok && clearQuery) setSearchQuery("");
  }

  async function handleRemoveCatalog(serviceId: Id<"services">) {
    await runOperation(
      `remove-catalog:${serviceId}`,
      () => onRemove(serviceId),
      t("customServices.removedItem"),
    );
  }

  async function handleAddCustom(label: string) {
    if (!onAddCustom) return;
    const ok = await runOperation(
      "add-custom",
      () => onAddCustom(label),
      t("customServices.addedCustom"),
    );
    if (ok) setSearchQuery("");
  }

  async function handleRemoveCustom(label: string) {
    if (!onRemoveCustom) return;
    await runOperation(
      `remove-custom:${label}`,
      () => onRemoveCustom(label),
      t("customServices.removedItem"),
    );
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingKey !== null || trimmedQuery.length < MIN_CUSTOM_LABEL_LENGTH) {
      return;
    }
    if (exactUnassignedCatalog) {
      await handleAddCatalog(exactUnassignedCatalog._id, true);
      return;
    }
    if (canAddCustom) {
      await handleAddCustom(trimmedQuery);
    }
  }

  return (
    <DashboardSection
      description={
        supportsCustom
          ? t("customServices.description")
          : t("customServices.catalogOnlyDescription")
      }
      title={t("nav.services")}
    >
      <SettingsFeedback feedback={feedback} />

      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#142d32]">
            {t("customServices.selectedHeading")}
          </h3>
          <span className="inline-flex min-h-6 items-center rounded-full bg-[#eef4f2] px-2.5 text-xs font-semibold text-[#29464b] tabular-nums">
            {totalCount}
          </span>
        </div>

        {totalCount === 0 ? (
          <p className="rounded-xl border border-dashed border-[#c9dcd5] bg-[#fafcfb] px-4 py-5 text-center text-sm text-[#50676b]">
            {t("emptyServices")}
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {assigned.map((row) => {
              const name = catalogLabel(row, locale);
              const category = categoryById.get(row.serviceCategoryId);
              const isRemoving = pendingKey === `remove-catalog:${row.serviceId}`;
              return (
                <li
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#dce6e3] bg-white px-3.5 py-2.5"
                  key={row.assignmentId}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CircleCheck
                      aria-hidden="true"
                      className="shrink-0 text-[#087f78]"
                      size={17}
                    />
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-[#142d32] wrap-anywhere">
                        {name}
                      </span>
                      {category ? (
                        <span className="block text-xs text-[#567176]">
                          {catalogLabel(category, locale)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    aria-label={t("settings.removeTitle", { name })}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3 text-xs font-semibold text-[#50676b] transition-colors hover:border-[#b91c1c40] hover:bg-[#fff1f1] hover:text-[#872e2e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={pendingKey !== null}
                    onClick={() => void handleRemoveCatalog(row.serviceId)}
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
                    <span className="hidden sm:inline">{t("remove")}</span>
                  </button>
                </li>
              );
            })}

            {customList.map((label) => {
              const isRemoving = pendingKey === `remove-custom:${label}`;
              return (
                <li
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#dce6e3] bg-white px-3.5 py-2.5"
                  key={`custom:${label}`}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <CircleCheck
                      aria-hidden="true"
                      className="shrink-0 text-[#087f78]"
                      size={17}
                    />
                    <span className="text-sm font-semibold text-[#142d32] wrap-anywhere">
                      {label}
                    </span>
                    <Badge className="border-[#c9dcd5] bg-[#f2f8f6] text-[#3a5d62]">
                      {t("customServices.customBadge")}
                    </Badge>
                  </div>
                  {onRemoveCustom ? (
                    <button
                      aria-label={t("settings.removeTitle", { name: label })}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3 text-xs font-semibold text-[#50676b] transition-colors hover:border-[#b91c1c40] hover:bg-[#fff1f1] hover:text-[#872e2e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-50"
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
                      <span className="hidden sm:inline">{t("remove")}</span>
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="grid gap-4 rounded-2xl border border-[#dce6e3] bg-[#f5f9f7] p-4 sm:p-5">
        <form className="grid gap-2" onSubmit={handleFormSubmit}>
          <label
            className="text-sm font-semibold text-[#29464b]"
            htmlFor={searchInputId}
          >
            {supportsCustom
              ? t("customServices.searchLabel")
              : t("customServices.searchCatalogLabel")}
          </label>
          <div className="relative">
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
                searchQuery ? "pe-10" : "",
              )}
              id={searchInputId}
              maxLength={MAX_CUSTOM_SERVICE_LENGTH + 20}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder={
                supportsCustom
                  ? t("customServices.searchPlaceholder")
                  : t("customServices.searchCatalogPlaceholder")
              }
              type="text"
              value={searchQuery}
            />
            {searchQuery ? (
              <button
                aria-label={t("customServices.clearSearch")}
                className="absolute end-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[#567176] transition-colors hover:bg-[#eaf2ef] hover:text-[#142d32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
                onClick={() => setSearchQuery("")}
                type="button"
              >
                <X aria-hidden="true" size={15} />
              </button>
            ) : null}
          </div>
        </form>

        {categories && categories.length > 0 ? (
          <div
            aria-label={t("customServices.categoryFilterLabel")}
            className="flex flex-wrap gap-1.5"
            role="group"
          >
            <button
              aria-pressed={selectedCategoryId === "all"}
              className={cn(
                "min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]",
                selectedCategoryId === "all"
                  ? "border-[#087f78] bg-[#087f78] text-white"
                  : "border-[#142d3220] bg-white text-[#29464b] hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f]",
              )}
              onClick={() => setSelectedCategoryId("all")}
              type="button"
            >
              {t("customServices.allCategories")}
            </button>
            {categories.map((category) => {
              const active = selectedCategoryId === category._id;
              return (
                <button
                  aria-pressed={active}
                  className={cn(
                    "min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]",
                    active
                      ? "border-[#087f78] bg-[#087f78] text-white"
                      : "border-[#142d3220] bg-white text-[#29464b] hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f]",
                  )}
                  key={category._id}
                  onClick={() => setSelectedCategoryId(category._id)}
                  type="button"
                >
                  {catalogLabel(category, locale)}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="grid gap-2">
          <p className="text-xs font-semibold tracking-wide text-[#567176] uppercase">
            {t("customServices.catalogHeading")}
          </p>

          {allServices === undefined ? (
            <p className="flex items-center gap-2 text-sm text-[#567176]">
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                size={15}
              />
              {t("settings.loadingOptions")}
            </p>
          ) : filteredServices.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredServices.map((service) => {
                const isAdding = pendingKey === `add-catalog:${service._id}`;
                return (
                  <button
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 py-1.5 text-start text-sm font-medium text-[#142d32] shadow-2xs transition-colors hover:border-[#087f78] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={pendingKey !== null}
                    key={service._id}
                    onClick={() => void handleAddCatalog(service._id)}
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
                      {catalogLabel(service, locale)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#567176]">
              {normalizedQuery
                ? t("customServices.noCatalogMatch")
                : t("customServices.allCatalogAdded")}
            </p>
          )}
        </div>

        {exactUnassignedCatalog &&
        !filteredServices.some(
          (service) => service._id === exactUnassignedCatalog._id,
        ) ? (
          <div>
            <button
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#087f78] bg-[#eefaf7] px-4 py-2 text-sm font-semibold text-[#09645f] transition-colors hover:bg-[#dff4ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={pendingKey !== null}
              onClick={() =>
                void handleAddCatalog(exactUnassignedCatalog._id, true)
              }
              type="button"
            >
              {pendingKey === `add-catalog:${exactUnassignedCatalog._id}` ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="shrink-0 animate-spin motion-reduce:animate-none"
                  size={15}
                />
              ) : (
                <Plus aria-hidden="true" className="shrink-0" size={15} />
              )}
              <span>{catalogLabel(exactUnassignedCatalog, locale)}</span>
            </button>
          </div>
        ) : null}

        {supportsCustom && trimmedQuery.length >= MIN_CUSTOM_LABEL_LENGTH ? (
          <div className="border-t border-[#dce6e3] pt-3">
            {alreadyAdded ? (
              <p className="text-xs font-medium text-[#567176]">
                {t("customServices.alreadyAdded")}
              </p>
            ) : isTooLong ? (
              <p className="text-xs font-medium text-[#872e2e]" role="alert">
                {t("customServices.tooLong")}
              </p>
            ) : customLimitReached ? (
              <p className="text-xs font-medium text-[#872e2e]" role="alert">
                {t("customServices.limitReached")}
              </p>
            ) : canAddCustom ? (
              <button
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#087f78] bg-white px-4 py-2 text-start text-sm font-semibold text-[#09645f] shadow-2xs transition-colors hover:bg-[#eefaf7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={pendingKey !== null}
                onClick={() => void handleAddCustom(trimmedQuery)}
                type="button"
              >
                {pendingKey === "add-custom" ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="shrink-0 animate-spin motion-reduce:animate-none"
                    size={16}
                  />
                ) : (
                  <Plus aria-hidden="true" className="shrink-0" size={16} />
                )}
                <span className="wrap-anywhere">
                  {t("customServices.addCustomButton", { name: trimmedQuery })}
                </span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </DashboardSection>
  );
}

export function ServiceSelectionForm({
  addLabel,
  excluded,
  initial,
  locale,
  onCancel,
  onChange,
  onSubmit,
  pending,
}: {
  addLabel: string;
  excluded: Id<"services">[];
  initial?: {
    serviceId: Id<"services">;
    serviceCategoryId: Id<"serviceCategories">;
    nameFr: string;
    nameAr: string;
    nameEn?: string;
  } | null;
  locale: AppLocale;
  onCancel?: () => void;
  onChange: () => void;
  onSubmit: (id: Id<"services">) => Promise<boolean>;
  pending: boolean;
}) {
  const t = useTranslations("provider");
  const services = useQuery(api.taxonomies.queries.listActiveServices, {});
  const [serviceId, setServiceId] = useState<Id<"services"> | "">(
    initial?.serviceId ?? "",
  );
  const options = (services ?? []).filter(
    ({ _id }) => _id === initial?.serviceId || !excluded.includes(_id),
  );
  const hasCurrent =
    initial?.serviceId === serviceId &&
    !options.some(({ _id }) => _id === serviceId);
  const selected = options.find(({ _id }) => _id === serviceId);
  const ready = Boolean(selected && serviceId !== initial?.serviceId);

  return (
    <form
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      aria-busy={pending}
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending || !ready || !selected) return;
        if (await onSubmit(selected._id)) setServiceId("");
      }}
    >
      <SettingsSelect
        disabled={pending}
        empty={services !== undefined && options.length === 0 && !hasCurrent}
        label={t("settings.service")}
        loading={services === undefined}
        onChange={(event) => {
          setServiceId(event.target.value as Id<"services"> | "");
          onChange();
        }}
        value={selected?._id ?? (hasCurrent ? serviceId : "")}
      >
        {hasCurrent && initial && (
          <option value={initial.serviceId}>
            {catalogLabel(initial, locale)}
          </option>
        )}
        {options.map((row) => (
          <option key={row._id} value={row._id}>
            {catalogLabel(row, locale)}
          </option>
        ))}
      </SettingsSelect>
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button
            className={secondaryButtonClassName}
            disabled={pending}
            onClick={onCancel}
            type="button"
          >
            {t("settings.cancel")}
          </button>
        )}
        <SettingsActionButton
          action={initial ? "save" : "add"}
          disabled={!ready}
          pending={pending}
          type="submit"
        >
          {initial ? t("save") : addLabel}
        </SettingsActionButton>
      </div>
    </form>
  );
}
