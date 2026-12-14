import { isValidSlug } from "@annuaire-sante/seo/slug";

import {
  resolveAdministrativeAccountRoute,
  resolveProviderEditorSection,
} from "../../domain/account-navigation.ts";
import { pathnames } from "../../routing/pathnames.ts";

export const postLoginLocales = ["fr", "ar", "en"] as const;
export type PostLoginLocale = (typeof postLoginLocales)[number];

const UNSAFE_SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const WORKSPACE_HOME = "/espace";
const PROFESSIONAL_WORKSPACE_PREFIX = "/espace/professionnel/";
const COMPANY_WORKSPACE_PREFIX = "/espace/entreprise/";
const ADMIN_WORKSPACE = "/espace/admin";
const adminDestinations = [
  [pathnames.workspaceAdminTeam, "teamAccess"],
  [pathnames.workspaceAdminVerification, "verification"],
  [pathnames.workspaceAdminClaims, "claims"],
  [pathnames.workspaceAdminProfessionals, "professionals"],
  [pathnames.workspaceAdminCompanies, "companies"],
  [pathnames.workspaceAdminLeads, "leads"],
  [pathnames.workspaceAdminRequests, "requests"],
  [pathnames.workspaceAdminImport, "imports"],
  [pathnames.workspaceAdminQuality, "quality"],
  [pathnames.workspaceAdminUsers, "users"],
  [pathnames.workspaceAdminGeography, "geography"],
  [pathnames.workspaceAdminTaxonomies, "taxonomies"],
  [ADMIN_WORKSPACE, "portal"],
] as const;

type ProviderReturnTo =
  | { kind: "professional"; path: string; slug: string; section?: "leads" | "members" }
  | { kind: "company"; path: string; slug: string; section?: "leads" | "members" };

export type ClassifiedPostLoginReturnTo =
  | { kind: "missing" }
  | { kind: "unsafe" }
  | { kind: "public"; path: string }
  | { kind: "workspace"; path: string }
  | ProviderReturnTo
  | {
      kind: "admin";
      path: string;
      section: (typeof adminDestinations)[number][1];
    };

export function isPostLoginLocale(value: string): value is PostLoginLocale {
  return (postLoginLocales as readonly string[]).includes(value);
}

export function workspaceFallback(locale: PostLoginLocale): string {
  return `/${locale}${WORKSPACE_HOME}`;
}

