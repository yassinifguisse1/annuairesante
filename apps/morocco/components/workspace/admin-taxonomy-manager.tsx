"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useState, type ReactNode } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { TaxonomyRowsSkeleton, TaxonomySectionSkeleton, TaxonomyUsageSkeleton } from "@/components/loading/admin-skeletons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CatalogDialog,
  CatalogFilters,
  CatalogStatusBadge,
  type CatalogField,
  type CatalogStatus,
  type CatalogStatusFilter,
} from "@/components/workspace/admin-catalog-ui";
import { AdminPageHeading, AdminQueueEmpty } from "@/components/workspace/admin-review-ui";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { taxonomySections, type TaxonomySection } from "@/domain/taxonomy-admin";
import { formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const taxonomy = api.taxonomies;
const REGISTRATION_CHOICES = {
  none: [],
  inpe: ["inpe"],
  ordreNumber: ["ordreNumber"],
  both: ["inpe", "ordreNumber"],
} as const satisfies Record<string, readonly ("inpe" | "ordreNumber")[]>;
type RegistrationChoice = keyof typeof REGISTRATION_CHOICES;

function registrationChoice(keys: readonly string[] | undefined): RegistrationChoice {
  const inpe = keys?.includes("inpe") ?? false;
  const ordre = keys?.includes("ordreNumber") ?? false;
  return inpe && ordre ? "both" : inpe ? "inpe" : ordre ? "ordreNumber" : "none";
}

function registrationNumbers(value: string | undefined) {
  const choice = (value ?? "none") as RegistrationChoice;
  return [...(REGISTRATION_CHOICES[choice] ?? REGISTRATION_CHOICES.none)];
}
const PAGE_SIZE = 30;
const STATUS_OPTIONS = ["active", "inactive"] as const;
type CommonTranslations = ReturnType<typeof useTranslations<"adminConfiguration.common">>;
type Section = Exclude<TaxonomySection, "professionSpecialties">;
type TaxonomyRow = FunctionReturnType<typeof taxonomy.queries.listAdminTaxonomies>["page"][number];
type UsageEntry = FunctionArgs<typeof taxonomy.queries.getAdminTaxonomyUsage>["entry"];
type Labels = Pick<TaxonomyRow, "nameEn" | "nameAr" | "nameFr" | "slug">;

function localizedName(record: Labels, locale: AppLocale) {
  return locale === "ar" ? record.nameAr : locale === "en" ? record.nameEn ?? record.slug : record.nameFr;
}

function commonFields(t: CommonTranslations): CatalogField[] {
  return [
    { name: "nameFr", label: t("nameFr"), required: true, dir: "ltr", maxLength: 160 },
    { name: "nameAr", label: t("nameAr"), required: true, dir: "rtl", maxLength: 160 },
    { name: "nameEn", label: t("nameEn"), required: true, dir: "ltr", maxLength: 160 },
    { name: "sortOrder", label: t("sortOrder"), type: "number", dir: "ltr" },
    { name: "status", label: t("status"), required: true, type: "select", options: STATUS_OPTIONS.map((value) => ({ value, label: t(`statuses.${value}`) })) },
  ];
}

function identityFields(t: CommonTranslations, readOnly = false): CatalogField[] {
  return [
    { name: "key", label: t("key"), required: true, dir: "ltr", maxLength: 96, readOnly },
    { name: "slug", label: t("slug"), required: true, dir: "ltr", maxLength: 96, readOnly },
  ];
}

function useTaxonomyError() {
  const t = useTranslations("adminConfiguration.taxonomies.errors");
  return (error: unknown): string | undefined => {
    const code = getConvexErrorCode(error);
    if (!code) return;
    if (code.startsWith("ACTIVE_")) return t("used");
    if (code.startsWith("DUPLICATE_")) return t("duplicate");
    if (code.includes("_PARENT")) return t("parent");
    if (code === "PROTECTED_PUBLIC_TAXONOMY" || code === "REFERENCED_TAXONOMY") return t("public");
    if (code === "INVALID_TAXONOMY_KEY" || code === "INVALID_TAXONOMY_SLUG") return t("identity");
    if (code === "INVALID_TAXONOMY_NAME") return t("labels");
    if (code === "INVALID_TAXONOMY_SORT_ORDER") return t("sort");
    if (code === "TAXONOMY_CHANGED") return t("stale");
  };
}

export function AdminTaxonomyManager({ section }: { section: TaxonomySection }) {
  const t = useTranslations("adminConfiguration.taxonomies");
  const denied = useTranslations("workspace.admin");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  return (
    <div className="grid min-w-0 gap-5">
      <AdminPageHeading title={t("title")} description={t("description")} />
      <nav aria-label={t("sections")} className="flex flex-wrap gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1">
        {taxonomySections.map((key) => (
          <Link
            aria-current={section === key ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 min-w-0 items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]",
              section === key ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70",
            )}
            href={{ pathname: pathnames.workspaceAdminTaxonomies, query: { section: key } }}
            key={key}
            scroll={false}
          >
            {t(key)}
          </Link>
        ))}
      </nav>
      {isLoading || isSigningOut ? <TaxonomySectionSkeleton compatibility={section === "professionSpecialties"} /> : !isAuthenticated ? <p role="alert">{denied("deniedDescription")}</p> :
        section === "professionSpecialties" ? <CompatibilityList /> : <TaxonomyList key={section} section={section} />}
    </div>
  );
}

