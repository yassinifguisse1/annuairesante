export const postLoginLocales = ["fr", "ar", "en"] as const;
export type PostLoginLocale = (typeof postLoginLocales)[number];

const UNSAFE_SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const WORKSPACE_HOME = "/espace";
const PROFESSIONAL_WORKSPACE_PREFIX = "/espace/professionnel/";
const COMPANY_WORKSPACE_PREFIX = "/espace/entreprise/";
const ADMIN_WORKSPACE = "/espace/admin";
const ADMIN_VERIFICATION = "/espace/admin/verification";
const ADMIN_CLAIMS = "/espace/admin/revendications";
const ADMIN_PROFESSIONALS = "/espace/admin/professionnels";
const ADMIN_COMPANIES = "/espace/admin/entreprises";

export type ClassifiedPostLoginReturnTo =
  | { kind: "missing" }
  | { kind: "unsafe" }
  | { kind: "public"; path: string }
  | { kind: "workspace"; path: string }
  | { kind: "professional"; path: string; slug: string }
  | { kind: "company"; path: string; slug: string }
  | {
      kind: "admin";
      path: string;
      section: "portal" | "verification" | "claims" | "professionals" | "companies";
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

export function classifyPostLoginReturnTo(
  value: string | null | undefined,
): ClassifiedPostLoginReturnTo {
  if (value === null || value === undefined || value.trim().length === 0) {
    return { kind: "missing" };
  }

  const path = sanitizeExplicitReturnTo(value);
  if (path === null) return { kind: "unsafe" };

  const relative = localeRelativePathname(path);

  const professionalSlug = firstPathSegment(
    PROFESSIONAL_WORKSPACE_PREFIX,
    relative,
  );
  if (professionalSlug !== null) {
    return { kind: "professional", path, slug: professionalSlug };
  }

  const companySlug = firstPathSegment(COMPANY_WORKSPACE_PREFIX, relative);
  if (companySlug !== null) {
    return { kind: "company", path, slug: companySlug };
  }

  if (
    relative === ADMIN_VERIFICATION ||
    relative.startsWith(`${ADMIN_VERIFICATION}/`)
  ) {
    return { kind: "admin", path, section: "verification" };
  }
  if (relative === ADMIN_CLAIMS || relative.startsWith(`${ADMIN_CLAIMS}/`)) {
    return { kind: "admin", path, section: "claims" };
  }
  if (
    relative === ADMIN_PROFESSIONALS ||
    relative.startsWith(`${ADMIN_PROFESSIONALS}/`)
  ) {
    return { kind: "admin", path, section: "professionals" };
  }
  if (
    relative === ADMIN_COMPANIES ||
    relative.startsWith(`${ADMIN_COMPANIES}/`)
  ) {
    return { kind: "admin", path, section: "companies" };
  }
  if (
    relative === ADMIN_WORKSPACE ||
    relative.startsWith(`${ADMIN_WORKSPACE}/`)
  ) {
    return { kind: "admin", path, section: "portal" };
  }

  if (
    relative === WORKSPACE_HOME ||
    relative.startsWith(`${WORKSPACE_HOME}/`)
  ) {
    return { kind: "workspace", path };
  }

  return { kind: "public", path };
}

export function shouldCaptureAutomaticReturnTo(
  localizedPath: string,
): boolean {
  const classified = classifyPostLoginReturnTo(localizedPath);
  return (
    classified.kind === "public" || classified.kind === "workspace"
  );
}
