import { pathnames } from "../routing/pathnames.ts";

export const COMPANY_SETTINGS_ITEMS = [
  { id: "profile", labelKey: "profile" },
  { id: "categories", labelKey: "categories" },
  { id: "branches", labelKey: "branches" },
  { id: "services", labelKey: "services" },
  { id: "equipment", labelKey: "equipment" },
  { id: "coverage", labelKey: "coverage" },
  { id: "contacts", labelKey: "contacts" },
  { id: "affiliations", labelKey: "affiliations" },
] as const;

export type CompanySettingsSectionId =
  (typeof COMPANY_SETTINGS_ITEMS)[number]["id"];

const COMPANY_SETTINGS_SECTION_IDS = new Set<string>(
  COMPANY_SETTINGS_ITEMS.map((item) => item.id),
);

export function isCompanySettingsSection(
  value: string | null,
): value is CompanySettingsSectionId {
  return value !== null && COMPANY_SETTINGS_SECTION_IDS.has(value);
}

export function companySettingsHref(
  slug: string,
  section: CompanySettingsSectionId,
) {
  return `${pathnames.workspaceCompany(slug)}?section=${section}`;
}
