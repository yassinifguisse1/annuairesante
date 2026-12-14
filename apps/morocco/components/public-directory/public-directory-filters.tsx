import {
  CalendarClock,
  ChevronDown,
  Search,
  ShieldCheck,
  ShoppingBag,
  X,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { PublicDirectoryFilterForm } from "@/components/public-directory/public-directory-filter-form";
import { AppPageLink } from "@/components/routing/app-page-link";
import type {
  PublicCompanyDirectoryFilters,
  PublicDirectoryCatalogs,
  PublicDirectoryOption,
  PublicProfessionalDirectoryFilters,
} from "@/domain/public-directory";
import {
  serializePublicCompanyDirectoryParams,
  serializePublicProfessionalDirectoryParams,
} from "@/routing/filters";
import { withSearchParams } from "@/routing/routes";

function localizedOptions(options: readonly PublicDirectoryOption[]) {
  return options.filter(
    (option): option is PublicDirectoryOption & { name: string } =>
      option.name !== null,
  );
}

function SelectField({
  id,
  label,
  name,
  emptyLabel,
  options,
  value,
  valueKey = "slug",
}: {
  id: string;
  label: string;
  name: string;
  emptyLabel: string;
  options: readonly PublicDirectoryOption[];
  value?: string | undefined;
  /** Languages are keyed by `key`, every other catalog by `slug`. */
  valueKey?: "slug" | "key";
}) {
  return (
    <div className="grid gap-1.5">
      <label
        className="text-[0.8rem] font-semibold text-[#29464b]"
        htmlFor={id}
      >
        {label}
      </label>
      <div className="relative">
        <select
          className="h-11 w-full cursor-pointer appearance-none rounded-xl bg-[#f3f8f7] ps-3 pe-9 text-sm font-semibold text-[#142d32] shadow-[inset_0_0_0_1px_rgba(20,45,50,0.06)] transition-[background-color,box-shadow] duration-150 hover:bg-[#ecf4f2] focus-visible:shadow-[inset_0_0_0_1.5px_rgba(8,127,120,0.6)] focus-visible:outline-none data-[active=true]:bg-[#e2f2ee] data-[active=true]:text-[#09645f] data-[active=true]:shadow-[inset_0_0_0_1px_rgba(8,127,120,0.25)]"
          data-active={value ? "true" : undefined}
          key={value ?? ""}
          defaultValue={value ?? ""}
          id={id}
          name={name}
        >
          <option value="">{emptyLabel}</option>
          {localizedOptions(options).map((option) => (
            <option key={option.key} value={option[valueKey]}>
              {option.name}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[#567176]"
          size={16}
          strokeWidth={2}
        />
      </div>
    </div>
  );
}

function FilterGroup({
  legend,
  children,
}: {
  legend: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="m-0 grid gap-3.5 border-0 border-t border-[#142d320f] p-0 pt-5 first:border-t-0 first:pt-0">
      <legend className="float-left mb-3.5 w-full p-0 text-[0.7rem] font-bold tracking-[0.08em] text-[#6b8185] uppercase">
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

function VerifiedSwitch({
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
      className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#f3f8f7] px-3 text-sm font-semibold text-[#142d32] shadow-[inset_0_0_0_1px_rgba(20,45,50,0.06)] transition-colors duration-150 hover:bg-[#ecf4f2]"
      htmlFor={id}
    >
      <span className="flex items-center gap-2">
        <ShieldCheck
          aria-hidden="true"
          className="shrink-0 text-[#087f78]"
          size={17}
          strokeWidth={2}
        />
        {label}
      </span>
      <input
        className="peer sr-only"
        key={String(checked)}
        defaultChecked={checked}
        id={id}
        name="verified"
        role="switch"
        type="checkbox"
        value="true"
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 shrink-0 rounded-full bg-[#c9d6d4] transition-colors duration-150 peer-checked:bg-[#087f78] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#087f7875] after:absolute after:start-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-[0_1px_3px_rgba(17,32,31,0.25)] after:transition-transform after:duration-150 peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4"
      />
    </label>
  );
}

function ToggleChip({
  id,
  name,
  checked,
  label,
}: {
  id: string;
  name: string;
  checked: boolean;
  label: string;
}) {
  return (
    <label className="cursor-pointer" htmlFor={id}>
      <input
        className="peer sr-only"
        key={String(checked)}
        defaultChecked={checked}
        id={id}
        name={name}
        type="checkbox"
        value="true"
      />
      <span className="inline-flex min-h-9 items-center rounded-full bg-[#f3f8f7] px-3.5 text-[0.82rem] font-semibold text-[#29464b] shadow-[inset_0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,color] duration-150 select-none peer-checked:bg-[#11201f] peer-checked:text-white peer-checked:shadow-none peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#087f7875] hover:bg-[#ecf4f2] peer-checked:hover:bg-[#11201f]">
        {label}
      </span>
    </label>
  );
}

function SubmitButton({ label }: { label: string }) {
  return (
    <button
      className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-4 text-sm font-bold text-white transition-[background-color,scale] duration-150 group-data-[auto=true]:hidden hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
      type="submit"
    >
      {label}
    </button>
  );
}

function HiddenParams({ params }: { params: URLSearchParams }) {
  return (
    <>
      {[...params.entries()].map(([name, value]) => (
        <input key={name} name={name} type="hidden" value={value} />
      ))}
    </>
  );
}

/**
 * Name search shown in the directory header. It keeps every other active
 * filter as hidden fields, so searching never drops the visitor's filters.
 */
export async function DirectoryNameSearch({
  action,
  placeholder,
  value,
  keep,
}: {
  action: `/${string}`;
  placeholder: string;
  value?: string | undefined;
  keep: URLSearchParams;
}) {
  const t = await getTranslations("publicDirectory");
  keep.delete("q");
  keep.delete("cursor");
  return (
    <PublicDirectoryFilterForm
      action={action}
      ariaLabel={t("searchLabel")}
      className="mt-6 flex max-w-[44rem] items-center gap-2 rounded-[1.4rem] bg-white p-1.5 shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_14px_34px_rgba(35,65,67,0.08)]"
      role="search"
    >
      <label className="sr-only" htmlFor="directory-name-search">
        {t("searchLabel")}
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#567176]"
          size={18}
          strokeWidth={2}
        />
        <input
          autoComplete="off"
          className="h-12 w-full rounded-[1rem] bg-transparent ps-11 pe-3 text-[0.95rem] text-[#142d32] placeholder:text-[#6b8185] focus-visible:bg-[#f3f8f7] focus-visible:outline-none"
          key={value ?? ""}
          defaultValue={value ?? ""}
          id="directory-name-search"
          maxLength={120}
          minLength={2}
          name="q"
          placeholder={placeholder}
          type="search"
        />
      </div>
      <HiddenParams params={keep} />
      <button
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-[1rem] bg-[#087f78] px-5 text-sm font-bold text-white transition-[background-color,scale] duration-150 hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
        type="submit"
      >
        <Search
          aria-hidden="true"
          className="min-[480px]:hidden"
          size={18}
          strokeWidth={2}
        />
        <span className="max-[479px]:sr-only">{t("searchSubmit")}</span>
      </button>
    </PublicDirectoryFilterForm>
  );
}

export async function PublicProfessionalFiltersForm({
  action,
  catalogs,
  filters,
  idPrefix,
  autoSubmit = false,
  lockedSpecialty = false,
  lockedPhysicalCity = false,
}: {
  action: `/${string}`;
  catalogs: PublicDirectoryCatalogs;
  filters: PublicProfessionalDirectoryFilters;
  idPrefix: string;
  autoSubmit?: boolean;
  lockedSpecialty?: boolean;
  lockedPhysicalCity?: boolean;
}) {
  const t = await getTranslations("publicDirectory");
  return (
    <PublicDirectoryFilterForm
      action={action}
      autoSubmit={autoSubmit}
      className="group grid gap-5"
    >
      {filters.searchText ? (
        <input name="q" type="hidden" value={filters.searchText} />
      ) : null}
      <FilterGroup legend={t("groupCare")}>
        <SelectField
          emptyLabel={t("allProfessions")}
          id={idPrefix + "-profession"}
          label={t("profession")}
          name="profession"
          options={catalogs.professions}
          value={filters.professionSlug}
        />
        {lockedSpecialty ? null : (
          <SelectField
            emptyLabel={t("allSpecialties")}
            id={idPrefix + "-specialty"}
            label={t("specialty")}
            name="specialty"
            options={catalogs.specialties}
            value={filters.specialtySlug}
          />
        )}
        <SelectField
          emptyLabel={t("allServices")}
          id={idPrefix + "-service"}
          label={t("service")}
          name="service"
          options={catalogs.services}
          value={filters.serviceSlug}
        />
      </FilterGroup>
      <FilterGroup legend={t("groupLocation")}>
        {lockedPhysicalCity ? null : (
          <SelectField
            emptyLabel={t("allCities")}
            id={idPrefix + "-city"}
            label={t("physicalCity")}
            name="city"
            options={catalogs.cities}
            value={filters.physicalCitySlug}
          />
        )}
        <SelectField
          emptyLabel={t("allServiceAreas")}
          id={idPrefix + "-service-area"}
          label={t("serviceArea")}
          name="serviceArea"
          options={catalogs.cities}
          value={filters.serviceAreaCitySlug}
        />
      </FilterGroup>
      <FilterGroup legend={t("groupMore")}>
        <SelectField
          emptyLabel={t("allLanguages")}
          id={idPrefix + "-language"}
          label={t("language")}
          name="language"
          options={catalogs.languages}
          value={filters.languageKey}
          valueKey="key"
        />
        <VerifiedSwitch
          checked={filters.verified}
          id={idPrefix + "-verified"}
          label={t("verifiedProfessionals")}
        />
      </FilterGroup>
      {filters.specialtySlug && lockedSpecialty ? (
        <input name="specialty" type="hidden" value={filters.specialtySlug} />
      ) : null}
      {filters.physicalCitySlug && lockedPhysicalCity ? (
        <input name="city" type="hidden" value={filters.physicalCitySlug} />
      ) : null}
      <SubmitButton label={t("apply")} />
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
  autoSubmit = false,
  lockedCategory = false,
  lockedEquipment = false,
  lockedPhysicalCity = false,
  lockedService = false,
}: {
  action: `/${string}`;
  catalogs: PublicDirectoryCatalogs;
  filters: PublicCompanyDirectoryFilters;
  idPrefix: string;
  autoSubmit?: boolean;
  lockedCategory?: boolean;
  lockedEquipment?: boolean;
  lockedPhysicalCity?: boolean;
  lockedService?: boolean;
}) {
  const t = await getTranslations("publicDirectory");
  return (
    <PublicDirectoryFilterForm
      action={action}
      autoSubmit={autoSubmit}
      className="group grid gap-5"
    >
      {filters.searchText ? (
        <input name="q" type="hidden" value={filters.searchText} />
      ) : null}
      <FilterGroup legend={t("groupActivity")}>
        {lockedCategory ? null : (
          <SelectField
            emptyLabel={t("allCategories")}
            id={idPrefix + "-category"}
            label={t("category")}
            name="activity"
            options={catalogs.companyCategories}
            value={filters.categorySlug}
          />
        )}
        {lockedEquipment ? null : (
          <SelectField
            emptyLabel={t("allEquipment")}
            id={idPrefix + "-equipment"}
            label={t("equipment")}
            name="equipment"
            options={catalogs.equipmentTypes}
            value={filters.equipmentTypeSlug}
          />
        )}
        {lockedService ? null : (
          <SelectField
            emptyLabel={t("allServices")}
            id={idPrefix + "-service"}
            label={t("service")}
            name="service"
            options={catalogs.services}
            value={filters.serviceSlug}
          />
        )}
      </FilterGroup>
      <FilterGroup legend={t("capabilities")}>
        <div className="flex flex-wrap gap-1.5">
          {COMPANY_CAPABILITIES.map((capability) => (
            <ToggleChip
              checked={filters[capability]}
              id={idPrefix + "-" + capability}
              key={capability}
              label={t(`capability.${capability}`)}
              name={capability}
            />
          ))}
        </div>
      </FilterGroup>
      <FilterGroup legend={t("groupLocation")}>
        {lockedPhysicalCity ? null : (
          <SelectField
            emptyLabel={t("allCities")}
            id={idPrefix + "-city"}
            label={t("physicalCity")}
            name="city"
            options={catalogs.cities}
            value={filters.physicalCitySlug}
          />
        )}
        <SelectField
          emptyLabel={t("allServiceAreas")}
          id={idPrefix + "-service-area"}
          label={t("serviceArea")}
          name="serviceArea"
          options={catalogs.cities}
          value={filters.serviceAreaCitySlug}
        />
      </FilterGroup>
      <FilterGroup legend={t("groupMore")}>
        <VerifiedSwitch
          checked={filters.verified}
          id={idPrefix + "-verified"}
          label={t("verifiedCompanies")}
        />
      </FilterGroup>
      {filters.categorySlug && lockedCategory ? (
        <input name="activity" type="hidden" value={filters.categorySlug} />
      ) : null}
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
      <SubmitButton label={t("apply")} />
    </PublicDirectoryFilterForm>
  );
}

export type ActiveFilterChip = { key: string; label: string; href: string };

function optionName(
  options: readonly PublicDirectoryOption[],
  value: string | undefined,
  valueKey: "slug" | "key" = "slug",
) {
  if (!value) return null;
  return options.find((option) => option[valueKey] === value)?.name ?? value;
}

/** One removable chip per filter the visitor chose (locked page filters excluded). */
export async function professionalFilterChips(options: {
  path: `/${string}`;
  filters: PublicProfessionalDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
  lockedSpecialty?: boolean;
  lockedPhysicalCity?: boolean;
}): Promise<ActiveFilterChip[]> {
  const t = await getTranslations("publicDirectory");
  const { path, filters, catalogs } = options;
  const without = (patch: Partial<PublicProfessionalDirectoryFilters>) =>
    withSearchParams(
      path,
      serializePublicProfessionalDirectoryParams({
        filters: { ...filters, ...patch },
      }),
    );
  const chips: Array<ActiveFilterChip | null> = [
    filters.searchText
      ? {
          key: "q",
          label: t("searchChip", { text: filters.searchText }),
          href: without({ searchText: undefined }),
        }
      : null,
    filters.professionSlug
      ? {
          key: "profession",
          label: optionName(catalogs.professions, filters.professionSlug)!,
          href: without({ professionSlug: undefined }),
        }
      : null,
    filters.specialtySlug && !options.lockedSpecialty
      ? {
          key: "specialty",
          label: optionName(catalogs.specialties, filters.specialtySlug)!,
          href: without({ specialtySlug: undefined }),
        }
      : null,
    filters.serviceSlug
      ? {
          key: "service",
          label: optionName(catalogs.services, filters.serviceSlug)!,
          href: without({ serviceSlug: undefined }),
        }
      : null,
    filters.physicalCitySlug && !options.lockedPhysicalCity
      ? {
          key: "city",
          label: optionName(catalogs.cities, filters.physicalCitySlug)!,
          href: without({ physicalCitySlug: undefined }),
        }
      : null,
    filters.serviceAreaCitySlug
      ? {
          key: "serviceArea",
          label: t("serviceAreaChip", {
            city: optionName(catalogs.cities, filters.serviceAreaCitySlug)!,
          }),
          href: without({ serviceAreaCitySlug: undefined }),
        }
      : null,
    filters.languageKey
      ? {
          key: "language",
          label: optionName(catalogs.languages, filters.languageKey, "key")!,
          href: without({ languageKey: undefined }),
        }
      : null,
    filters.verified
      ? {
          key: "verified",
          label: t("verified"),
          href: without({ verified: false }),
        }
      : null,
  ];
  return chips.filter((chip): chip is ActiveFilterChip => chip !== null);
}

export async function companyFilterChips(options: {
  path: `/${string}`;
  filters: PublicCompanyDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
  lockedCategory?: boolean;
  lockedEquipment?: boolean;
  lockedPhysicalCity?: boolean;
  lockedService?: boolean;
}): Promise<ActiveFilterChip[]> {
  const t = await getTranslations("publicDirectory");
  const { path, filters, catalogs } = options;
  const without = (patch: Partial<PublicCompanyDirectoryFilters>) =>
    withSearchParams(
      path,
      serializePublicCompanyDirectoryParams({
        filters: { ...filters, ...patch },
      }),
    );
  const chips: Array<ActiveFilterChip | null> = [
    filters.searchText
      ? {
          key: "q",
          label: t("searchChip", { text: filters.searchText }),
          href: without({ searchText: undefined }),
        }
      : null,
    filters.categorySlug && !options.lockedCategory
      ? {
          key: "activity",
          label: optionName(catalogs.companyCategories, filters.categorySlug)!,
          href: without({ categorySlug: undefined }),
        }
      : null,
    filters.equipmentTypeSlug && !options.lockedEquipment
      ? {
          key: "equipment",
          label: optionName(
            catalogs.equipmentTypes,
            filters.equipmentTypeSlug,
          )!,
          href: without({ equipmentTypeSlug: undefined }),
        }
      : null,
    filters.serviceSlug && !options.lockedService
      ? {
          key: "service",
          label: optionName(catalogs.services, filters.serviceSlug)!,
          href: without({ serviceSlug: undefined }),
        }
      : null,
    ...COMPANY_CAPABILITIES.map((capability) =>
      filters[capability]
        ? {
            key: capability,
            label: t(`capability.${capability}`),
            href: without({ [capability]: false }),
          }
        : null,
    ),
    filters.physicalCitySlug && !options.lockedPhysicalCity
      ? {
          key: "city",
          label: optionName(catalogs.cities, filters.physicalCitySlug)!,
          href: without({ physicalCitySlug: undefined }),
        }
      : null,
    filters.serviceAreaCitySlug
      ? {
          key: "serviceArea",
          label: t("serviceAreaChip", {
            city: optionName(catalogs.cities, filters.serviceAreaCitySlug)!,
          }),
          href: without({ serviceAreaCitySlug: undefined }),
        }
      : null,
    filters.verified
      ? {
          key: "verified",
          label: t("verified"),
          href: without({ verified: false }),
        }
      : null,
  ];
  return chips.filter((chip): chip is ActiveFilterChip => chip !== null);
}

export async function ActiveFilterChips({
  chips,
  clearHref,
}: {
  chips: readonly ActiveFilterChip[];
  clearHref: string;
}) {
  if (chips.length === 0) return null;
  const t = await getTranslations("publicDirectory");
  return (
    <div
      aria-label={t("activeFilters")}
      className="flex flex-wrap items-center gap-2"
      role="group"
    >
      {chips.map((chip) => (
        <AppPageLink
          aria-label={t("removeFilter", { label: chip.label })}
          className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-[#e2f2ee] ps-3.5 pe-2.5 text-[0.82rem] font-semibold text-[#09645f] transition-[background-color,scale] duration-150 hover:bg-[#d3ebe5] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
          href={chip.href}
          key={chip.key}
          scroll={false}
        >
          <span className="truncate">{chip.label}</span>
          <X
            aria-hidden="true"
            className="shrink-0"
            size={14}
            strokeWidth={2.25}
          />
        </AppPageLink>
      ))}
      <AppPageLink
        className="inline-flex min-h-9 items-center px-2 text-[0.82rem] font-semibold text-[#567176] underline-offset-4 hover:text-[#09645f] hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
        href={clearHref}
        scroll={false}
      >
        {t("clearAll")}
      </AppPageLink>
    </div>
  );
}

/** Categories shown as one-tap shortcuts in the companies header. */
const MAX_QUICK_CATEGORIES = 5;

/**
 * One-tap shortcuts for what visitors look for most: a company category, or
 * equipment to buy or rent. Each chip toggles its filter and keeps the rest.
 */
export async function CompanyQuickFilters({
  path,
  filters,
  catalogs,
}: {
  path: `/${string}`;
  filters: PublicCompanyDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
}) {
  const t = await getTranslations("publicDirectory");
  const href = (patch: Partial<PublicCompanyDirectoryFilters>) =>
    withSearchParams(
      path,
      serializePublicCompanyDirectoryParams({
        filters: { ...filters, ...patch },
      }),
    );
  const chips: QuickFilterChip[] = [
    {
      key: "sale",
      label: t("forSale"),
      active: filters.sale,
      href: href({ sale: !filters.sale }),
      icon: ShoppingBag,
    },
    {
      key: "rental",
      label: t("forRent"),
      active: filters.rental,
      href: href({ rental: !filters.rental }),
      icon: CalendarClock,
    },
    ...localizedOptions(catalogs.companyCategories)
      .slice(0, MAX_QUICK_CATEGORIES)
      .map((category) => {
        const active = filters.categorySlug === category.slug;
        return {
          key: `activity-${category.slug}`,
          label: category.name,
          active,
          href: href({ categorySlug: active ? undefined : category.slug }),
          icon: null,
        };
      }),
  ];
  return <QuickFilterNav chips={chips} label={t("quickFilters")} />;
}

export type QuickFilterChip = {
  key: string;
  label: string;
  active: boolean;
  href: string;
  icon: typeof ShieldCheck | null;
};

export function QuickFilterNav({
  chips,
  label,
}: {
  chips: readonly QuickFilterChip[];
  label: string;
}) {
  const t = { quickFilters: label };
  return (
    <nav aria-label={t.quickFilters} className="mt-4">
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {chips.map(({ key, label, active, href: chipHref, icon: Icon }) => (
          <li key={key}>
            <AppPageLink
              aria-current={active ? "true" : undefined}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/80 px-3.5 text-[0.82rem] font-semibold text-[#29464b] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,color,scale] duration-150 hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] aria-[current=true]:bg-[#11201f] aria-[current=true]:text-white aria-[current=true]:shadow-none"
              href={chipHref}
              scroll={false}
            >
              {Icon ? (
                <Icon aria-hidden="true" size={14} strokeWidth={2} />
              ) : null}
              {label}
            </AppPageLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Professions shown as shortcuts in the professionals header. */
const MAX_QUICK_PROFESSIONS = 6;

/** One-tap shortcuts: verified only, then the main professions. */
export async function ProfessionalQuickFilters({
  path,
  filters,
  catalogs,
}: {
  path: `/${string}`;
  filters: PublicProfessionalDirectoryFilters;
  catalogs: PublicDirectoryCatalogs;
}) {
  const t = await getTranslations("publicDirectory");
  const href = (patch: Partial<PublicProfessionalDirectoryFilters>) =>
    withSearchParams(
      path,
      serializePublicProfessionalDirectoryParams({
        filters: { ...filters, ...patch },
      }),
    );
  const chips: QuickFilterChip[] = [
    {
      key: "verified",
      label: t("verifiedOnly"),
      active: filters.verified,
      href: href({ verified: !filters.verified }),
      icon: ShieldCheck,
    },
    ...localizedOptions(catalogs.professions)
      .slice(0, MAX_QUICK_PROFESSIONS)
      .map((profession) => {
        const active = filters.professionSlug === profession.slug;
        return {
          key: `profession-${profession.slug}`,
          label: profession.name,
          active,
          href: href({
            professionSlug: active ? undefined : profession.slug,
            // A specialty belongs to one profession; drop it when switching.
            specialtySlug: active ? filters.specialtySlug : undefined,
          }),
          icon: null,
        };
      }),
  ];
  return <QuickFilterNav chips={chips} label={t("quickFilters")} />;
}
