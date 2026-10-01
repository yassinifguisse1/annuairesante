import { pathnames } from "../routing/pathnames.ts";

export const PROFESSIONAL_SETTINGS_ITEMS = [
  { id: "profile", labelKey: "profile" },
  { id: "profession", labelKey: "profession" },
  { id: "services", labelKey: "services" },
  { id: "languages", labelKey: "languages" },
  { id: "locations", labelKey: "locations" },
  { id: "coverage", labelKey: "coverage" },
  { id: "contacts", labelKey: "contacts" },
  { id: "affiliations", labelKey: "affiliations" },
] as const;

export type ProfessionalSettingsSectionId =
  (typeof PROFESSIONAL_SETTINGS_ITEMS)[number]["id"];

const PROFESSIONAL_SETTINGS_SECTION_IDS = new Set<string>(
  PROFESSIONAL_SETTINGS_ITEMS.map((item) => item.id),
);

export function isProfessionalSettingsSection(
  value: string | null,
): value is ProfessionalSettingsSectionId {
  return value !== null && PROFESSIONAL_SETTINGS_SECTION_IDS.has(value);
}

export function professionalSettingsHref(
  slug: string,
  section: ProfessionalSettingsSectionId,
) {
  return `${pathnames.workspaceProfessional(slug)}?section=${section}`;
}
