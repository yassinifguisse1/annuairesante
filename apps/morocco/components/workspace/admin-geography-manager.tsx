"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams, useRouter } from "next/navigation";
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

type Section = "regions" | "provinces" | "cities" | "neighborhoods";
const sections: Section[] = ["regions", "provinces", "cities", "neighborhoods"];

function optional(value: string) {
  const clean = value.trim();
  return clean.length > 0 ? clean : undefined;
}
function optionalNumber(value: string) {
  return value.trim() === "" ? undefined : Number(value);
}

export function AdminGeographyManager() {
  const t = useTranslations("adminConfiguration.geography");
  const common = useTranslations("adminConfiguration.common");
  const locale = useLocale();
  const search = useSearchParams();
  const router = useRouter();
  const requested = search.get("section") as Section | null;
  const section = requested && sections.includes(requested) ? requested : "regions";
  const [regionChoice, setRegionChoice] = useState("");
  const [provinceChoice, setProvinceChoice] = useState("");
  const [cityChoice, setCityChoice] = useState("");

  const regions = useQuery(api.geography.queries.listActiveRegions) ?? [];
  const regionId = (regionChoice || regions[0]?._id) as Id<"regions"> | undefined;
  const provinces = usePaginatedQuery(
    api.geography.queries.listProvincesByRegion,
    regionId ? { regionId } : "skip",
    { initialNumItems: 50 },
  );
  const provinceId = (provinceChoice || provinces.results[0]?._id) as Id<"provincesPrefectures"> | undefined;
  const cities = usePaginatedQuery(
    api.geography.queries.listCitiesByProvincePrefecture,
    provinceId ? { provincePrefectureId: provinceId } : "skip",
    { initialNumItems: 50 },
  );
  const cityId = (cityChoice || cities.results[0]?._id) as Id<"cities"> | undefined;
  const neighborhoods = usePaginatedQuery(
    api.geography.queries.listNeighborhoodsByCity,
    cityId ? { cityId } : "skip",
    { initialNumItems: 50 },
  );

  const createRegion = useMutation(api.geography.mutations.createRegion);
  const updateRegion = useMutation(api.geography.mutations.updateRegion);
  const archiveRegion = useMutation(api.geography.mutations.archiveRegion);
  const createProvince = useMutation(api.geography.mutations.createProvincePrefecture);
  const updateProvince = useMutation(api.geography.mutations.updateProvincePrefecture);
  const archiveProvince = useMutation(api.geography.mutations.archiveProvincePrefecture);
  const createCity = useMutation(api.geography.mutations.createCity);
  const updateCity = useMutation(api.geography.mutations.updateCity);
  const archiveCity = useMutation(api.geography.mutations.archiveCity);
  const createNeighborhood = useMutation(api.geography.mutations.createNeighborhood);
  const updateNeighborhood = useMutation(api.geography.mutations.updateNeighborhood);
  const archiveNeighborhood = useMutation(api.geography.mutations.archiveNeighborhood);

  const currentRecords = section === "regions"
    ? regions
    : section === "provinces"
      ? provinces.results
      : section === "cities"
        ? cities.results
        : neighborhoods.results;

  const baseFields: ConfigurationField[] = [
    { key: "nameFr", label: common("nameFr"), required: true },
    { key: "nameAr", label: common("nameAr"), required: true, dir: "rtl" },
    { key: "nameEn", label: common("nameEn") },
    { key: "slug", label: common("slug"), required: true, dir: "ltr" },
    { key: "sortOrder", label: common("sortOrder"), type: "number" },
  ];
  const createFields: ConfigurationField[] = [
    ...(section === "provinces"
      ? [
          { key: "type", label: t("type"), required: true, type: "select" as const, options: [{ value: "province", label: t("province") }, { value: "prefecture", label: t("prefecture") }] },
        ]
      : []),
    ...(section === "regions" || section === "provinces"
      ? [{ key: "code", label: common("code") }]
      : []),
    ...baseFields,
  ];

  async function create(values: Record<string, string>) {
    const shared: {
      nameFr: string;
      nameAr: string;
      nameEn?: string;
      slug: string;
      status: "active";
      sortOrder?: number;
    } = {
      nameFr: values.nameFr ?? "",
      nameAr: values.nameAr ?? "",
      slug: values.slug ?? "",
      status: "active",
    };
    const nameEn = optional(values.nameEn ?? "");
    const sortOrder = optionalNumber(values.sortOrder ?? "");
    if (nameEn !== undefined) shared.nameEn = nameEn;
    if (sortOrder !== undefined) shared.sortOrder = sortOrder;
    const code = optional(values.code ?? "");
    if (section === "regions") {
      await createRegion({ ...shared, ...(code === undefined ? {} : { code }) });
    } else if (section === "provinces") {
      if (!regionId) return;
      await createProvince({ ...shared, regionId, type: values.type as "province" | "prefecture", ...(code === undefined ? {} : { code }) });
    } else if (section === "cities") {
      if (!regionId || !provinceId) return;
      await createCity({ ...shared, regionId, provincePrefectureId: provinceId });
    } else {
      if (!cityId) return;
      await createNeighborhood({ ...shared, cityId });
    }
  }

  async function update(record: Doc<"regions"> | Doc<"provincesPrefectures"> | Doc<"cities"> | Doc<"neighborhoods">, values: Record<string, string>) {
    const patch: { nameFr: string; nameAr: string; nameEn?: string; sortOrder?: number } = {
      nameFr: values.nameFr ?? "",
      nameAr: values.nameAr ?? "",
    };
    const nameEn = optional(values.nameEn ?? "");
    const sortOrder = optionalNumber(values.sortOrder ?? "");
    const code = optional(values.code ?? "");
    if (nameEn !== undefined) patch.nameEn = nameEn;
    if (sortOrder !== undefined) patch.sortOrder = sortOrder;
    if (section === "regions") await updateRegion({ regionId: record._id as Id<"regions">, ...patch, ...(code === undefined ? {} : { code }) });
    else if (section === "provinces") await updateProvince({ provincePrefectureId: record._id as Id<"provincesPrefectures">, ...patch, type: values.type as "province" | "prefecture", ...(code === undefined ? {} : { code }) });
    else if (section === "cities") await updateCity({ cityId: record._id as Id<"cities">, ...patch });
    else await updateNeighborhood({ neighborhoodId: record._id as Id<"neighborhoods">, ...patch });
  }

  async function archive(id: string) {
    if (section === "regions") await archiveRegion({ regionId: id as Id<"regions"> });
    else if (section === "provinces") await archiveProvince({ provincePrefectureId: id as Id<"provincesPrefectures"> });
    else if (section === "cities") await archiveCity({ cityId: id as Id<"cities"> });
    else await archiveNeighborhood({ neighborhoodId: id as Id<"neighborhoods"> });
  }

  function changeSection(next: string) {
    const params = new URLSearchParams(search.toString());
    params.set("section", next);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  const selectorClass = "min-h-11 rounded-xl border border-[#142d3220] bg-white px-3 text-sm font-[650] text-[#29464b] outline-none focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820]";
  const name = (record: { nameFr: string; nameAr: string; nameEn?: string }) => locale === "ar" ? record.nameAr : locale === "en" ? record.nameEn ?? record.nameFr : record.nameFr;
  const needsParent = section !== "regions";
  const addDisabled = (section === "provinces" && !regionId) || (section === "cities" && !provinceId) || (section === "neighborhoods" && !cityId);
  const activePage = section === "provinces" ? provinces : section === "cities" ? cities : section === "neighborhoods" ? neighborhoods : null;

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
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
            {needsParent ? (
              <label className="grid gap-1 text-xs font-[720] text-[#526b6f]">
                {t("region")}
                <select
                  className={selectorClass}
                  onChange={(event) => { setRegionChoice(event.target.value); setProvinceChoice(""); setCityChoice(""); }}
                  value={regionId ?? ""}
                >
                  {regions.map((item) => <option key={item._id} value={item._id}>{name(item)}</option>)}
                </select>
              </label>
            ) : <span />}
            {(section === "cities" || section === "neighborhoods") ? (
              <label className="grid gap-1 text-xs font-[720] text-[#526b6f]">
                {t("provincePrefecture")}
                <select className={selectorClass} onChange={(event) => { setProvinceChoice(event.target.value); setCityChoice(""); }} value={provinceId ?? ""}>
                  {provinces.results.map((item) => <option key={item._id} value={item._id}>{name(item)}</option>)}
                </select>
              </label>
            ) : null}
            {section === "neighborhoods" ? (
              <label className="grid gap-1 text-xs font-[720] text-[#526b6f]">
                {t("city")}
                <select className={selectorClass} onChange={(event) => setCityChoice(event.target.value)} value={cityId ?? ""}>
                  {cities.results.map((item) => <option key={item._id} value={item._id}>{name(item)}</option>)}
                </select>
              </label>
            ) : null}
          </div>
          {!addDisabled ? <ConfigurationDialog fields={createFields} initialValues={{ type: "province" }} onSubmit={create} openLabel={common("add")} submitLabel={common("create")} title={`${common("add")} — ${t(section)}`} /> : null}
        </ConfigurationToolbar>
      }
    >
      <ConfigurationRecordList
        emptyDescription={common("activeOnlyHint")}
        onArchive={archive}
        records={currentRecords.map((record) => ({ id: record._id, title: name(record), subtitle: locale === "ar" ? `${record.nameFr}${record.nameEn ? ` · ${record.nameEn}` : ""}` : `${record.nameAr}${locale === "fr" && record.nameEn ? ` · ${record.nameEn}` : ""}`, ...(record.slug ? { meta: record.slug } : {}) }))}
        renderEdit={(id) => {
          const record = currentRecords.find((item) => item._id === id);
          if (!record) return null;
          return (
            <ConfigurationDialog
              fields={[
                ...(section === "provinces" ? [{ key: "type", label: t("type"), required: true, type: "select" as const, options: [{ value: "province", label: t("province") }, { value: "prefecture", label: t("prefecture") }] }] : []),
                ...(section === "regions" || section === "provinces" ? [{ key: "code", label: common("code") }] : []),
                ...baseFields.map((field) => field.key === "slug" ? { ...field, readOnly: true } : field),
              ]}
              initialValues={{ nameFr: record.nameFr, nameAr: record.nameAr, nameEn: record.nameEn ?? "", slug: "slug" in record ? record.slug : "", sortOrder: record.sortOrder?.toString() ?? "", code: "code" in record ? record.code ?? "" : "", type: "type" in record ? record.type : "" }}
              onSubmit={(values) => update(record, values)}
              openLabel={common("edit")}
              submitLabel={common("save")}
              title={`${common("edit")} — ${record.nameFr}`}
              triggerIcon={false}
            />
          );
        }}
      />
      {activePage?.status === "CanLoadMore" ? (
        <button className="mx-auto min-h-11 rounded-xl border border-[#142d3220] bg-white px-4 text-sm font-[720] text-[#29464b] hover:bg-[#f3f7f6] focus-visible:outline-3 focus-visible:outline-[#087f7875]" onClick={() => activePage.loadMore(50)} type="button">
          {common("loadMore")}
        </button>
      ) : null}
    </AdminConfigurationFrame>
  );
}
