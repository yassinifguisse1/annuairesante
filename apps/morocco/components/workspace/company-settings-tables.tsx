"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { ContactSettings } from "@/components/workspace/contact-method-form";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  LocationAddressForm,
  type Address,
} from "@/components/workspace/location-address-form";
import { ProviderCoverageSettings } from "@/components/workspace/provider-coverage-settings";
import { ProviderServicesSettings } from "@/components/workspace/provider-services-settings";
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

export type CompanyWorkspace = NonNullable<
  FunctionReturnType<typeof api.companies.selfService.getCompanyWorkspaceBySlug>
>;
type ListingProps = { workspace: CompanyWorkspace; locale: AppLocale };
type Category = CompanyWorkspace["categories"][number];
type Equipment = CompanyWorkspace["equipment"][number];
type Branch = CompanyWorkspace["branches"][number];

const PRIMARY_CLASS = "w-fit border-[#bddfd5] bg-[#edf8f4] text-[#126044]";

type CategoryDraft = {
  companyCategoryId: Id<"companyCategories">;
  isPrimary: boolean;
};

export function CompanyCategoriesSettings({ workspace, locale }: ListingProps) {
  const t = useTranslations("provider");
  const add = useMutation(api.companies.relations.assignCompanyCategory);
  const edit = useMutation(
    api.companies.relations.updateCompanyCategoryAssignment,
  );
  const remove = useMutation(api.companies.relations.removeCompanyCategory);
  const companyId = workspace.managed._id;

  return (
    <DashboardSection title={t("nav.categories")}>
      <SettingsDataTable
        addLabel={t("addCategory")}
        columns={[
          {
            id: "category",
            header: t("settings.category"),
            cell: ({ row: { original } }) => (
              <div className="grid gap-1">
                <span className="font-semibold wrap-anywhere">
                  {catalogLabel(original, locale)}
                </span>
                {original.isPrimary && (
                  <Badge className={PRIMARY_CLASS}>{t("isPrimary")}</Badge>
                )}
              </div>
            ),
          },
        ]}
        empty={t("emptyCategories")}
        label={t("nav.categories")}
        onAdd={(draft: CategoryDraft) => add({ companyId, ...draft })}
        onEdit={(row, draft) =>
          edit({
            companyId,
            assignmentId: row.assignmentId,
            expectedUpdatedAt: row.updatedAt,
            ...draft,
          })
        }
        onRemove={({ companyCategoryId }) =>
          remove({ companyId, companyCategoryId })
        }
        renderEditor={({ row, ...props }) => (
          <CategorySelectionForm
            assigned={workspace.categories}
            initial={row}
            locale={locale}
            typeVerified={workspace.managed.verificationStatus === "company_verified"}
            {...props}
          />
        )}
        rowId={({ assignmentId }) => assignmentId}
        rowName={(row) => catalogLabel(row, locale)}
        rows={workspace.categories}
      />
    </DashboardSection>
  );
}

function CategorySelectionForm({
  assigned,
  initial,
  locale,
  onCancel,
  onChange,
  onSubmit,
  pending,
  typeVerified,
}: {
  assigned: Category[];
  initial: Category | null;
  locale: AppLocale;
  onCancel: () => void;
  onChange: () => void;
  onSubmit: (draft: CategoryDraft) => Promise<boolean>;
  pending: boolean;
  typeVerified: boolean;
}) {
  const t = useTranslations("provider");
  const categories = useQuery(
    api.taxonomies.queries.listActiveCompanyCategories,
    {},
  );
  const [categoryId, setCategoryId] = useState<Id<"companyCategories"> | "">(
    initial?.companyCategoryId ?? "",
  );
  const [isPrimary, setIsPrimary] = useState(
    initial?.isPrimary ?? assigned.length === 0,
  );
  const options = categories?.filter(
    ({ _id }) =>
      _id === initial?.companyCategoryId ||
      !assigned.some(({ companyCategoryId }) => companyCategoryId === _id),
  );
  const selected = options?.find(({ _id }) => _id === categoryId);
  const ready = Boolean(
    selected &&
    (categoryId !== initial?.companyCategoryId ||
      isPrimary !== initial.isPrimary),
  );
  // A different primary Company Category lowers `company_verified` (B4).
  const primaryChanges = initial
    ? isPrimary !== initial.isPrimary || (isPrimary && categoryId !== initial.companyCategoryId)
    : isPrimary;

  return (
    <form
      aria-busy={pending}
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      onChange={onChange}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!pending && ready && selected)
          await onSubmit({ companyCategoryId: selected._id, isPrimary });
      }}
    >
      <SettingsSelect
        disabled={pending}
        empty={options?.length === 0 && !initial}
        label={t("settings.category")}
        loading={categories === undefined}
        onChange={(event) =>
          setCategoryId(event.target.value as Id<"companyCategories"> | "")
        }
        value={categoryId}
      >
        {initial &&
          !options?.some(({ _id }) => _id === initial.companyCategoryId) && (
            <option value={initial.companyCategoryId}>
              {catalogLabel(initial, locale)}
            </option>
          )}
        {options?.map((row) => (
          <option key={row._id} value={row._id}>
            {catalogLabel(row, locale)}
          </option>
        ))}
      </SettingsSelect>
      <label className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]">
        <input
          checked={isPrimary}
          disabled={pending}
          onChange={(event) => setIsPrimary(event.target.checked)}
          type="checkbox"
        />
        {t("isPrimary")}
      </label>
      {typeVerified && primaryChanges && (
        <p className="rounded-lg border border-[#e7c98f] bg-[#fff8ea] p-2.5 text-sm text-[#5b3d0f]" role="alert">
          {t("listingControl.primaryCategoryWarning")}
        </p>
      )}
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
          action={initial ? "save" : "add"}
          disabled={!ready}
          pending={pending}
          type="submit"
        >
          {t(initial ? "save" : "addCategory")}
        </SettingsActionButton>
      </div>
    </form>
  );
}

