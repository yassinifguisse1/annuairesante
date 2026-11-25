"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { catalogLabel } from "@/components/workspace/catalog-label";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  GeographyScopeSelector,
  type GeographySelection,
} from "@/components/workspace/geography-scope-selector";
import { SettingsActionButton } from "@/components/workspace/settings-controls";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";

type PlaceName = { nameFr: string; nameAr: string; nameEn?: string };
export type CoverageSelection = {
  scopeLevel: GeographySelection["scopeLevel"];
  regionId: Id<"regions">;
  provincePrefectureId?: Id<"provincesPrefectures">;
  cityId?: Id<"cities">;
  neighborhoodId?: Id<"neighborhoods">;
};

type AreaRow<AreaId extends string> = CoverageRow & {
  serviceAreaId: AreaId;
  updatedAt: number;
};

export function ProviderCoverageSettings<AreaId extends string>({
  kind,
  areas,
  locale,
  onAdd,
  onEdit,
  onRemove,
}: {
  kind: "company" | "professional";
  areas: AreaRow<AreaId>[];
  locale: AppLocale;
  onAdd: (selection: CoverageSelection) => Promise<unknown>;
  onEdit: (
    row: AreaRow<AreaId>,
    selection: CoverageSelection,
  ) => Promise<unknown>;
  onRemove: (id: AreaId) => Promise<unknown>;
}) {
  const t = useTranslations("provider");
  const rowName = (row: CoverageRow) =>
    catalogLabel(
      row.neighborhood ?? row.city ?? row.provincePrefecture ?? row.region,
      locale,
    );

  return (
    <DashboardSection
      description={t(
        kind === "company"
          ? "companyServiceAreasHelp"
          : "professionalServiceAreasHelp",
      )}
      title={t("nav.coverage")}
    >
      <SettingsDataTable
        addLabel={t("addServiceArea")}
        columnClasses={{ scope: "hidden sm:table-cell" }}
        columns={[
          {
            id: "area",
            header: t("coverageScope"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere">
                  {rowName(row.original)}
                </p>
                <p className="mt-1 text-xs text-[#50676b] sm:hidden">
                  {t(`scope.${row.original.scopeLevel}`)}
                </p>
              </div>
            ),
          },
          {
            id: "scope",
            header: t("settings.areaScope"),
            cell: ({ row }) => t(`scope.${row.original.scopeLevel}`),
          },
        ]}
        empty={t("emptyServiceAreas")}
        label={t("nav.coverage")}
        onAdd={onAdd}
        onEdit={onEdit}
        onRemove={({ serviceAreaId }) => onRemove(serviceAreaId)}
        renderEditor={({ row, ...props }) => (
          <CoverageSelectionForm initial={row} {...props} />
        )}
        rowId={({ serviceAreaId }) => serviceAreaId}
        rowName={rowName}
        rows={areas}
      />
    </DashboardSection>
  );
}

type CoverageRow = CoverageSelection & {
  region: PlaceName;
  provincePrefecture?: PlaceName;
  city?: PlaceName;
  neighborhood?: PlaceName;
};

function getCoverageDraft(
  selection: GeographySelection,
  initial?: CoverageRow | null,
): CoverageSelection | null {
  const { scopeLevel, regionId, provincePrefectureId, cityId, neighborhoodId } =
    selection;
  if (!regionId) return null;

  const complete = {
    region: true,
    province_prefecture: Boolean(provincePrefectureId),
    city: Boolean(provincePrefectureId && cityId),
    neighborhood: Boolean(provincePrefectureId && cityId && neighborhoodId),
  };
  if (!complete[scopeLevel]) return null;

  const changed =
    !initial ||
    scopeLevel !== initial.scopeLevel ||
    regionId !== initial.regionId ||
    provincePrefectureId !== initial.provincePrefectureId ||
    cityId !== initial.cityId ||
    neighborhoodId !== initial.neighborhoodId;
  if (!changed) return null;

  return {
    scopeLevel,
    regionId,
    ...(provincePrefectureId ? { provincePrefectureId } : {}),
    ...(cityId ? { cityId } : {}),
    ...(neighborhoodId ? { neighborhoodId } : {}),
  };
}

export function CoverageSelectionForm({
  initial,
  onCancel,
  onChange,
  onSubmit,
  pending,
}: {
  initial?: CoverageRow | null;
  onCancel?: () => void;
  onChange: () => void;
  onSubmit: (draft: CoverageSelection) => Promise<boolean>;
  pending: boolean;
}) {
  const t = useTranslations("provider");
  const [geo, setGeo] = useState<GeographySelection>(
    () => initial ?? { scopeLevel: "city" },
  );
  const draft = getCoverageDraft(geo, initial);
  const currentOptions = initial
    ? {
        region: { ...initial.region, _id: initial.regionId },
        ...(initial.provincePrefecture && initial.provincePrefectureId
          ? {
              province: {
                ...initial.provincePrefecture,
                _id: initial.provincePrefectureId,
              },
            }
          : {}),
        ...(initial.city && initial.cityId
          ? { city: { ...initial.city, _id: initial.cityId } }
          : {}),
        ...(initial.neighborhood && initial.neighborhoodId
          ? {
              neighborhood: {
                ...initial.neighborhood,
                _id: initial.neighborhoodId,
              },
            }
          : {}),
      }
    : undefined;

  return (
    <form
      aria-busy={pending}
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!draft || pending) return;
        const saved = await onSubmit(draft);
        if (saved && !initial) setGeo({ scopeLevel: draft.scopeLevel });
      }}
    >
      <fieldset className="min-w-0" disabled={pending}>
        <GeographyScopeSelector
          className={onCancel ? "sm:grid-cols-2" : undefined}
          currentOptions={currentOptions}
          mode="coverage"
          onChange={(value) => {
            setGeo(value);
            onChange();
          }}
          value={geo}
        />
      </fieldset>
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
          disabled={draft === null}
          pending={pending}
          type="submit"
        >
          {t(initial ? "save" : "addServiceArea")}
        </SettingsActionButton>
      </div>
    </form>
  );
}