function useTaxonomyMutations(section: Section) {
  const createProfession = useMutation(taxonomy.mutations.createProfession);
  const createSpecialty = useMutation(taxonomy.mutations.createSpecialty);
  const createCompanyCategory = useMutation(taxonomy.mutations.createCompanyCategory);
  const createServiceCategory = useMutation(taxonomy.mutations.createServiceCategory);
  const createService = useMutation(taxonomy.mutations.createService);
  const createEquipmentCategory = useMutation(taxonomy.mutations.createEquipmentCategory);
  const createEquipmentType = useMutation(taxonomy.mutations.createEquipmentType);
  const updateProfession = useMutation(taxonomy.mutations.updateProfession);
  const updateSpecialty = useMutation(taxonomy.mutations.updateSpecialty);
  const updateCompanyCategory = useMutation(taxonomy.mutations.updateCompanyCategory);
  const updateServiceCategory = useMutation(taxonomy.mutations.updateServiceCategory);
  const updateService = useMutation(taxonomy.mutations.updateService);
  const updateEquipmentCategory = useMutation(taxonomy.mutations.updateEquipmentCategory);
  const updateEquipmentType = useMutation(taxonomy.mutations.updateEquipmentType);

  function fields(values: Record<string, string>) {
    return {
      nameFr: values.nameFr ?? "",
      nameAr: values.nameAr ?? "",
      nameEn: values.nameEn ?? "",
      status: values.status === "inactive" ? "inactive" as const : "active" as const,
    };
  }

  function create(values: Record<string, string>) {
    const record = {
      ...fields(values),
      key: values.key ?? "",
      slug: values.slug ?? "",
      ...(values.sortOrder?.trim() ? { sortOrder: Number(values.sortOrder) } : {}),
    };
    switch (section) {
      case "professions": return createProfession({ ...record, registrationNumbers: registrationNumbers(values.registrationNumbers) });
      case "specialties": return createSpecialty(record);
      case "companyCategories": return createCompanyCategory(record);
      case "serviceCategories": return createServiceCategory(record);
      case "services": return createService({ ...record, serviceCategoryId: values.parent as Id<"serviceCategories"> });
      case "equipmentCategories": return createEquipmentCategory(record);
      case "equipmentTypes": return createEquipmentType({ ...record, equipmentCategoryId: values.parent as Id<"equipmentCategories"> });
    }
  }

  function update(id: TaxonomyRow["id"], values: Record<string, string>) {
    const record = {
      ...fields(values),
      expectedUpdatedAt: Number(values.revision),
      sortOrder: values.sortOrder?.trim() ? Number(values.sortOrder) : null,
    };
    switch (section) {
      case "professions": return updateProfession({ ...record, professionId: id as Id<"professions">, registrationNumbers: registrationNumbers(values.registrationNumbers) });
      case "specialties": return updateSpecialty({ ...record, specialtyId: id as Id<"specialties"> });
      case "companyCategories": return updateCompanyCategory({ ...record, companyCategoryId: id as Id<"companyCategories"> });
      case "serviceCategories": return updateServiceCategory({ ...record, serviceCategoryId: id as Id<"serviceCategories"> });
      case "services": return updateService({ ...record, serviceId: id as Id<"services"> });
      case "equipmentCategories": return updateEquipmentCategory({ ...record, equipmentCategoryId: id as Id<"equipmentCategories"> });
      case "equipmentTypes": return updateEquipmentType({ ...record, equipmentTypeId: id as Id<"equipmentTypes"> });
    }
  }

  return { create, update };
}