export function CompanyServicesSettings({ workspace, locale }: ListingProps) {
  const add = useMutation(api.companies.relations.assignCompanyService);
  const edit = useMutation(
    api.companies.relations.updateCompanyServiceAssignment,
  );
  const remove = useMutation(api.companies.relations.removeCompanyService);
  const companyId = workspace.managed._id;
  return (
    <ProviderServicesSettings
      assigned={workspace.services}
      locale={locale}
      onAdd={(serviceId) => add({ companyId, serviceId })}
      onEdit={(row, serviceId) =>
        edit({
          companyId,
          assignmentId: row.assignmentId,
          expectedServiceId: row.serviceId,
          serviceId,
        })
      }
      onRemove={(serviceId) => remove({ companyId, serviceId })}
    />
  );
}

const CAPABILITIES = [
  "offersSale",
  "offersRental",
  "offersDelivery",
  "offersInstallation",
  "offersMaintenance",
] as const;
type Capabilities = Record<(typeof CAPABILITIES)[number], boolean>;
type EquipmentDraft = {
  equipmentTypeId: Id<"equipmentTypes">;
  capabilities: Capabilities;
};

export function CompanyEquipmentSettings({ workspace, locale }: ListingProps) {
  const t = useTranslations("provider");
  const add = useMutation(api.companies.equipment.upsertCompanyEquipment);
  const edit = useMutation(api.companies.equipment.updateCompanyEquipment);
  const remove = useMutation(api.companies.equipment.archiveCompanyEquipment);
  const companyId = workspace.managed._id;
  const capabilities = (row: Equipment) =>
    CAPABILITIES.filter((key) => row[key])
      .map((key) => t(`capability.${key}`))
      .join(" · ");

  return (
    <DashboardSection title={t("nav.equipment")}>
      <SettingsDataTable
        addLabel={t("addEquipment")}
        columnClasses={{ capabilities: "hidden sm:table-cell" }}
        columns={[
          {
            id: "equipment",
            header: t("equipmentType"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere">
                  {catalogLabel(row.original, locale)}
                </p>
                <p className="mt-1 text-xs text-[#50676b] sm:hidden">
                  {capabilities(row.original)}
                </p>
              </div>
            ),
          },
          {
            id: "capabilities",
            header: t("settings.equipmentCapabilities"),
            cell: ({ row }) => capabilities(row.original),
          },
        ]}
        empty={t("emptyEquipment")}
        label={t("nav.equipment")}
        onAdd={({ equipmentTypeId, capabilities }: EquipmentDraft) =>
          add({ companyId, equipmentTypeId, createOnly: true, ...capabilities })
        }
        onEdit={(row, draft) =>
          edit({
            companyId,
            equipmentId: row.equipmentId,
            expectedUpdatedAt: row.updatedAt,
            ...draft,
          })
        }
        onRemove={({ equipmentTypeId }) =>
          remove({ companyId, equipmentTypeId })
        }
        renderEditor={({ row, ...props }) => (
          <EquipmentSelectionForm
            assigned={workspace.equipment}
            initial={row}
            locale={locale}
            {...props}
          />
        )}
        rowId={({ equipmentId }) => equipmentId}
        rowName={(row) => catalogLabel(row, locale)}
        rows={workspace.equipment}
      />
    </DashboardSection>
  );
}

