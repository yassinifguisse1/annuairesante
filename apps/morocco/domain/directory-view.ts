export const DIRECTORY_VIEW_MODES = ["list", "grid"] as const;

export type DirectoryViewMode = (typeof DIRECTORY_VIEW_MODES)[number];

export const DEFAULT_DIRECTORY_VIEW_MODE: DirectoryViewMode = "list";

export const DIRECTORY_VIEW_STORAGE_KEY = "annuaire-directory-view";

export function isDirectoryViewMode(
  value: unknown,
): value is DirectoryViewMode {
  return value === "list" || value === "grid";
}

export function parseDirectoryViewMode(
  value: string | null | undefined,
): DirectoryViewMode {
  return isDirectoryViewMode(value) ? value : DEFAULT_DIRECTORY_VIEW_MODE;
}
