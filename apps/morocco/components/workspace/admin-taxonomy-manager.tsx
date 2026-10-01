"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  AdminConfigurationFrame,
  ConfigurationDialog,
  ConfigurationRecordList,
  ConfigurationToolbar,
  type ConfigurationField,
} from "@/components/workspace/admin-configuration-ui";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";

type Section = "professions" | "specialties" | "professionSpecialties" | "serviceCategories" | "services" | "companyCategories" | "equipmentCategories" | "equipmentTypes";
type CatalogRecord = Doc<"professions"> | Doc<"specialties"> | Doc<"serviceCategories"> | Doc<"services"> | Doc<"companyCategories"> | Doc<"equipmentCategories"> | Doc<"equipmentTypes">;
const sections: Section[] = ["professions", "specialties", "professionSpecialties", "serviceCategories", "services", "companyCategories", "equipmentCategories", "equipmentTypes"];

function optional(value: string) {
  const clean = value.trim();
  return clean.length > 0 ? clean : undefined;
}

export function AdminTaxonomyManager() {
  const t = useTranslations("adminConfiguration.taxonomies");
  const common = useTranslations("adminConfiguration.common");
  const locale = useLocale();
  const search = useSearchParams();
  const router = useRouter();
  const requested = search.get("section") as Section | null;
  const section = requested && sections.includes(requested) ? requested : "professions";
  const [professionChoice, setProfessionChoice] = useState("");

  const professions = useQuery(api.taxonomies.queries.listActiveProfessions) ?? [];
  const specialties = useQuery(api.taxonomies.queries.listActiveSpecialties) ?? [];
  const serviceCategories = useQuery(api.taxonomies.queries.listActiveServiceCategories) ?? [];
  const services = useQuery(api.taxonomies.queries.listActiveServices) ?? [];
  const companyCategories = useQuery(api.taxonomies.queries.listActiveCompanyCategories) ?? [];
  const equipmentCategories = useQuery(api.taxonomies.queries.listActiveEquipmentCategories) ?? [];
  const equipmentTypes = useQuery(api.taxonomies.queries.listActiveEquipmentTypes) ?? [];
  const professionId = (professionChoice || professions[0]?._id) as Id<"professions"> | undefined;
  const mappings = usePaginatedQuery(
    api.taxonomies.queries.listSpecialtiesForProfession,
    professionId ? { professionId } : "skip",
    { initialNumItems: 50 },
  );

  const createProfession = useMutation(api.taxonomies.mutations.createProfession);
  const updateProfession = useMutation(api.taxonomies.mutations.updateProfession);
  const archiveProfession = useMutation(api.taxonomies.mutations.archiveProfession);
  const createSpecialty = useMutation(api.taxonomies.mutations.createSpecialty);
  const updateSpecialty = useMutation(api.taxonomies.mutations.updateSpecialty);
  const archiveSpecialty = useMutation(api.taxonomies.mutations.archiveSpecialty);
  const linkMapping = useMutation(api.taxonomies.mutations.linkProfessionSpecialty);
  const createServiceCategory = useMutation(api.taxonomies.mutations.createServiceCategory);
  const updateServiceCategory = useMutation(api.taxonomies.mutations.updateServiceCategory);
  const archiveServiceCategory = useMutation(api.taxonomies.mutations.archiveServiceCategory);
  const createService = useMutation(api.taxonomies.mutations.createService);
  const updateService = useMutation(api.taxonomies.mutations.updateService);
  const archiveService = useMutation(api.taxonomies.mutations.archiveService);
  const createCompanyCategory = useMutation(api.taxonomies.mutations.createCompanyCategory);
  const updateCompanyCategory = useMutation(api.taxonomies.mutations.updateCompanyCategory);
  const archiveCompanyCategory = useMutation(api.taxonomies.mutations.archiveCompanyCategory);
  const createEquipmentCategory = useMutation(api.taxonomies.mutations.createEquipmentCategory);
  const updateEquipmentCategory = useMutation(api.taxonomies.mutations.updateEquipmentCategory);
  const archiveEquipmentCategory = useMutation(api.taxonomies.mutations.archiveEquipmentCategory);
  const createEquipmentType = useMutation(api.taxonomies.mutations.createEquipmentType);
  const updateEquipmentType = useMutation(api.taxonomies.mutations.updateEquipmentType);
  const archiveEquipmentType = useMutation(api.taxonomies.mutations.archiveEquipmentType);

  const records: CatalogRecord[] = section === "professions"
    ? professions
    : section === "specialties"
      ? specialties
      : section === "serviceCategories"
        ? serviceCategories
        : section === "services"
          ? services
          : section === "companyCategories"
            ? companyCategories
            : section === "equipmentCategories"
              ? equipmentCategories
              : section === "equipmentTypes"
                ? equipmentTypes
                : [];

  const baseFields: ConfigurationField[] = [
    { key: "key", label: common("key"), required: true, dir: "ltr" },
    { key: "slug", label: common("slug"), required: true, dir: "ltr" },
    { key: "nameFr", label: common("nameFr"), required: true },
    { key: "nameAr", label: common("nameAr"), required: true, dir: "rtl" },
    { key: "nameEn", label: common("nameEn") },
    { key: "sortOrder", label: common("sortOrder"), type: "number" },
  ];
  const createFields: ConfigurationField[] = [
    ...(section === "services" ? [{ key: "serviceCategoryId", label: t("serviceCategories"), required: true, type: "select" as const, options: serviceCategories.map((item) => ({ value: item._id, label: locale === "ar" ? item.nameAr : locale === "en" ? item.nameEn ?? item.nameFr : item.nameFr })) }] : []),
    ...(section === "equipmentTypes" ? [{ key: "equipmentCategoryId", label: t("equipmentCategories"), required: true, type: "select" as const, options: equipmentCategories.map((item) => ({ value: item._id, label: locale === "ar" ? item.nameAr : locale === "en" ? item.nameEn ?? item.nameFr : item.nameFr })) }] : []),
    ...baseFields,
  ];

  function canonical(values: Record<string, string>) {
    const data: { key: string; slug: string; nameFr: string; nameAr: string; nameEn?: string; status: "active"; sortOrder?: number } = {
      key: values.key ?? "",
      slug: values.slug ?? "",
      nameFr: values.nameFr ?? "",
      nameAr: values.nameAr ?? "",
      status: "active",
    };
    const nameEn = optional(values.nameEn ?? "");
    if (nameEn !== undefined) data.nameEn = nameEn;
    if (values.sortOrder?.trim()) data.sortOrder = Number(values.sortOrder);
    return data;
  }

  async function create(values: Record<string, string>) {
    const data = canonical(values);
    if (section === "professions") await createProfession(data);
    else if (section === "specialties") await createSpecialty(data);
    else if (section === "serviceCategories") await createServiceCategory(data);
    else if (section === "services") await createService({ ...data, serviceCategoryId: values.serviceCategoryId as Id<"serviceCategories"> });
    else if (section === "companyCategories") await createCompanyCategory(data);
    else if (section === "equipmentCategories") await createEquipmentCategory(data);
    else if (section === "equipmentTypes") await createEquipmentType({ ...data, equipmentCategoryId: values.equipmentCategoryId as Id<"equipmentCategories"> });
  }

  async function update(record: CatalogRecord, values: Record<string, string>) {
    const patch: { nameFr: string; nameAr: string; nameEn?: string; sortOrder?: number } = { nameFr: values.nameFr ?? "", nameAr: values.nameAr ?? "" };
    const nameEn = optional(values.nameEn ?? "");
    if (nameEn !== undefined) patch.nameEn = nameEn;
    if (values.sortOrder?.trim()) patch.sortOrder = Number(values.sortOrder);
    if (section === "professions") await updateProfession({ professionId: record._id as Id<"professions">, ...patch });
    else if (section === "specialties") await updateSpecialty({ specialtyId: record._id as Id<"specialties">, ...patch });
    else if (section === "serviceCategories") await updateServiceCategory({ serviceCategoryId: record._id as Id<"serviceCategories">, ...patch });
    else if (section === "services") await updateService({ serviceId: record._id as Id<"services">, ...patch });
    else if (section === "companyCategories") await updateCompanyCategory({ companyCategoryId: record._id as Id<"companyCategories">, ...patch });
    else if (section === "equipmentCategories") await updateEquipmentCategory({ equipmentCategoryId: record._id as Id<"equipmentCategories">, ...patch });
    else if (section === "equipmentTypes") await updateEquipmentType({ equipmentTypeId: record._id as Id<"equipmentTypes">, ...patch });
  }

  async function archive(id: string) {
    if (section === "professions") await archiveProfession({ professionId: id as Id<"professions"> });
    else if (section === "specialties") await archiveSpecialty({ specialtyId: id as Id<"specialties"> });
    else if (section === "serviceCategories") await archiveServiceCategory({ serviceCategoryId: id as Id<"serviceCategories"> });
    else if (section === "services") await archiveService({ serviceId: id as Id<"services"> });
    else if (section === "companyCategories") await archiveCompanyCategory({ companyCategoryId: id as Id<"companyCategories"> });
    else if (section === "equipmentCategories") await archiveEquipmentCategory({ equipmentCategoryId: id as Id<"equipmentCategories"> });
    else if (section === "equipmentTypes") await archiveEquipmentType({ equipmentTypeId: id as Id<"equipmentTypes"> });
  }

  function changeSection(next: string) {
    const params = new URLSearchParams(search.toString());
    params.set("section", next);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  const selectorClass = "min-h-11 rounded-xl border border-[#142d3220] bg-white px-3 text-sm font-[650] text-[#29464b] outline-none focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820]";
  const name = (record: { nameFr: string; nameAr: string; nameEn?: string }) => locale === "ar" ? record.nameAr : locale === "en" ? record.nameEn ?? record.nameFr : record.nameFr;
  const isMapping = section === "professionSpecialties";

  return (
    <AdminConfigurationFrame
      activeTab={section}
      description={t("description")}
      eyebrow={t("eyebrow")}
      onTabChange={changeSection}
      tabs={sections.map((key) => ({ key, label: t(key) }))}
      title={t("title")}
      controls={
        <ConfigurationToolbar>
          {isMapping ? (
            <div className="grid gap-1 text-xs font-[720] text-[#526b6f]">
              <label htmlFor="taxonomy-profession">{t("professions")}</label>
              <select className={selectorClass} id="taxonomy-profession" onChange={(event) => setProfessionChoice(event.target.value)} value={professionId ?? ""}>
                {professions.map((item) => <option key={item._id} value={item._id}>{name(item)}</option>)}
              </select>
            </div>
          ) : <span />}
          {isMapping && professionId ? (
            <ConfigurationDialog
              fields={[{ key: "specialtyId", label: t("specialty"), required: true, type: "select", options: specialties.map((item) => ({ value: item._id, label: name(item) })) }]}
              onSubmit={async (values) => { await linkMapping({ professionId, specialtyId: values.specialtyId as Id<"specialties"> }); }}
              openLabel={t("link")}
              submitLabel={t("link")}
              title={t("professionSpecialties")}
            />
          ) : !isMapping ? (
            <ConfigurationDialog fields={createFields} onSubmit={create} openLabel={common("add")} submitLabel={common("create")} title={`${common("add")} — ${t(section)}`} />
          ) : null}
        </ConfigurationToolbar>
      }
    >
      {isMapping ? <p className="text-sm leading-6 text-[#60777b]">{t("mappingHint")}</p> : null}
      <ConfigurationRecordList
        emptyDescription={isMapping ? t("mappingHint") : common("activeOnlyHint")}
        {...(isMapping ? {} : { onArchive: archive })}
        records={(isMapping ? mappings.results : records).map((record) => ({ id: record._id, title: name(record), subtitle: locale === "ar" ? `${record.nameFr}${record.nameEn ? ` · ${record.nameEn}` : ""}` : `${record.nameAr}${locale === "fr" && record.nameEn ? ` · ${record.nameEn}` : ""}`, meta: `${record.key} · ${record.slug}` }))}
        {...(isMapping ? {} : { renderEdit: (id: string) => {
          const record = records.find((item) => item._id === id);
          if (!record) return null;
          return (
            <ConfigurationDialog
              fields={baseFields.map((field) => ["key", "slug"].includes(field.key) ? { ...field, readOnly: true } : field)}
              initialValues={{ key: record.key, slug: record.slug, nameFr: record.nameFr, nameAr: record.nameAr, nameEn: record.nameEn ?? "", sortOrder: record.sortOrder?.toString() ?? "" }}
              onSubmit={(values) => update(record, values)}
              openLabel={common("edit")}
              submitLabel={common("save")}
              title={`${common("edit")} — ${record.nameFr}`}
              triggerIcon={false}
            />
          );
        } })}
      />
      {isMapping && mappings.status === "CanLoadMore" ? (
        <button className="mx-auto min-h-11 rounded-xl border border-[#142d3220] bg-white px-4 text-sm font-[720] text-[#29464b] hover:bg-[#f3f7f6] focus-visible:outline-3 focus-visible:outline-[#087f7875]" onClick={() => mappings.loadMore(50)} type="button">
          {common("loadMore")}
        </button>
      ) : null}
    </AdminConfigurationFrame>
  );
}