function EquipmentSelectionForm({
  assigned,
  initial,
  locale,
  onCancel,
  onChange,
  onSubmit,
  pending,
}: {
  assigned: Equipment[];
  initial: Equipment | null;
  locale: AppLocale;
  onCancel: () => void;
  onChange: () => void;
  onSubmit: (draft: EquipmentDraft) => Promise<boolean>;
  pending: boolean;
}) {
  const t = useTranslations("provider");
  const categories = useQuery(
    api.taxonomies.queries.listActiveEquipmentCategories,
    {},
  );
  const [categoryId, setCategoryId] = useState<Id<"equipmentCategories"> | "">(
    initial?.equipmentCategoryId ?? "",
  );
  const [typeId, setTypeId] = useState<Id<"equipmentTypes"> | "">(
    initial?.equipmentTypeId ?? "",
  );
  const [capabilities, setCapabilities] = useState<Capabilities>(() => ({
    offersSale: initial?.offersSale ?? true,
    offersRental: initial?.offersRental ?? false,
    offersDelivery: initial?.offersDelivery ?? false,
    offersInstallation: initial?.offersInstallation ?? false,
    offersMaintenance: initial?.offersMaintenance ?? false,
  }));
  const types = useQuery(
    api.taxonomies.queries.listEquipmentTypesByCategory,
    categoryId
      ? {
          equipmentCategoryId: categoryId,
          paginationOpts: { numItems: 64, cursor: null },
        }
      : "skip",
  );
  const options = (types?.page ?? []).filter(
    ({ _id }) =>
      _id === initial?.equipmentTypeId ||
      !assigned.some(({ equipmentTypeId }) => equipmentTypeId === _id),
  );
  const current =
    initial?.equipmentCategoryId === categoryId &&
    initial?.equipmentTypeId === typeId;
  const selected =
    options.find(({ _id }) => _id === typeId)?._id ??
    (current ? initial.equipmentTypeId : undefined);
  const ready = Boolean(
    selected &&
    CAPABILITIES.some((key) => capabilities[key]) &&
    (!initial ||
      selected !== initial.equipmentTypeId ||
      CAPABILITIES.some((key) => initial[key] !== capabilities[key])),
  );

  return (
    <form
      aria-busy={pending}
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      onChange={onChange}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!pending && ready && selected)
          await onSubmit({ equipmentTypeId: selected, capabilities });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SettingsSelect
          disabled={pending}
          empty={categories?.length === 0}
          label={t("equipmentCategory")}
          loading={categories === undefined}
          onChange={(event) => {
            setCategoryId(event.target.value as Id<"equipmentCategories"> | "");
            setTypeId("");
          }}
          value={categoryId}
        >
          {categories?.map((row) => (
            <option key={row._id} value={row._id}>
              {catalogLabel(row, locale)}
            </option>
          ))}
        </SettingsSelect>
        <SettingsSelect
          disabled={pending || !categoryId}
          empty={types !== undefined && options.length === 0 && !current}
          label={t("equipmentType")}
          loading={Boolean(categoryId) && types === undefined}
          onChange={(event) =>
            setTypeId(event.target.value as Id<"equipmentTypes"> | "")
          }
          placeholder={
            !categoryId ? t("settings.chooseCategoryFirst") : undefined
          }
          value={selected ?? ""}
        >
          {current && !options.some(({ _id }) => _id === typeId) && (
            <option value={initial.equipmentTypeId}>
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
      <fieldset className="min-w-0" disabled={pending}>
        <legend className="mb-1 text-sm font-semibold text-[#29464b]">
          {t("settings.equipmentCapabilities")}
        </legend>
        <div className="flex flex-wrap gap-x-4">
          {CAPABILITIES.map((key) => (
            <label
              className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]"
              key={key}
            >
              <input
                checked={capabilities[key]}
                onChange={(event) =>
                  setCapabilities({
                    ...capabilities,
                    [key]: event.target.checked,
                  })
                }
                type="checkbox"
              />
              {t(`capability.${key}`)}
            </label>
          ))}
        </div>
      </fieldset>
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
          action={initial ? "save" : "add"}
          disabled={!ready}
          pending={pending}
          type="submit"
        >
          {t(initial ? "save" : "addEquipment")}
        </SettingsActionButton>
      </div>
    </form>
  );
}

type BranchDraft = {
  address: Address;
  addressChanged: boolean;
  branchLabel: string;
  isPrimary: boolean;
  isPublic: boolean;
};

