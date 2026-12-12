"use client";

import { useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";

import { catalogLabel } from "@/components/workspace/catalog-label";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { fieldClassName } from "@/components/workspace/workspace-styles";

const PAGE = { numItems: 100, cursor: null as string | null };

export type GeographySelection = {
  scopeLevel: "region" | "province_prefecture" | "city" | "neighborhood";
  regionId?: Id<"regions"> | undefined;
  provincePrefectureId?: Id<"provincesPrefectures"> | undefined;
  cityId?: Id<"cities"> | undefined;
  neighborhoodId?: Id<"neighborhoods"> | undefined;
};

type PlaceName = { nameFr: string; nameAr: string; nameEn?: string };
type GeographyOption = PlaceName & {
  _id: string;
  sortOrder?: number | undefined;
};
type CurrentGeographyOptions = {
  region: GeographyOption;
  province?: GeographyOption;
  city?: GeographyOption;
  neighborhood?: GeographyOption;
};

function selection(partial: GeographySelection): GeographySelection {
  const next: GeographySelection = { scopeLevel: partial.scopeLevel };
  if (partial.regionId) next.regionId = partial.regionId;
  if (partial.provincePrefectureId) {
    next.provincePrefectureId = partial.provincePrefectureId;
  }
  if (partial.cityId) next.cityId = partial.cityId;
  if (partial.neighborhoodId) next.neighborhoodId = partial.neighborhoodId;
  return next;
}

function sortGeographyOptions(
  options: readonly GeographyOption[] | undefined,
  locale: AppLocale,
): readonly GeographyOption[] | undefined {
  if (options === undefined) return undefined;
  return [...options].sort((left, right) => {
    const leftOrder = left.sortOrder ?? Infinity;
    const rightOrder = right.sortOrder ?? Infinity;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return catalogLabel(left, locale).localeCompare(
      catalogLabel(right, locale),
      locale,
    );
  });
}

function withCurrentOption(
  options: readonly GeographyOption[] | undefined,
  selectedId: string | undefined,
  currentOption: GeographyOption | undefined,
) {
  const rows = options ?? [];
  if (
    currentOption &&
    currentOption._id === selectedId &&
    !rows.some(({ _id }) => _id === selectedId)
  ) {
    return [currentOption, ...rows];
  }
  return rows;
}

const coverageScopes = [
  "region",
  "province_prefecture",
  "city",
  "neighborhood",
] as const;

const labelClass =
  "text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase";

function useGeographyOptions(value: GeographySelection, locale: AppLocale) {
  const regions = useQuery(api.geography.queries.listActiveRegions, {});
  const provinces = useQuery(
    api.geography.queries.listProvincesByRegion,
    value.regionId
      ? { regionId: value.regionId, paginationOpts: PAGE }
      : "skip",
  );
  const cities = useQuery(
    api.geography.queries.listCitiesByProvincePrefecture,
    value.provincePrefectureId
      ? {
          provincePrefectureId: value.provincePrefectureId,
          paginationOpts: PAGE,
        }
      : "skip",
  );
  const neighborhoods = useQuery(
    api.geography.queries.listNeighborhoodsByCity,
    value.cityId ? { cityId: value.cityId, paginationOpts: PAGE } : "skip",
  );

  return {
    regions: sortGeographyOptions(regions, locale),
    provinces: sortGeographyOptions(provinces?.page, locale),
    cities: sortGeographyOptions(cities?.page, locale),
    neighborhoods: sortGeographyOptions(neighborhoods?.page, locale),
  };
}

function GeographyField<PlaceId extends string>({
  label,
  locale,
  options,
  currentOption,
  selectedId,
  onChange,
  hasParent = true,
}: Readonly<{
  label: string;
  locale: AppLocale;
  options: readonly GeographyOption[] | undefined;
  currentOption: GeographyOption | undefined;
  selectedId: PlaceId | undefined;
  onChange: (value: PlaceId | undefined) => void;
  hasParent?: boolean;
}>) {
  const t = useTranslations("provider");
  const loading = hasParent && options === undefined;
  let placeholder = t("selectPlaceholder");
  if (loading) placeholder = t("settings.loadingOptions");
  else if (options?.length === 0) placeholder = t("settings.noOptions");

  return (
    <label className="grid gap-1.5">
      <span className={labelClass}>{label}</span>
      <select
        aria-busy={loading}
        className={fieldClassName}
        disabled={!hasParent || loading}
        onChange={(event) =>
          onChange(
            event.target.value ? (event.target.value as PlaceId) : undefined,
          )
        }
        value={selectedId ?? ""}
      >
        <option value="">{placeholder}</option>
        {withCurrentOption(options, selectedId, currentOption).map((option) => (
          <option key={option._id} value={option._id}>
            {catalogLabel(option, locale)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function GeographyScopeSelector({
  mode,
  value,
  onChange,
  currentOptions,
  className,
}: Readonly<{
  mode: "location" | "coverage";
  value: GeographySelection;
  onChange: (value: GeographySelection) => void;
  currentOptions?: CurrentGeographyOptions | undefined;
  className?: string | undefined;
}>) {
  const t = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const options = useGeographyOptions(value, locale);
  const scope = mode === "location" ? "city" : value.scopeLevel;

  return (
    <div className={`grid gap-3 ${className ?? ""}`}>
      {mode === "coverage" && (
        <label className="grid gap-1.5">
          <span className={labelClass}>{t("coverageScope")}</span>
          <select
            className={fieldClassName}
            onChange={(event) =>
              onChange({
                scopeLevel: event.target
                  .value as GeographySelection["scopeLevel"],
              })
            }
            value={scope}
          >
            {coverageScopes.map((option) => (
              <option key={option} value={option}>
                {t(`scope.${option}`)}
              </option>
            ))}
          </select>
        </label>
      )}

      <GeographyField
        currentOption={currentOptions?.region}
        label={t("region")}
        locale={locale}
        onChange={(regionId) =>
          onChange(selection({ scopeLevel: scope, regionId }))
        }
        options={options.regions}
        selectedId={value.regionId}
      />

      {scope !== "region" && (
        <GeographyField
          currentOption={currentOptions?.province}
          hasParent={Boolean(value.regionId)}
          label={t("province")}
          locale={locale}
          onChange={(provincePrefectureId) =>
            onChange(
              selection({
                scopeLevel: scope,
                regionId: value.regionId,
                provincePrefectureId,
              }),
            )
          }
          options={options.provinces}
          selectedId={value.provincePrefectureId}
        />
      )}

      {(scope === "city" || scope === "neighborhood") && (
        <GeographyField
          currentOption={currentOptions?.city}
          hasParent={Boolean(value.provincePrefectureId)}
          label={t("city")}
          locale={locale}
          onChange={(cityId) =>
            onChange(
              selection({
                scopeLevel: scope,
                regionId: value.regionId,
                provincePrefectureId: value.provincePrefectureId,
                cityId,
              }),
            )
          }
          options={options.cities}
          selectedId={value.cityId}
        />
      )}

      {(scope === "neighborhood" || mode === "location") && (
        <GeographyField
          currentOption={currentOptions?.neighborhood}
          hasParent={Boolean(value.cityId)}
          label={
            mode === "location"
              ? `${t("neighborhood")} ${t("optional")}`
              : t("neighborhood")
          }
          locale={locale}
          onChange={(neighborhoodId) =>
            onChange(
              selection({
                scopeLevel: scope,
                regionId: value.regionId,
                provincePrefectureId: value.provincePrefectureId,
                cityId: value.cityId,
                neighborhoodId,
              }),
            )
          }
          options={options.neighborhoods}
          selectedId={value.neighborhoodId}
        />
      )}
    </div>
  );
}
