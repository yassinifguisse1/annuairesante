"use client";

import { useMutation, useQuery } from "convex/react";
import { useFormatter, useTranslations } from "next-intl";
import { useDeferredValue, useId, useRef, useState } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { LoadingRegion, Skeleton, TableSkeleton } from "@/components/loading/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CatalogDialog, CatalogFilters, CatalogStatusBadge, type CatalogField, type CatalogStatusFilter } from "@/components/workspace/admin-catalog-ui";
import { AdminPageHeading, AdminQueueEmpty } from "@/components/workspace/admin-review-ui";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import type { GeographyCatalogTarget } from "@/convex/geography/references";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const sections = ["regions", "provinces", "cities"] as const;
const rowsPerPage = 20;
type Section = typeof sections[number];
type GeographyRow = Doc<"regions"> | Doc<"provincesPrefectures"> | Doc<"cities">;
type ParentRow = Doc<"regions"> | Doc<"provincesPrefectures">;
type GeographyProps = { kind: Section; locale: AppLocale };

function isRegion(record: GeographyRow): record is Doc<"regions"> {
  return !("regionId" in record);
}

function isProvince(record: GeographyRow): record is Doc<"provincesPrefectures"> {
  return "type" in record;
}

function geographyTarget(record: GeographyRow): GeographyCatalogTarget {
  if (isRegion(record)) return { kind: "regions", id: record._id };
  if (isProvince(record)) return { kind: "provinces", id: record._id };
  return { kind: "cities", id: record._id };
}

function GeographyResultsLoading() {
  const t = useTranslations("adminGeography");
  return (
    <LoadingRegion label={t("loading")} name="admin-geography-results">
      <TableSkeleton columns={[{ width: "60%" }, { width: "20%" }, { width: "20%" }]} rows={5} />
    </LoadingRegion>
  );
}

export function AdminGeographyManager(props: GeographyProps) {
  const admin = useTranslations("workspace.admin");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  if (isLoading || isSigningOut) return <GeographyResultsLoading />;
  if (!isAuthenticated) return <p role="alert">{admin("deniedDescription")}</p>;
  return <GeographyCatalog {...props} />;
}

function GeographyCatalog({ kind, locale }: GeographyProps) {
  const t = useTranslations("adminGeography");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CatalogStatusFilter>("");
  const [regionChoice, setRegionChoice] = useState("");
  const [provinceChoice, setProvinceChoice] = useState("");
  const deferredSearch = useDeferredValue(search);

  const regions = useQuery(api.geography.queries.listGeographyAdmin, kind === "regions" ? "skip" : { kind: "regions", locale });
  const provinces = useQuery(api.geography.queries.listGeographyAdmin, kind === "cities" ? { kind: "provinces", locale } : "skip");
  const regionRecords = regions?.records.filter(isRegion) ?? [];
  const provinceRecords = provinces?.records.filter(isProvince) ?? [];
  const region = regionRecords.find(({ _id }) => _id === regionChoice);
  const availableProvinces = region ? provinceRecords.filter(({ regionId }) => regionId === region._id) : provinceRecords;
  const province = availableProvinces.find(({ _id }) => _id === provinceChoice);
  const catalog = useQuery(api.geography.queries.listGeographyAdmin, {
    kind,
    locale,
    search: deferredSearch,
    ...(status ? { status } : {}),
    ...(region ? { regionId: region._id } : {}),
    ...(province ? { provincePrefectureId: province._id } : {}),
  });

  const loadedParents = kind === "regions" || (regions !== undefined && (kind !== "cities" || provinces !== undefined));
  const parents = kind === "provinces" ? regionRecords : availableProvinces;
  const eligibleParents = parents.filter(({ status }) => status !== "archived");
  const parentDefault = kind === "provinces" ? region?._id : province?._id;

  return (
    <div className="grid min-w-0 gap-5 @container">
      <AdminPageHeading title={t("title")} description={t("description")} />
      <nav aria-label={t("navigation")} className="flex w-fit flex-wrap gap-1 rounded-xl border border-[#dce6e3] bg-[#edf3f1] p-1">
        {sections.map((section) => (
          <Link
            aria-current={section === kind ? "page" : undefined}
            className={cn("flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]", section === kind ? "bg-white text-[#09645f] shadow-sm" : "text-[#345459] hover:bg-white/70")}
            href={section === "regions" ? pathnames.workspaceAdminGeography : { pathname: pathnames.workspaceAdminGeography, query: { section } }}
            key={section}
            scroll={false}
          >
            {t(`sections.${section}`)}
          </Link>
        ))}
      </nav>

      <CatalogFilters onSearchChange={setSearch} onStatusChange={setStatus} search={search} status={status}>
        {kind !== "regions" && (
          <label className="grid w-full min-w-0 gap-1 text-sm font-medium text-[#29464b] sm:w-52">
            {t("region")}
            <select className={fieldClassName} disabled={!regions} value={regionChoice} onChange={(event) => {
              setRegionChoice(event.currentTarget.value);
              setProvinceChoice("");
            }}>
              <option value="">{t("allRegions")}</option>
              {regionRecords.map((item) => <option key={item._id} value={item._id}>{catalogLabel(item, locale)}</option>)}
            </select>
          </label>
        )}
        {kind === "cities" && (
          <label className="grid w-full min-w-0 gap-1 text-sm font-medium text-[#29464b] sm:w-52">
            {t("province")}
            <select className={fieldClassName} disabled={!provinces} value={provinceChoice} onChange={(event) => setProvinceChoice(event.currentTarget.value)}>
              <option value="">{t("allProvinces")}</option>
              {availableProvinces.map((item) => <option key={item._id} value={item._id}>{catalogLabel(item, locale)}</option>)}
            </select>
          </label>
        )}
        <GeographyEditor
          disabled={!loadedParents || (kind !== "regions" && eligibleParents.length === 0)}
          kind={kind}
          locale={locale}
          parents={eligibleParents}
          {...(parentDefault ? { parentDefault } : {})}
        />
      </CatalogFilters>
      {loadedParents && kind !== "regions" && eligibleParents.length === 0 && (
        <p className="text-sm leading-6 text-[#456267]">{t("parentMissing")}</p>
      )}

      {catalog?.truncated && <p className="rounded-lg border border-[#ead7b5] bg-[#fff8ea] p-3 text-sm text-[#684309]" role="status">{t("truncated")}</p>}
      {!catalog || !loadedParents ? (
        <GeographyResultsLoading />
      ) : catalog.records.length === 0 ? (
        <AdminQueueEmpty description={t("emptyHint")} title={t("empty")} />
      ) : (
        <GeographyRecords
          key={JSON.stringify([status, deferredSearch, region?._id, province?._id])}
          kind={kind}
          locale={locale}
          records={catalog.records}
          provinces={provinceRecords}
          regions={regionRecords}
        />
      )}
    </div>
  );
}