function TaxonomyList({ section }: { section: Section }) {
  const t = useTranslations("adminConfiguration.taxonomies");
  const common = useTranslations("adminConfiguration.common");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CatalogStatusFilter>("");
  const rows = usePaginatedQuery(taxonomy.queries.listAdminTaxonomies, {
    kind: section,
    term: useDeferredValue(search),
    ...(status ? { status } : {}),
  }, { initialNumItems: PAGE_SIZE });
  const describeError = useTaxonomyError();
  const { create, update } = useTaxonomyMutations(section);
  const serviceCategories = useQuery(taxonomy.queries.listActiveServiceCategories, section === "services" ? {} : "skip");
  const equipmentCategories = useQuery(taxonomy.queries.listActiveEquipmentCategories, section === "equipmentTypes" ? {} : "skip");
  const parentLabel = section === "services" ? t("serviceCategory") : section === "equipmentTypes" ? t("equipmentCategory") : null;
  const parentOptions = section === "services" ? serviceCategories : equipmentCategories;
  const baseFields = commonFields(common);
  if (section === "professions") {
    baseFields.push({
      name: "registrationNumbers",
      label: t("registrationNumbers"),
      type: "select",
      required: true,
      options: (Object.keys(REGISTRATION_CHOICES) as RegistrationChoice[]).map((value) => ({
        value,
        label: t(`registrationChoices.${value}`),
      })),
    });
  }
  const creationFields = [...identityFields(common), ...baseFields];
  if (parentLabel) {
    creationFields.unshift({
      name: "parent",
      label: parentLabel,
      type: "select",
      required: true,
      options: parentOptions?.map((parent) => ({ value: parent._id, label: localizedName(parent, locale) })) ?? [],
    });
  }
  return (
    <>
      <CatalogFilters search={search} status={status} onSearchChange={setSearch} onStatusChange={setStatus}>
        <CatalogDialog
          disabled={Boolean(parentLabel && !parentOptions?.length)}
          label={common("add")}
          title={t("createTitle")}
          submitLabel={common("create")}
          fields={creationFields}
          initialValues={{ status: "active", ...(section === "professions" ? { registrationNumbers: "none" } : {}) }}
          description={common("stableIdentity")}
          describeError={describeError}
          onSubmit={create}
        />
      </CatalogFilters>
      <CatalogResults count={rows.results.length} status={rows.status} onMore={rows.loadMore}>
        {rows.results.map((row) => {
          const name = localizedName(row, locale);
          const parent = row.parent ? localizedName(row.parent, locale) : "";
          const editFields = [...identityFields(common, true), ...baseFields];
          if (parentLabel) editFields.unshift({ name: "parent", label: parentLabel, readOnly: true, dir: "auto" });
          return (
            <CatalogRow
              entry={{ kind: section, id: row.id } as UsageEntry}
              key={row.id}
              name={name}
              status={row.status}
              subtitle={parent}
              meta={row.slug}
              edit={row.status === "archived" ? undefined : (
                <CatalogDialog
                  label={common("edit")}
                  triggerAriaLabel={common("editRecord", { name })}
                  title={t("editTitle")}
                  submitLabel={common("save")}
                  fields={editFields}
                  mode="edit"
                  describeError={describeError}
                  initialValues={{
                    key: row.key,
                    slug: row.slug,
                    nameFr: row.nameFr,
                    nameAr: row.nameAr,
                    nameEn: row.nameEn ?? "",
                    status: row.status,
                    sortOrder: row.sortOrder === undefined ? "" : String(row.sortOrder),
                    parent,
                    revision: String(row.updatedAt),
                    registrationNumbers: registrationChoice(row.registrationNumbers),
                  }}
                  onSubmit={(values) => update(row.id, values)}
                />
              )}
            />
          );
        })}
      </CatalogResults>
    </>
  );
}

