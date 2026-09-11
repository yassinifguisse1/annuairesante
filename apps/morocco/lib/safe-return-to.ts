import { defaultLocale, isSupportedLocale, type AppLocale } from "../i18n/locales.ts";
import { pathnames } from "../routing/pathnames.ts";

const UNSAFE_SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function workspaceFallback(locale: AppLocale): string {
  return `/${locale}${pathnames.workspaceHome}`;
}

export function resolveAppLocaleFromPath(pathname: string): AppLocale {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  return isSupportedLocale(first) ? first : defaultLocale;
}

export function sanitizeReturnTo(
  value: string | null | undefined,
  locale: AppLocale,
): string {
  const fallback = workspaceFallback(locale);
  if (value === null || value === undefined) return fallback;

  let candidate = value.trim();
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return fallback;
  }

  if (candidate.length === 0 || candidate.length > 512) return fallback;
  if (candidate.includes("\\") || candidate.includes("\0")) return fallback;
  if (candidate.includes("..") || /\s/.test(candidate)) return fallback;
  if (UNSAFE_SCHEME.test(candidate)) return fallback;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (candidate.includes("://") || candidate.toLowerCase().includes("javascript:")) {
    return fallback;
  }

  const [pathname = ""] = candidate.split(/[?#]/);
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return fallback;

  const localeMatch = pathname.match(/^\/(fr|ar|en)(?:\/|$)/);
  if (localeMatch === null) return fallback;

  return candidate;
}

export function toLocaleRelativePath(
  localizedPath: string,
  locale: AppLocale,
): string {
  const prefix = `/${locale}`;
  if (localizedPath === prefix) return "/";
  if (localizedPath.startsWith(`${prefix}/`)) {
    return localizedPath.slice(prefix.length);
  }
  return pathnames.workspaceHome;
}

export function buildLocalizedPath(locale: AppLocale, pathname: string): string {
  return pathname.startsWith("/")
    ? `/${locale}${pathname}`
    : `/${locale}/${pathname}`;
}

export function buildSignInHref(options: {
  locale: AppLocale;
  mode?: "register";
  returnTo?: string;
}): string {
  const params = new URLSearchParams();
  if (options.mode === "register") params.set("mode", "register");
  if (options.returnTo) {
    params.set("returnTo", sanitizeReturnTo(options.returnTo, options.locale));
  }
  const query = params.toString();
  return query
    ? `${pathnames.signIn}?${query}`
    : pathnames.signIn;
}

export function buildAddActivityHref(options: {
  locale: AppLocale;
  isAuthenticated: boolean;
}): string {
  if (options.isAuthenticated) return pathnames.workspaceOnboarding;
  return buildSignInHref({
    locale: options.locale,
    mode: "register",
    returnTo: buildLocalizedPath(options.locale, pathnames.workspaceOnboarding),
  });
}