function GeographyRecords({ kind, locale, records, regions, provinces }: {
  kind: Section;
  locale: AppLocale;
  records: GeographyRow[];
  regions: Doc<"regions">[];
  provinces: Doc<"provincesPrefectures">[];
}) {
  const t = useTranslations("adminGeography");
  const [page, setPage] = useState(0);
  const lastPage = Math.ceil(records.length / rowsPerPage) - 1;
  const visiblePage = Math.min(page, lastPage);
  const start = visiblePage * rowsPerPage;
  const visible = records.slice(start, start + rowsPerPage);
  const regionNames = new Map(regions.map((region) => [region._id, catalogLabel(region, locale)]));
  const provinceNames = new Map(provinces.map((province) => [province._id, catalogLabel(province, locale)]));

  return (
    <Card>
      <ul className="divide-y divide-[#e5ecea]">
        {visible.map((record) => {
          const name = catalogLabel(record, locale);
          const region = "regionId" in record ? regionNames.get(record.regionId) : undefined;
          const province = "provincePrefectureId" in record ? provinceNames.get(record.provincePrefectureId) : undefined;
          return (
            <li className="flex min-w-0 flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5" key={record._id}>
              <div className="grid min-w-0 gap-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="text-base font-semibold text-[#172e32] wrap-anywhere"><bdi>{name}</bdi></h2>
                  <CatalogStatusBadge status={record.status} />
                </div>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#456267]">
                  {region && <bdi>{region}</bdi>}
                  {province && <bdi>{province}</bdi>}
                  {isProvince(record) && <span>{t(`provinceKinds.${record.type}`)}</span>}
                  <bdi className="font-mono text-xs wrap-anywhere" dir="ltr" translate="no">{record.slug}</bdi>
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <GeographyUsage record={record} name={name} />
                {record.status !== "archived" && (
                  <GeographyEditor kind={kind} locale={locale} record={record} parents={kind === "cities" ? provinces : regions} />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5ecea] px-4 py-3 sm:px-5">
        <p aria-live="polite" className="text-sm text-[#456267]">
          {t("recordRange", { from: start + 1, to: start + visible.length, total: records.length })}
        </p>
        {lastPage > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)} variant="outline">{t("previous")}</Button>
            <Button disabled={visiblePage === lastPage} onClick={() => setPage(visiblePage + 1)} variant="outline">{t("next")}</Button>
          </div>
        )}
      </div>
    </Card>
  );
}

function GeographyEditor({ kind, locale, record, disabled, parents = [], parentDefault }: {
  kind: Section;
  locale: AppLocale;
  record?: GeographyRow;
  disabled?: boolean;
  parents?: ParentRow[];
  parentDefault?: string;
}) {
  const t = useTranslations("adminGeography");
  const [editingOpen, setEditingOpen] = useState(false);
  const createRegion = useMutation(api.geography.mutations.createRegion);
  const updateRegion = useMutation(api.geography.mutations.updateRegion);
  const createProvince = useMutation(api.geography.mutations.createProvincePrefecture);
  const updateProvince = useMutation(api.geography.mutations.updateProvincePrefecture);
  const createCity = useMutation(api.geography.mutations.createCity);
  const updateCity = useMutation(api.geography.mutations.updateCity);
  const name = record && catalogLabel(record, locale);
  const editing = record !== undefined;
  const currentParent = record && !isRegion(record)
    ? isProvince(record) ? record.regionId : record.provincePrefectureId
    : undefined;
  const usage = useQuery(api.geography.queries.getGeographyUsageAdmin, editingOpen && record && currentParent
    ? { target: geographyTarget(record) }
    : "skip");
  const parentOptions = parents.filter((item) => item.status !== "archived" || item._id === currentParent)
    .map((item) => ({ value: item._id, label: catalogLabel(item, locale) }));
  const fields: CatalogField[] = [
    ...(kind !== "regions" ? [{
      name: "parent", label: t(kind === "provinces" ? "region" : "province"), type: "select" as const, required: true,
      options: parentOptions, readOnly: editing && usage?.canChangeParent !== true,
    }] : []),
    ...(kind === "provinces" ? [{
      name: "type", label: t("type"), type: "select" as const, required: true,
      options: (["province", "prefecture"] as const).map((value) => ({ value, label: t(`provinceKinds.${value}`) })),
    }] : []),
    { name: "nameFr", label: t("nameFr"), dir: "ltr", required: true, maxLength: 160 },
    { name: "nameAr", label: t("nameAr"), dir: "rtl", required: true, maxLength: 160 },
    { name: "nameEn", label: t("nameEn"), dir: "ltr", required: !editing || Boolean(record?.nameEn), maxLength: 160 },
    { name: "slug", label: t("slug"), dir: "ltr", required: true, readOnly: editing, maxLength: 100 },
    { name: "status", label: t("status"), required: true, type: "select", options: [
      { value: "active", label: t("active") }, { value: "inactive", label: t("inactive") },
    ] },
  ];

  function describeError(error: unknown) {
    const code = getConvexErrorCode(error);
    if (code === "PROTECTED_CITY_URL") return t("errors.protectedUrl");
    if (code === "STALE_GEOGRAPHY") return t("errors.stale");
    if (code === "GEOGRAPHY_PARENT_LOCKED") return t("errors.parentLocked");
    if (code?.startsWith("DUPLICATE_")) return t("errors.duplicateSlug");
    if (code?.endsWith("_DEPENDENCIES")) return t("errors.dependencies");
    if (code?.endsWith("_PARENT") || code === "INCONSISTENT_CITY_HIERARCHY" || error instanceof MissingParentError) return t("errors.parent");
    if (code === "INVALID_GEOGRAPHY_SLUG") return t("errors.slug");
    if (code === "INVALID_GEOGRAPHY_NAME") return t("errors.name");
  }

  async function submit(values: Record<string, string>) {
    const type = values.type === "prefecture" ? "prefecture" : "province";
    const status = values.status === "inactive" ? "inactive" : "active";
    const nameEn = values.nameEn ?? "";
    const labels = {
      nameFr: values.nameFr ?? "",
      nameAr: values.nameAr ?? "",
      ...(!record || nameEn !== "" || record.nameEn !== undefined ? { nameEn } : {}),
      status,
    } as const;
    const parent = parents.find(({ _id }) => _id === values.parent);
    if (record) {
      const patch = { ...labels, expectedUpdatedAt: Number(values.revision) };
      if (isRegion(record)) {
        await updateRegion({ ...patch, regionId: record._id });
      } else if (isProvince(record)) {
        await updateProvince({
          ...patch, type, provincePrefectureId: record._id,
          ...(parent && isRegion(parent) ? { regionId: parent._id } : {}),
        });
      } else {
        await updateCity({
          ...patch, cityId: record._id,
          ...(parent && isProvince(parent) ? { provincePrefectureId: parent._id } : {}),
        });
      }
      return;
    }

    const base = { ...labels, slug: values.slug ?? "" };
    if (kind === "regions") {
      await createRegion(base);
      return;
    }
    if (!parent) throw new MissingParentError();
    if (kind === "provinces" && isRegion(parent)) {
      await createProvince({ ...base, type, regionId: parent._id });
    } else if (kind === "cities" && isProvince(parent)) {
      await createCity({ ...base, regionId: parent.regionId, provincePrefectureId: parent._id });
    } else {
      throw new MissingParentError();
    }
  }

  return (
    <CatalogDialog
      describeError={describeError}
      {...(record ? { description: t(currentParent && usage?.canChangeParent === false ? "parentLockedHint" : "editHint") } : {})}
      disabled={disabled ?? false}
      fields={fields}
      initialValues={{
        nameFr: record?.nameFr ?? "",
        nameAr: record?.nameAr ?? "",
        nameEn: record?.nameEn ?? "",
        slug: record?.slug ?? "",
        status: record?.status ?? "active",
        type: record && isProvince(record) ? record.type : "province",
        parent: currentParent ?? parentDefault ?? "",
        ...(record ? { revision: String(record.updatedAt) } : {}),
      }}
      label={record ? t("edit") : t(`add.${kind}`)}
      mode={record ? "edit" : "create"}
      onOpenChange={setEditingOpen}
      onSubmit={submit}
      submitLabel={record ? t("save") : t("create")}
      title={name ? t("editTitle", { name }) : t(`add.${kind}`)}
      {...(name ? { triggerAriaLabel: t("editTitle", { name }) } : {})}
    />
  );
}

class MissingParentError extends Error {}

function GeographyUsage({ record, name }: { record: GeographyRow; name: string }) {
  const t = useTranslations("adminGeography");
  const format = useFormatter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const usage = useQuery(api.geography.queries.getGeographyUsageAdmin, open ? { target: geographyTarget(record) } : "skip");
  const references = usage?.references.filter(({ count }) => count > 0) ?? [];

  return (
    <>
      <Button
        aria-haspopup="dialog"
        aria-label={t("usageTitle", { name })}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
        variant="ghost"
      >
        {t("usage")}
      </Button>
      <dialog
        aria-describedby={`${id}-description`}
        aria-labelledby={`${id}-title`}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-[#dce6e3] bg-white p-5 text-[#172e32] shadow-xl backdrop:bg-[#142d3266] sm:p-6"
        onClose={() => setOpen(false)}
        ref={dialog}
      >
        <h2 className="text-xl font-semibold wrap-anywhere" id={`${id}-title`}>{t("usageTitle", { name })}</h2>
        <p className="mt-1 text-sm leading-6 text-[#456267]" id={`${id}-description`}>{t("usageDescription")}</p>
        {usage?.protectedPublicUrl && <p className="mt-3 rounded-lg bg-[#edf6f1] p-3 text-sm text-[#174940]">{t("protectedUrl")}</p>}
        {usage === undefined ? (
          <LoadingRegion className="my-4 grid divide-y divide-neutral-200 border-y border-neutral-200" label={t("loading")} name="admin-geography-usage">
            {["w-32", "w-40", "w-28"].map((width) => (
              <div className="flex items-center justify-between gap-4 py-2.5" key={width}>
                <Skeleton className={`h-4 ${width}`} /><Skeleton className="h-4 w-10" />
              </div>
            ))}
          </LoadingRegion>
        ) : usage === null ? (
          <p className="my-4 text-sm text-[#456267]">{t("recordMissing")}</p>
        ) : references.length === 0 ? (
          <p className="my-4 text-sm text-[#456267]">{t("noUsage")}</p>
        ) : (
          <dl className="my-4 divide-y divide-[#e5ecea] border-y border-[#e5ecea]" aria-live="polite">
            {references.map(({ kind, count, capped }) => (
              <div key={kind} className="flex items-center justify-between gap-4 py-2 text-sm">
                <dt>{t(`references.${kind}`)}</dt>
                <dd className="shrink-0 font-semibold tabular-nums">{capped ? t("cappedCount", { count }) : format.number(count)}</dd>
              </div>
            ))}
          </dl>
        )}
        <form className="mt-4 flex justify-end" method="dialog"><Button type="submit" variant="outline">{t("close")}</Button></form>
      </dialog>
    </>
  );
}