export function CompanyBranchesSettings({ workspace, locale }: ListingProps) {
  const t = useTranslations("provider");
  const add = useMutation(api.companies.selfService.createMyCompanyBranch);
  const edit = useMutation(api.companies.selfService.updateMyCompanyBranch);
  const remove = useMutation(api.companies.selfService.archiveMyCompanyBranch);
  const [openContacts, setOpenContacts] =
    useState<Id<"companyBranches"> | null>(null);
  const companyId = workspace.managed._id;
  const rowName = (row: Branch) => row.branchLabel ?? row.addressLine1;

  return (
    <DashboardSection
      description={t("companyLocationsHelp")}
      title={t("nav.branches")}
    >
      <SettingsDataTable
        addLabel={t("addBranch")}
        columnClasses={{ city: "hidden sm:table-cell" }}
        columns={[
          {
            id: "branch",
            header: t("settings.branch"),
            cell: ({ row: { original } }) => {
              const expanded = openContacts === original._id;
              return (
                <div className="grid min-w-0 gap-1">
                  <p className="font-semibold wrap-anywhere">
                    <bdi>{rowName(original)}</bdi>
                  </p>
                  {original.branchLabel && (
                    <p className="text-sm wrap-anywhere text-[#50676b]">
                      <bdi>{original.addressLine1}</bdi>
                    </p>
                  )}
                  {original.addressLine2 && (
                    <p className="text-xs wrap-anywhere text-[#50676b]">
                      <bdi>{original.addressLine2}</bdi>
                    </p>
                  )}
                  <p className="text-xs text-[#50676b] sm:hidden">
                    {catalogLabel(original.city, locale)}
                    {original.postalCode && (
                      <>
                        {" "}
                        · <bdi>{original.postalCode}</bdi>
                      </>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {original.isPrimary && (
                      <Badge className={PRIMARY_CLASS}>{t("isPrimary")}</Badge>
                    )}
                    <Badge className="border-[#dce6e3] bg-[#f4f8f7] text-[#345459]">
                      {t(original.isPublic ? "isPublic" : "isPrivate")}
                    </Badge>
                    {original.status === "inactive" && (
                      <Badge className="border-[#e0ddd7] bg-[#f8f6f2] text-[#64594d]">
                        {t("settings.inactiveBranch")}
                      </Badge>
                    )}
                  </div>
                  <button
                    aria-expanded={expanded}
                    aria-label={t("settings.branchContactsFor", {
                      name: rowName(original),
                    })}
                    className={`${workspaceTableActionClass} w-fit px-2`}
                    onClick={() =>
                      setOpenContacts(expanded ? null : original._id)
                    }
                    type="button"
                  >
                    {t("branchContacts")}
                  </button>
                </div>
              );
            },
          },
          {
            id: "city",
            header: t("city"),
            cell: ({ row: { original } }) => (
              <div className="grid gap-1">
                <span>{catalogLabel(original.city, locale)}</span>
                {original.postalCode && (
                  <bdi className="text-xs text-[#50676b]">
                    {original.postalCode}
                  </bdi>
                )}
              </div>
            ),
          },
        ]}
        empty={t("emptyBranches")}
        label={t("nav.branches")}
        onAdd={({ address, branchLabel, isPrimary, isPublic }: BranchDraft) =>
          add({
            companyId,
            ...address,
            ...(branchLabel ? { branchLabel } : {}),
            isPrimary,
            isPublic,
          })
        }
        onEdit={(
          row,
          { address, addressChanged, branchLabel, isPrimary, isPublic },
        ) =>
          edit({
            companyId,
            branchId: row._id,
            expectedUpdatedAt: row.updatedAt,
            branchLabel: branchLabel || null,
            isPrimary,
            isPublic,
            ...(addressChanged
              ? {
                  address: {
                    ...address,
                    expectedLocationId: row.locationId,
                    expectedUpdatedAt: row.addressUpdatedAt,
                  },
                }
              : {}),
          })
        }
        onRemove={({ _id }) => remove({ companyId, branchId: _id })}
        renderDetails={(row) =>
          row._id === openContacts ? (
            <BranchContacts branch={row} companyId={companyId} />
          ) : null
        }
        renderEditor={({ row, ...props }) => (
          <BranchEditor
            firstBranch={workspace.branches.length === 0}
            initial={row}
            {...props}
          />
        )}
        rowId={({ _id }) => _id}
        rowName={rowName}
        rows={workspace.branches}
      />
    </DashboardSection>
  );
}

function BranchEditor({
  firstBranch,
  initial,
  onCancel,
  onChange,
  onSubmit,
  pending,
}: {
  firstBranch: boolean;
  initial: Branch | null;
  onCancel: () => void;
  onChange: () => void;
  onSubmit: (draft: BranchDraft) => Promise<boolean>;
  pending: boolean;
}) {
  const t = useTranslations("provider");
  const [branchLabel, setBranchLabel] = useState(initial?.branchLabel ?? "");
  const [isPrimary, setIsPrimary] = useState(initial?.isPrimary ?? firstBranch);
  const [isPublic, setIsPublic] = useState(initial?.isPublic ?? true);

  return (
    <LocationAddressForm
      {...(initial ? { initial } : {})}
      additionalChanges={Boolean(
        initial &&
        (branchLabel.trim() !== (initial.branchLabel ?? "") ||
          isPrimary !== initial.isPrimary ||
          isPublic !== initial.isPublic),
      )}
      embedded
      onCancel={onCancel}
      onChange={onChange}
      onSubmit={(address, addressChanged) =>
        onSubmit({
          address,
          addressChanged,
          branchLabel: branchLabel.trim(),
          isPrimary,
          isPublic,
        })
      }
      pending={pending}
      submitLabel={t(initial ? "save" : "addBranch")}
    >
      <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
        {t("branchLabel")}
        <input
          className={fieldClassName}
          dir="auto"
          maxLength={160}
          onChange={(event) => setBranchLabel(event.target.value)}
          value={branchLabel}
        />
      </label>
      <div className="flex flex-wrap gap-x-5">
        <label className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]">
          <input
            checked={isPublic}
            onChange={(event) => setIsPublic(event.target.checked)}
            type="checkbox"
          />
          {t("settings.showPublic")}
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]">
          <input
            checked={isPrimary}
            disabled={initial?.status === "inactive"}
            onChange={(event) => setIsPrimary(event.target.checked)}
            type="checkbox"
          />
          {t("isPrimary")}
        </label>
      </div>
    </LocationAddressForm>
  );
}

