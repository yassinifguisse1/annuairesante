import { RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { PublicDirectoryFilterForm } from "@/components/public-directory/public-directory-filter-form";
import { AppPageLink } from "@/components/routing/app-page-link";
import { SelectField as ShadcnSelectField } from "@/components/ui/select";
import type {
  PublicCompanyDirectoryFilters,
  PublicDirectoryCatalogs,
  PublicDirectoryOption,
  PublicProfessionalDirectoryFilters,
} from "@/domain/public-directory";

function localizedOptions(options: readonly PublicDirectoryOption[]) {
  return options.filter(
    (option): option is PublicDirectoryOption & { name: string } =>
      option.name !== null,
  );
}

function DirectorySelectField({
  id,
  label,
  name,
  emptyLabel,
  options,
  value,
}: {
  id: string;
  label: string;
  name: string;
  emptyLabel: string;
  options: readonly PublicDirectoryOption[];
  value?: string | undefined;
}) {
  return (
    <label className="grid gap-2 text-xs font-bold tracking-[0.06em] text-[#567176] uppercase">
      {label}
      <ShadcnSelectField
        className="min-h-11 w-full rounded-xl border border-[#142d3224] bg-white px-3 text-sm font-semibold tracking-normal text-[#142d32] normal-case focus-visible:outline-3 focus-visible:outline-[#087f7875]"
        defaultValue={value ?? ""}
        id={id}
        name={name}
        options={[
          { value: "", label: emptyLabel },
          ...localizedOptions(options).map((option) => ({
            value: option.slug,
            label: option.name,
          })),
        ]}
      />
    </label>
  );
}

function SearchField({
  id,
  value,
  label,
  placeholder,
}: {
  id: string;
  value?: string | undefined;
  label: string;
  placeholder: string;
}) {
  return (
    <label className="grid gap-2 text-xs font-bold tracking-[0.06em] text-[#567176] uppercase">
      {label}
      <input
        autoComplete="off"
        className="min-h-11 w-full rounded-xl border border-[#142d3224] bg-white px-3 text-sm font-normal tracking-normal text-[#142d32] normal-case placeholder:text-[#6b8185] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
        defaultValue={value ?? ""}
        id={id}
        maxLength={120}
        minLength={2}
        name="q"
        placeholder={placeholder}
        type="search"
      />
    </label>
  );
}

function VerifiedField({
  id,
  checked,
  label,
}: {
  id: string;
  checked: boolean;
  label: string;
}) {
  return (
    <label
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
      htmlFor={id}
    >
      <input
        className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        defaultChecked={checked}
        id={id}
        name="verified"
        type="checkbox"
        value="true"
      />
      {label}
    </label>
  );
}

function FormActions({
  action,
  applyLabel,
  resetLabel,
}: {
  action: `/${string}`;
  applyLabel: string;
  resetLabel: string;
}) {
  return (
    <div className="grid gap-2">
      <button
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-4 text-sm font-bold text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        type="submit"
      >
        {applyLabel}
      </button>
      <AppPageLink
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold text-[#567176] underline-offset-4 hover:text-[#09645f] hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
        href={action}
      >
        <RotateCcw aria-hidden="true" size={16} />
        {resetLabel}
      </AppPageLink>
    </div>
  );
}

export async function PublicProfessionalFiltersForm({
  action,
  catalogs,
  filters,
  idPrefix,
  lockedSpecialty = false,
  lockedPhysicalCity = false,
}: {
  action: `/${string}`;
  catalogs: PublicDirectoryCatalogs;
  filters: PublicProfessionalDirectoryFilters;
  idPrefix: string;
  lockedSpecialty?: boolean;
  lockedPhysicalCity?: boolean;
}) {
  const t = await getTranslations("publicDirectory");
  return (
    <PublicDirectoryFilterForm action={action} className="grid gap-5">
      <SearchField
        id={idPrefix + "-q"}
        label={t("searchLabel")}
        placeholder={t("professionalSearchPlaceholder")}
        value={filters.searchText}
      />
      <DirectorySelectField
        emptyLabel={t("allProfessions")}
        id={idPrefix + "-profession"}
        label={t("profession")}
        name="profession"
        options={catalogs.professions}
        value={filters.professionSlug}
      />
      {lockedSpecialty ? null : (
        <DirectorySelectField
          emptyLabel={t("allSpecialties")}
          id={idPrefix + "-specialty"}
          label={t("specialty")}
          name="specialty"
          options={catalogs.specialties}
          value={filters.specialtySlug}
        />
      )}
      <DirectorySelectField
        emptyLabel={t("allServices")}
        id={idPrefix + "-service"}
        label={t("service")}
        name="service"
        options={catalogs.services}
        value={filters.serviceSlug}
      />
      {lockedPhysicalCity ? null : (
        <DirectorySelectField
          emptyLabel={t("allCities")}
          id={idPrefix + "-city"}
          label={t("physicalCity")}
          name="city"
          options={catalogs.cities}
          value={filters.physicalCitySlug}
        />
      )}
      <DirectorySelectField
        emptyLabel={t("allServiceAreas")}
        id={idPrefix + "-service-area"}
        label={t("serviceArea")}
        name="serviceArea"
        options={catalogs.cities}
        value={filters.serviceAreaCitySlug}
      />
      <label className="grid gap-2 text-xs font-bold tracking-[0.06em] text-[#567176] uppercase">
        {t("language")}
        <ShadcnSelectField
          className="min-h-11 w-full rounded-xl border border-[#142d3224] bg-white px-3 text-sm font-semibold tracking-normal text-[#142d32] normal-case focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          defaultValue={filters.languageKey ?? ""}
          id={idPrefix + "-language"}
          name="language"
          options={[
            { value: "", label: t("allLanguages") },
            ...localizedOptions(catalogs.languages).map((language) => ({
              value: language.key,
              label: language.name,
            })),
          ]}
        />
      </label>
      {filters.specialtySlug && lockedSpecialty ? (
        <input name="specialty" type="hidden" value={filters.specialtySlug} />
      ) : null}
      {filters.physicalCitySlug && lockedPhysicalCity ? (
        <input name="city" type="hidden" value={filters.physicalCitySlug} />
      ) : null}
      <VerifiedField
        checked={filters.verified}
        id={idPrefix + "-verified"}
        label={t("verifiedProfessionals")}
      />
      <FormActions
        action={action}
        applyLabel={t("apply")}
        resetLabel={t("reset")}
      />
    </PublicDirectoryFilterForm>
  );
}

const COMPANY_CAPABILITIES = [
  "sale",
  "rental",
  "delivery",
  "installation",
  "maintenance",
] as const;

export async function PublicCompanyFiltersForm({
  action,
  catalogs,
  filters,
  idPrefix,
  lockedEquipment = false,
  lockedPhysicalCity = false,
  lockedService = false,
}: {
  action: `/${string}`;
  catalogs: PublicDirectoryCatalogs;
  filters: PublicCompanyDirectoryFilters;
  idPrefix: string;
  lockedEquipment?: boolean;
  lockedPhysicalCity?: boolean;
  lockedService?: boolean;
}) {
  const t = await getTranslations("publicDirectory");
  return (
    <PublicDirectoryFilterForm action={action} className="grid gap-5">
      <SearchField
        id={idPrefix + "-q"}
        label={t("searchLabel")}
        placeholder={t("companySearchPlaceholder")}
        value={filters.searchText}
      />
      <DirectorySelectField
        emptyLabel={t("allCategories")}
        id={idPrefix + "-category"}
        label={t("category")}
        name="activity"
        options={catalogs.companyCategories}
        value={filters.categorySlug}
      />
      {lockedService ? null : (
        <DirectorySelectField
          emptyLabel={t("allServices")}
          id={idPrefix + "-service"}
          label={t("service")}
          name="service"
          options={catalogs.services}
          value={filters.serviceSlug}
        />
      )}
      {lockedEquipment ? null : (
        <DirectorySelectField
          emptyLabel={t("allEquipment")}
          id={idPrefix + "-equipment"}
          label={t("equipment")}
          name="equipment"
          options={catalogs.equipmentTypes}
          value={filters.equipmentTypeSlug}
        />
      )}
      {lockedPhysicalCity ? null : (
        <DirectorySelectField
          emptyLabel={t("allCities")}
          id={idPrefix + "-city"}
          label={t("physicalCity")}
          name="city"
          options={catalogs.cities}
          value={filters.physicalCitySlug}
        />
      )}
      <DirectorySelectField
        emptyLabel={t("allServiceAreas")}
        id={idPrefix + "-service-area"}
        label={t("serviceArea")}
        name="serviceArea"
        options={catalogs.cities}
        value={filters.serviceAreaCitySlug}
      />
      {filters.serviceSlug && lockedService ? (
        <input name="service" type="hidden" value={filters.serviceSlug} />
      ) : null}
      {filters.equipmentTypeSlug && lockedEquipment ? (
        <input
          name="equipment"
          type="hidden"
          value={filters.equipmentTypeSlug}
        />
      ) : null}
      {filters.physicalCitySlug && lockedPhysicalCity ? (
        <input name="city" type="hidden" value={filters.physicalCitySlug} />
      ) : null}
      <VerifiedField
        checked={filters.verified}
        id={idPrefix + "-verified"}
        label={t("verifiedCompanies")}
      />
      <fieldset className="grid gap-1.5">
        <legend className="mb-2 text-xs font-bold tracking-[0.06em] text-[#567176] uppercase">
          {t("capabilities")}
        </legend>
        {COMPANY_CAPABILITIES.map((capability) => (
          <label
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-[#29464b] transition-colors hover:bg-[#eefaf7]"
            htmlFor={idPrefix + "-" + capability}
            key={capability}
          >
            <input
              className="size-5 shrink-0 accent-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              defaultChecked={filters[capability]}
              id={idPrefix + "-" + capability}
              name={capability}
              type="checkbox"
              value="true"
            />
            {capability === "sale"
              ? t("capability.sale")
              : capability === "rental"
                ? t("capability.rental")
                : capability === "delivery"
                  ? t("capability.delivery")
                  : capability === "installation"
                    ? t("capability.installation")
                    : t("capability.maintenance")}
          </label>
        ))}
      </fieldset>
      <FormActions
        action={action}
        applyLabel={t("apply")}
        resetLabel={t("reset")}
      />
    </PublicDirectoryFilterForm>
  );
}