function CompatibilityList() {
  const t = useTranslations("adminConfiguration.taxonomies");
  const common = useTranslations("adminConfiguration.common");
  const locale = useLocale();
  const [choice, setChoice] = useState<Id<"professions">>();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CatalogStatusFilter>("");
  const term = useDeferredValue(search);
  const describeError = useTaxonomyError();
  const professions = usePaginatedQuery(taxonomy.queries.listAdminTaxonomies, { kind: "professions", term: "" }, { initialNumItems: PAGE_SIZE });
  const firstProfession = professions.results[0];
  const professionId = choice ?? firstProfession?.id as Id<"professions"> | undefined;
  const profession = professions.results.find((record) => record.id === professionId);
  const specialties = useQuery(taxonomy.queries.listActiveSpecialties);
  const rows = usePaginatedQuery(taxonomy.queries.listAdminProfessionSpecialties, professionId ? {
    professionId,
    term,
    ...(status ? { status } : {}),
  } : "skip", { initialNumItems: PAGE_SIZE });
  const link = useMutation(taxonomy.mutations.linkProfessionSpecialty);
  const update = useMutation(taxonomy.mutations.updateProfessionSpecialtyStatus);
  const statusField = commonFields(common).filter(({ name }) => name === "status");
  return (
    <>
      <CatalogFilters search={search} status={status} onSearchChange={setSearch} onStatusChange={setStatus}>
        <label className="grid min-w-0 flex-[1_1_12rem] gap-1.5 text-sm font-semibold">
          {t("profession")}
          <select className={fieldClassName} value={professionId ?? ""} onChange={(event) => setChoice(event.currentTarget.value as Id<"professions">)}>
            {professions.results.length === 0 && <option value="">{common("selectOption")}</option>}
            {professions.results.map((record) => <option key={record.id} value={record.id}>{localizedName(record, locale)}</option>)}
          </select>
        </label>
        {professions.status === "CanLoadMore" && <Button onClick={() => professions.loadMore(PAGE_SIZE)} variant="outline">{common("loadMore")}</Button>}
        <CatalogDialog
          disabled={profession?.status !== "active" || !specialties?.length}
          label={t("addCompatibility")}
          title={t("compatibilityTitle")}
          submitLabel={common("create")}
          description={t("compatibilityHelp")}
          describeError={describeError}
          fields={[{
            name: "specialtyId",
            label: t("specialty"),
            type: "select",
            options: specialties?.map((specialty) => ({ value: specialty._id, label: localizedName(specialty, locale) })) ?? [],
            required: true,
          }]}
          onSubmit={(values) => professionId ? link({ professionId, specialtyId: values.specialtyId as Id<"specialties"> }) : Promise.resolve()}
        />
      </CatalogFilters>
      {professionId ? (
        <CatalogResults count={rows.results.length} status={rows.status} onMore={rows.loadMore}>
          {rows.results.map((row) => {
            const name = row.specialty ? localizedName(row.specialty, locale) : common("untranslated");
            return (
              <CatalogRow
                entry={{ kind: "professionSpecialties", id: row.id }}
                key={row.id}
                name={name}
                status={row.status}
                meta={row.specialty?.slug ?? ""}
                edit={row.status === "archived" ? undefined : (
                  <CatalogDialog
                    label={common("edit")}
                    triggerAriaLabel={common("editRecord", { name })}
                    title={t("editTitle")}
                    description={t("compatibilityHelp")}
                    submitLabel={common("save")}
                    fields={statusField}
                    mode="edit"
                    describeError={describeError}
                    initialValues={{ status: row.status, revision: String(row.updatedAt) }}
                    onSubmit={(values) => update({
                      professionSpecialtyId: row.id,
                      status: values.status === "inactive" ? "inactive" : "active",
                      expectedUpdatedAt: Number(values.revision),
                    })}
                  />
                )}
              />
            );
          })}
        </CatalogResults>
      ) : (
        professions.status === "LoadingFirstPage" ? <TaxonomyRowsSkeleton /> : (
          <Card className="px-4 py-6 text-sm text-[#456267]" role="status">{t("chooseProfession")}</Card>
        )
      )}
    </>
  );
}