function BranchContacts({
  branch,
  companyId,
}: {
  branch: Branch;
  companyId: Id<"companies">;
}) {
  const t = useTranslations("provider");
  const add = useMutation(api.companies.contacts.addBranchContactMethod);
  const edit = useMutation(api.companies.contacts.updateBranchContactMethod);
  const remove = useMutation(api.companies.contacts.archiveBranchContactMethod);
  const branchId = branch._id;

  return (
    <ContactSettings
      contacts={branch.contactMethods}
      label={t("branchContacts")}
      onAdd={(draft) => add({ branchId, companyId, ...draft })}
      onEdit={(contactMethodId, draft) =>
        edit({ branchId, companyId, contactMethodId, ...draft })
      }
      onRemove={(contactMethodId) =>
        remove({ branchId, companyId, contactMethodId })
      }
    />
  );
}

export function CompanyCoverageSettings({ workspace, locale }: ListingProps) {
  const add = useMutation(api.companies.coverage.addCompanyServiceArea);
  const edit = useMutation(api.companies.coverage.updateCompanyServiceArea);
  const remove = useMutation(api.companies.coverage.archiveCompanyServiceArea);
  const companyId = workspace.managed._id;
  return (
    <ProviderCoverageSettings
      kind="company"
      areas={workspace.serviceAreas}
      locale={locale}
      onAdd={(selection) => add({ companyId, ...selection })}
      onEdit={(row, selection) =>
        edit({
          companyId,
          serviceAreaId: row.serviceAreaId,
          expectedUpdatedAt: row.updatedAt,
          ...selection,
        })
      }
      onRemove={(serviceAreaId) => remove({ companyId, serviceAreaId })}
    />
  );
}

export function CompanyContactsSettings({
  workspace,
}: {
  workspace: CompanyWorkspace;
}) {
  const t = useTranslations("provider");
  const add = useMutation(api.companies.contacts.addCompanyContactMethod);
  const edit = useMutation(api.companies.contacts.updateCompanyContactMethod);
  const remove = useMutation(
    api.companies.contacts.archiveCompanyContactMethod,
  );
  const companyId = workspace.managed._id;
  return (
    <DashboardSection
      title={t("nav.contacts")}
      description={t("companyContactsHelp")}
    >
      <ContactSettings
        contacts={workspace.contactMethods}
        onAdd={(draft) => add({ companyId, ...draft })}
        onEdit={(contactMethodId, draft) =>
          edit({ companyId, contactMethodId, ...draft })
        }
        onRemove={(contactMethodId) => remove({ companyId, contactMethodId })}
      />
    </DashboardSection>
  );
}
