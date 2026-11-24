"use client";

import { useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { fieldClassName } from "@/components/workspace/workspace-styles";

const PAGE = { numItems: 64, cursor: null as string | null };

export type GeographySelection = {
  scopeLevel: "region" | "province_prefecture" | "city" | "neighborhood";
  regionId?: Id<"regions"> | undefined;
  provincePrefectureId?: Id<"provincesPrefectures"> | undefined;
  cityId?: Id<"cities"> | undefined;
  neighborhoodId?: Id<"neighborhoods"> | undefined;
};

type PlaceName = { nameFr: string; nameAr: string; nameEn?: string };
type GeographyOption = PlaceName & { _id: string };
type CurrentGeographyOptions = {
  region: GeographyOption;
  province?: GeographyOption;
  city?: GeographyOption;
  neighborhood?: GeographyOption;
};

function catalogLabel(
  record: { nameFr: string; nameAr: string; nameEn?: string },
  locale: AppLocale,
) {
  if (locale === "ar") return record.nameAr;
  if (locale === "en") return record.nameEn ?? record.nameFr;
  return record.nameFr;
}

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

export function GeographyScopeSelector({
  mode,
  value,
  onChange,
  currentOptions,
  className,
}: {
  mode: "location" | "coverage";
  value: GeographySelection;
  onChange: (value: GeographySelection) => void;
  currentOptions?: CurrentGeographyOptions | undefined;
  className?: string | undefined;
}) {
  const t = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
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

  const scopeOptions = useMemo(
    () =>
      mode === "location"
        ? (["city"] as const)
        : (["region", "province_prefecture", "city", "neighborhood"] as const),
    [mode],
  );

  const scope = mode === "location" ? "city" : value.scopeLevel;

  return (
    <div className={`grid gap-3 ${className ?? ""}`}>
      {mode === "coverage" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("coverageScope")}
          </span>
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
            {scopeOptions.map((option) => (
              <option key={option} value={option}>
                {t(`scope.${option}`)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="grid gap-1.5">
        <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
          {t("region")}
        </span>
        <select
          aria-busy={regions === undefined}
          className={fieldClassName}
          disabled={regions === undefined}
          onChange={(event) =>
            onChange(
              selection({
                scopeLevel: scope,
                ...(event.target.value
                  ? { regionId: event.target.value as Id<"regions"> }
                  : {}),
              }),
            )
          }
          value={value.regionId ?? ""}
        >
          <option value="">
            {regions === undefined
              ? t("settings.loadingOptions")
              : regions?.length === 0
                ? t("settings.noOptions")
                : t("selectPlaceholder")}
          </option>
          {withCurrentOption(
            regions,
            value.regionId,
            currentOptions?.region,
          ).map((region) => (
            <option key={region._id} value={region._id}>
              {catalogLabel(region, locale)}
            </option>
          ))}
        </select>
      </label>

      {scope !== "region" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("province")}
          </span>
          <select
            aria-busy={Boolean(value.regionId) && provinces === undefined}
            className={fieldClassName}
            disabled={!value.regionId || provinces === undefined}
            onChange={(event) =>
              onChange(
                selection({
                  scopeLevel: scope,
                  regionId: value.regionId,
                  ...(event.target.value
                    ? {
                        provincePrefectureId: event.target
                          .value as Id<"provincesPrefectures">,
                      }
                    : {}),
                }),
              )
            }
            value={value.provincePrefectureId ?? ""}
          >
            <option value="">
              {Boolean(value.regionId) && provinces === undefined
                ? t("settings.loadingOptions")
                : provinces?.page.length === 0
                  ? t("settings.noOptions")
                  : t("selectPlaceholder")}
            </option>
            {withCurrentOption(
              provinces?.page,
              value.provincePrefectureId,
              currentOptions?.province,
            ).map((province) => (
              <option key={province._id} value={province._id}>
                {catalogLabel(province, locale)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {scope === "city" || scope === "neighborhood" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("city")}
          </span>
          <select
            aria-busy={
              Boolean(value.provincePrefectureId) && cities === undefined
            }
            className={fieldClassName}
            disabled={!value.provincePrefectureId || cities === undefined}
            onChange={(event) =>
              onChange(
                selection({
                  scopeLevel: scope,
                  regionId: value.regionId,
                  provincePrefectureId: value.provincePrefectureId,
                  ...(event.target.value
                    ? { cityId: event.target.value as Id<"cities"> }
                    : {}),
                }),
              )
            }
            value={value.cityId ?? ""}
          >
            <option value="">
              {Boolean(value.provincePrefectureId) && cities === undefined
                ? t("settings.loadingOptions")
                : cities?.page.length === 0
                  ? t("settings.noOptions")
                  : t("selectPlaceholder")}
            </option>
            {withCurrentOption(
              cities?.page,
              value.cityId,
              currentOptions?.city,
            ).map((city) => (
              <option key={city._id} value={city._id}>
                {catalogLabel(city, locale)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {scope === "neighborhood" || mode === "location" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("neighborhood")} {mode === "location" ? t("optional") : ""}
          </span>
          <select
            aria-busy={Boolean(value.cityId) && neighborhoods === undefined}
            className={fieldClassName}
            disabled={!value.cityId || neighborhoods === undefined}
            onChange={(event) =>
              onChange(
                selection({
                  scopeLevel: scope,
                  regionId: value.regionId,
                  provincePrefectureId: value.provincePrefectureId,
                  cityId: value.cityId,
                  ...(event.target.value
                    ? {
                        neighborhoodId: event.target
                          .value as Id<"neighborhoods">,
                      }
                    : {}),
                }),
              )
            }
            value={value.neighborhoodId ?? ""}
          >
            <option value="">
              {Boolean(value.cityId) && neighborhoods === undefined
                ? t("settings.loadingOptions")
                : neighborhoods?.page.length === 0
                  ? t("settings.noOptions")
                  : t("selectPlaceholder")}
            </option>
            {withCurrentOption(
              neighborhoods?.page,
              value.neighborhoodId,
              currentOptions?.neighborhood,
            ).map((neighborhood) => (
              <option key={neighborhood._id} value={neighborhood._id}>
                {catalogLabel(neighborhood, locale)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}
