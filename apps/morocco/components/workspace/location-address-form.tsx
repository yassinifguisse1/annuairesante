"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import {
  GeographyScopeSelector,
  type GeographySelection,
} from "@/components/workspace/geography-scope-selector";
import {
  SettingsActionButton,
  SettingsFeedback,
  type useSettingsAction,
} from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import type { Id } from "@/convex/_generated/dataModel";

export type Address = {
  regionId: Id<"regions">;
  provincePrefectureId: Id<"provincesPrefectures">;
  cityId: Id<"cities">;
  neighborhoodId?: Id<"neighborhoods">;
  addressLine1: string;
  addressLine2?: string;
  postalCode?: string;
};

type PlaceName = { nameFr: string; nameAr: string; nameEn?: string };
type AddressRecord = Address & {
  region: PlaceName;
  provincePrefecture: PlaceName;
  city: PlaceName;
  neighborhood?: PlaceName;
};
type Feedback = ReturnType<typeof useSettingsAction>["feedback"];

export function LocationAddressForm({
  initial,
  children,
  embedded = false,
  additionalChanges = false,
  submitLabel,
  feedback,
  pending,
  onChange,
  onCancel,
  onSubmit,
}: {
  initial?: AddressRecord;
  children?: ReactNode;
  embedded?: boolean;
  additionalChanges?: boolean;
  submitLabel?: string;
  feedback?: Feedback;
  pending: boolean;
  onChange: () => void;
  onCancel: () => void;
  onSubmit: (address: Address, addressChanged: boolean) => Promise<unknown>;
}) {
  const t = useTranslations("provider");
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const [geo, setGeo] = useState<GeographySelection>(() => ({
    scopeLevel: "city",
    regionId: initial?.regionId,
    provincePrefectureId: initial?.provincePrefectureId,
    cityId: initial?.cityId,
    neighborhoodId: initial?.neighborhoodId,
  }));
  const [addressLine1, setAddressLine1] = useState(initial?.addressLine1 ?? "");
  const [addressLine2, setAddressLine2] = useState(initial?.addressLine2 ?? "");
  const [postalCode, setPostalCode] = useState(initial?.postalCode ?? "");
  const { regionId, provincePrefectureId, cityId, neighborhoodId } = geo;
  const changed =
    !initial ||
    regionId !== initial.regionId ||
    provincePrefectureId !== initial.provincePrefectureId ||
    cityId !== initial.cityId ||
    neighborhoodId !== initial.neighborhoodId ||
    addressLine1.trim() !== initial.addressLine1 ||
    addressLine2.trim() !== (initial.addressLine2 ?? "") ||
    postalCode.trim() !== (initial.postalCode ?? "");
  const ready =
    (changed || additionalChanges) &&
    Boolean(regionId && provincePrefectureId && cityId && addressLine1.trim());
  const currentOptions = initial
    ? {
        region: { ...initial.region, _id: initial.regionId },
        province: {
          ...initial.provincePrefecture,
          _id: initial.provincePrefectureId,
        },
        city: { ...initial.city, _id: initial.cityId },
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

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <form
      aria-busy={pending}
      aria-labelledby={embedded ? undefined : headingId}
      className={`grid min-w-0 gap-4 rounded-xl p-4 sm:p-5 ${embedded ? "bg-[#f5f9f7]" : "border border-[#dce6e3] bg-[#f7faf9]"}`}
      onChange={onChange}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!ready || pending || !regionId || !provincePrefectureId || !cityId)
          return;
        await onSubmit(
          {
            regionId,
            provincePrefectureId,
            cityId,
            ...(neighborhoodId ? { neighborhoodId } : {}),
            addressLine1: addressLine1.trim(),
            ...(addressLine2.trim()
              ? { addressLine2: addressLine2.trim() }
              : {}),
            ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
          },
          changed,
        );
      }}
    >
      {!embedded && (
        <h3
          className="font-semibold text-[#142d32]"
          id={headingId}
          ref={heading}
          tabIndex={-1}
        >
          {t(initial ? "locationSettings.editTitle" : "addLocation")}
        </h3>
      )}
      <fieldset className="grid min-w-0 gap-3" disabled={pending}>
        {children}
        <GeographyScopeSelector
          className="sm:grid-cols-2"
          currentOptions={currentOptions}
          mode="location"
          value={geo}
          onChange={setGeo}
        />
        <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
          {t("addressLine1")}
          <input
            autoComplete="address-line1"
            className={fieldClassName}
            dir="auto"
            maxLength={320}
            required
            value={addressLine1}
            onChange={(event) => setAddressLine1(event.target.value)}
          />
        </label>
        <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
          <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
            {t("locationSettings.addressLine2")} {t("optional")}
            <input
              autoComplete="address-line2"
              className={fieldClassName}
              dir="auto"
              maxLength={320}
              value={addressLine2}
              onChange={(event) => setAddressLine2(event.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
            {t("locationSettings.postalCode")} {t("optional")}
            <input
              autoComplete="postal-code"
              className={fieldClassName}
              dir="auto"
              maxLength={32}
              value={postalCode}
              onChange={(event) => setPostalCode(event.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <SettingsFeedback feedback={feedback ?? null} />
      <div className="flex flex-wrap justify-end gap-2 border-t border-[#dce6e3] pt-3">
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
          {submitLabel ??
            t(initial ? "locationSettings.saveAddress" : "addLocation")}
        </SettingsActionButton>
      </div>
    </form>
  );
}
