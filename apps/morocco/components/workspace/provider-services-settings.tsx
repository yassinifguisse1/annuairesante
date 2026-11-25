"use client";

import { useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  SettingsActionButton,
  SettingsSelect,
} from "@/components/workspace/settings-controls";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";

type ServiceAssignment = {
  assignmentId: string;
  serviceId: Id<"services">;
  serviceCategoryId: Id<"serviceCategories">;
  nameFr: string;
  nameAr: string;
  nameEn?: string;
};

export function ProviderServicesSettings<Row extends ServiceAssignment>({
  assigned,
  locale,
  onAdd,
  onEdit,
  onRemove,
}: {
  assigned: Row[];
  locale: AppLocale;
  onAdd: (serviceId: Id<"services">) => Promise<unknown>;
  onEdit: (row: Row, serviceId: Id<"services">) => Promise<unknown>;
  onRemove: (serviceId: Id<"services">) => Promise<unknown>;
}) {
  const t = useTranslations("provider");
  return (
    <DashboardSection title={t("nav.services")}>
      <SettingsDataTable
        addLabel={t("addService")}
        columns={[
          {
            id: "service",
            header: t("settings.service"),
            cell: ({ row }) => (
              <span className="font-semibold wrap-anywhere">
                {catalogLabel(row.original, locale)}
              </span>
            ),
          },
        ]}
        empty={t("emptyServices")}
        label={t("nav.services")}
        onAdd={onAdd}
        onEdit={onEdit}
        onRemove={({ serviceId }) => onRemove(serviceId)}
        renderEditor={({ row, ...props }) => (
          <ServiceSelectionForm
            addLabel={t("addService")}
            excluded={assigned.map(({ serviceId }) => serviceId)}
            initial={row}
            locale={locale}
            {...props}
          />
        )}
        rowId={({ assignmentId }) => assignmentId}
        rowName={(row) => catalogLabel(row, locale)}
        rows={assigned}
      />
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
  const categories = useQuery(
    api.taxonomies.queries.listActiveServiceCategories,
    {},
  );
  const [categoryId, setCategoryId] = useState<Id<"serviceCategories"> | "">(
    initial?.serviceCategoryId ?? "",
  );
  const [serviceId, setServiceId] = useState<Id<"services"> | "">(
    initial?.serviceId ?? "",
  );
  const services = useQuery(
    api.taxonomies.queries.listServicesByCategory,
    categoryId
      ? {
          serviceCategoryId: categoryId,
          paginationOpts: { numItems: 64, cursor: null },
        }
      : "skip",
  );
  const options = (services?.page ?? []).filter(
    ({ _id }) => _id === initial?.serviceId || !excluded.includes(_id),
  );
  const hasCurrent =
    initial?.serviceCategoryId === categoryId &&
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
      <div className="grid items-end gap-3 sm:grid-cols-2">
        <SettingsSelect
          disabled={pending}
          empty={categories?.length === 0}
          label={t("serviceCategory")}
          loading={categories === undefined}
          onChange={(event) => {
            setCategoryId(event.target.value as Id<"serviceCategories"> | "");
            setServiceId("");
            onChange();
          }}
          value={categoryId}
        >
          {categories?.map((category) => (
            <option key={category._id} value={category._id}>
              {catalogLabel(category, locale)}
            </option>
          ))}
        </SettingsSelect>
        <SettingsSelect
          disabled={pending || !categoryId}
          empty={services !== undefined && options.length === 0 && !hasCurrent}
          label={t("settings.service")}
          loading={Boolean(categoryId) && services === undefined}
          onChange={(event) => {
            setServiceId(event.target.value as Id<"services"> | "");
            onChange();
          }}
          placeholder={
            !categoryId ? t("settings.chooseCategoryFirst") : undefined
          }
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
      </div>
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