function CatalogResults({ count, status, onMore, children }: {
  count: number;
  status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  onMore: (numItems: number) => void;
  children: ReactNode;
}) {
  const common = useTranslations("adminConfiguration.common");
  if (status === "LoadingFirstPage") return <TaxonomyRowsSkeleton />;
  if (count === 0 && status === "Exhausted") return <AdminQueueEmpty title={common("empty")} description={common("emptyDescription")} />;
  return (
    <Card>
      {count > 0 ? <ul className="divide-y divide-[#e5ecea]">{children}</ul> :
        <p className="px-4 pt-4 text-sm text-[#456267]" role="status">{common("noMatchingPage")}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5ecea] px-4 py-3">
        <p className="text-sm text-[#50676b]" role="status">{common("recordCount", { count })}</p>
        {status !== "Exhausted" && (
          <Button disabled={status === "LoadingMore"} onClick={() => onMore(PAGE_SIZE)} variant="outline">
            {status === "LoadingMore" ? common("loading") : common("loadMore")}
          </Button>
        )}
      </div>
    </Card>
  );
}

function CatalogRow({ name, status, entry, meta, subtitle, edit }: {
  name: string;
  status: CatalogStatus;
  entry: UsageEntry;
  meta?: string;
  subtitle?: string;
  edit?: ReactNode;
}) {
  const common = useTranslations("adminConfiguration.common");
  const t = useTranslations("adminConfiguration.taxonomies");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const usage = useQuery(taxonomy.queries.getAdminTaxonomyUsage, open ? { entry } : "skip");
  return (
    <li className="grid min-w-0 gap-2 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid min-w-0 flex-1 basis-36 gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="min-w-0 text-sm font-semibold wrap-anywhere"><bdi>{name}</bdi></h2>
            <CatalogStatusBadge status={status} />
          </div>
          {subtitle && <p className="text-xs text-[#50676b] wrap-anywhere"><bdi>{subtitle}</bdi></p>}
          {meta && <p className="text-xs text-[#50676b] wrap-anywhere" translate="no"><bdi dir="ltr">{meta}</bdi></p>}
        </div>
        {edit}
      </div>
      <details className="group min-w-0" onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="inline-flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#09645f] hover:bg-[#edf6f1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f] [&::-webkit-details-marker]:hidden">
          {common("usage")}
          <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" size={16} />
        </summary>
        {open && <div className="grid gap-1.5 px-2 py-2 text-sm text-[#456267]">
          {usage === undefined ? <TaxonomyUsageSkeleton /> : !usage.some(({ total }) => total > 0) ? <p>{common("noUsage")}</p> : (
            <dl className="grid max-w-md gap-1.5">
              {usage.filter(({ total }) => total > 0).map(({ more, total, type }) => (
                <div className="flex flex-wrap justify-between gap-2" key={type}>
                  <dt>{t(`usageTypes.${type}`)}</dt>
                  <dd><bdi>{formatNumber(total, locale)}{more ? "+" : ""}</bdi></dd>
                </div>
              ))}
            </dl>
          )}
        </div>}
      </details>
    </li>
  );
}