export function sanitizeExplicitReturnTo(
  value: string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;

  let candidate = value.trim();
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return null;
  }

  if (candidate.length === 0 || candidate.length > 512) return null;
  if (candidate.includes("\\") || candidate.includes("\0")) return null;
  if (candidate.includes("..") || /\s/.test(candidate)) return null;
  if (UNSAFE_SCHEME.test(candidate)) return null;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return null;
  if (
    candidate.includes("://") ||
    candidate.toLowerCase().includes("javascript:")
  ) {
    return null;
  }

  const [pathname = ""] = candidate.split(/[?#]/);
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return null;
  if (/%(?:2e|2f|5c)/i.test(pathname)) return null;

  const localeMatch = pathname.match(/^\/(fr|ar|en)(?:\/|$)/);
  if (localeMatch === null) return null;

  return candidate;
}

export function resolveDefaultAuthenticatedDestination(options: {
  locale: PostLoginLocale;
  hasAdminAccess: boolean;
}): string {
  const pathname = options.hasAdminAccess ? ADMIN_WORKSPACE : WORKSPACE_HOME;

  return `/${options.locale}${pathname}`;
}

function localeRelativePathname(path: string): string {
  const [pathname = ""] = path.split(/[?#]/);
  return pathname.replace(/^\/(fr|ar|en)(?=\/|$)/, "") || "/";
}

function firstPathSegment(prefix: string, relativePath: string): string | null {
  if (!relativePath.startsWith(prefix)) return null;
  const remainder = relativePath.slice(prefix.length);
  const [slug = ""] = remainder.split("/");
  if (slug.length === 0) return null;
  if (remainder !== slug && remainder !== `${slug}/`) return null;
  return slug;
}

function isAccountSettingsPath(localizedPath: string): boolean {
  const relative = localeRelativePathname(localizedPath);
  return (
    relative === pathnames.workspaceAccount ||
    relative === `${pathnames.workspaceAccount}/`
  );
}

/**
 * Administrative accounts use only the Administrative Workspace. Personal
 * settings open inside it; every other account path opens its overview.
 */
export function resolveAdministrativeAccountPath(localizedPath: string): string {
  const [, locale = "fr"] = localizedPath.split("/");
  return `/${locale}${resolveAdministrativeAccountRoute(localeRelativePathname(localizedPath))}`;
}

function matchesSection(path: string, section: string): boolean {
  return path === section || path.startsWith(`${section}/`);
}

export function getAccountEditorReturnTo(
  localizedPathname: string,
  params: Pick<URLSearchParams, "getAll" | "get">,
): ProviderReturnTo | null {
  if (!isAccountSettingsPath(localizedPathname)) return null;

  const professionals = params.getAll("professional");
  const companies = params.getAll("company");
  if (professionals.length + companies.length !== 1) return null;

  const kind = professionals.length === 1 ? "professional" : "company";
  const slug = professionals[0] ?? companies[0];
  if (!slug || !isValidSlug(slug)) return null;

  const section =
    resolveProviderEditorSection(kind, params.get("section")) ?? "profile";
  const selection = new URLSearchParams({
    [kind]: slug,
    section,
  });
  const path = `${localizedPathname.replace(/\/$/, "")}?${selection}`;
  return { kind, path, slug };
}

function getProviderReturnTo(path: string, relative: string): ProviderReturnTo | null {
  const privateProvider = relative.match(
    /^\/espace\/(professionnel|entreprise)\/([^/]+)\/(leads(?:\/[^/]+)?|members)\/?$/,
  );
  const [, provider, slug, section] = privateProvider ?? [];
  if (slug && isValidSlug(slug)) {
    if (section === "members") {
      return { kind: provider === "entreprise" ? "company" : "professional", path, slug, section: "members" };
    }
    if (section?.startsWith("leads")) {
      return { kind: provider === "entreprise" ? "company" : "professional", path, slug, section: "leads" };
    }
  }

  const professionalSlug = firstPathSegment(PROFESSIONAL_WORKSPACE_PREFIX, relative);
  if (professionalSlug !== null) return { kind: "professional", path, slug: professionalSlug };

  const companySlug = firstPathSegment(COMPANY_WORKSPACE_PREFIX, relative);
  if (companySlug !== null) return { kind: "company", path, slug: companySlug };

  return null;
}

export function classifyPostLoginReturnTo(
  value: string | null | undefined,
): ClassifiedPostLoginReturnTo {
  if (value === null || value === undefined || value.trim().length === 0) {
    return { kind: "missing" };
  }

  const path = sanitizeExplicitReturnTo(value);
  if (path === null) return { kind: "unsafe" };

  const relative = localeRelativePathname(path);
  if (isAccountSettingsPath(path)) {
    const { pathname, searchParams } = new URL(path, "https://example.invalid");
    if (searchParams.has("professional") || searchParams.has("company")) {
      return (
        getAccountEditorReturnTo(pathname, searchParams) ?? { kind: "unsafe" }
      );
    }
  }

  const providerReturnTo = getProviderReturnTo(path, relative);
  if (providerReturnTo !== null) return providerReturnTo;

  const adminDestination = adminDestinations.find(([target]) =>
    matchesSection(relative, target),
  );
  if (adminDestination) {
    return { kind: "admin", path, section: adminDestination[1] };
  }

  if (matchesSection(relative, WORKSPACE_HOME)) {
    return { kind: "workspace", path };
  }

  return { kind: "public", path };
}

export function shouldCaptureAutomaticReturnTo(localizedPath: string): boolean {
  const classified = classifyPostLoginReturnTo(localizedPath);
  return classified.kind === "public" || classified.kind === "workspace" ||
    ((classified.kind === "company" || classified.kind === "professional") && classified.section !== undefined);
}
