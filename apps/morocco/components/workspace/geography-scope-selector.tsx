"use client";

import { useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { SelectField } from "@/components/ui/select";
import { fieldClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";

const PAGE = { numItems: 64, cursor: null as string | null };

export type GeographySelection = {
  scopeLevel: "region" | "province_prefecture" | "city" | "neighborhood";
  regionId?: Id<"regions"> | undefined;
  provincePrefectureId?: Id<"provincesPrefectures"> | undefined;
  cityId?: Id<"cities"> | undefined;
  neighborhoodId?: Id<"neighborhoods"> | undefined;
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

export function GeographyScopeSelector({
  mode,
  value,
  onChange,
}: {
  mode: "location" | "coverage";
  value: GeographySelection;
  onChange: (value: GeographySelection) => void;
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
    <div className="grid gap-3">
      {mode === "coverage" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("coverageScope")}
          </span>
          <SelectField
            className={fieldClassName}
            onValueChange={(nextScope) =>
              onChange({
                scopeLevel: nextScope as GeographySelection["scopeLevel"],
              })
            }
            options={scopeOptions.map((option) => ({
              value: option,
              label: t(`scope.${option}`),
            }))}
            value={scope}
          />
        </label>
      ) : null}

      <label className="grid gap-1.5">
        <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
          {t("region")}
        </span>
        <SelectField
          className={fieldClassName}
          onValueChange={(regionId) =>
            onChange(
              selection({
                scopeLevel: scope,
                ...(regionId ? { regionId: regionId as Id<"regions"> } : {}),
              }),
            )
          }
          options={[
            { value: "", label: t("selectPlaceholder") },
            ...(regions ?? []).map((region) => ({
              value: region._id,
              label: catalogLabel(region, locale),
            })),
          ]}
          value={value.regionId ?? ""}
        />
      </label>

      {scope !== "region" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("province")}
          </span>
          <SelectField
            className={fieldClassName}
            disabled={!value.regionId}
            onValueChange={(provincePrefectureId) =>
              onChange(
                selection({
                  scopeLevel: scope,
                  regionId: value.regionId,
                  ...(provincePrefectureId
                    ? {
                        provincePrefectureId:
                          provincePrefectureId as Id<"provincesPrefectures">,
                      }
                    : {}),
                }),
              )
            }
            options={[
              { value: "", label: t("selectPlaceholder") },
              ...(provinces?.page ?? []).map((province) => ({
                value: province._id,
                label: catalogLabel(province, locale),
              })),
            ]}
            value={value.provincePrefectureId ?? ""}
          />
        </label>
      ) : null}

      {scope === "city" || scope === "neighborhood" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("city")}
          </span>
          <SelectField
            className={fieldClassName}
            disabled={!value.provincePrefectureId}
            onValueChange={(cityId) =>
              onChange(
                selection({
                  scopeLevel: scope,
                  regionId: value.regionId,
                  provincePrefectureId: value.provincePrefectureId,
                  ...(cityId
                    ? { cityId: cityId as Id<"cities"> }
                    : {}),
                }),
              )
            }
            options={[
              { value: "", label: t("selectPlaceholder") },
              ...(cities?.page ?? []).map((city) => ({
                value: city._id,
                label: catalogLabel(city, locale),
              })),
            ]}
            value={value.cityId ?? ""}
          />
        </label>
      ) : null}

      {scope === "neighborhood" || mode === "location" ? (
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("neighborhood")} {mode === "location" ? t("optional") : ""}
          </span>
          <SelectField
            className={fieldClassName}
            disabled={!value.cityId}
            onValueChange={(neighborhoodId) =>
              onChange(
                selection({
                  scopeLevel: scope,
                  regionId: value.regionId,
                  provincePrefectureId: value.provincePrefectureId,
                  cityId: value.cityId,
                  ...(neighborhoodId
                    ? {
                        neighborhoodId:
                          neighborhoodId as Id<"neighborhoods">,
                      }
                    : {}),
                }),
              )
            }
            options={[
              { value: "", label: t("selectPlaceholder") },
              ...(neighborhoods?.page ?? []).map((neighborhood) => ({
                value: neighborhood._id,
                label: catalogLabel(neighborhood, locale),
              })),
            ]}
            value={value.neighborhoodId ?? ""}
          />
        </label>
      ) : null}
    </div>
  );
}
