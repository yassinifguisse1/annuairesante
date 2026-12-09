import {
  defaultLocale,
  isSupportedLocale,
  type AppLocale,
} from "../i18n/locales.ts";
import { pathnames } from "../routing/pathnames.ts";
import {
  classifyPostLoginReturnTo,
  getAccountEditorReturnTo,
  resolveAdministrativeAccountPath,
  resolveDefaultAuthenticatedDestination as resolveCapabilityDestination,
  sanitizeExplicitReturnTo,
  shouldCaptureAutomaticReturnTo,
  workspaceFallback,
} from "../convex/workspace/postLoginDestination.ts";

export {
  classifyPostLoginReturnTo,
  sanitizeExplicitReturnTo,
  shouldCaptureAutomaticReturnTo,
};

export function resolveAppLocaleFromPath(pathname: string): AppLocale {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  return isSupportedLocale(first) ? first : defaultLocale;
}

/** Resolve the destination for signed-in users unless sign-out is in progress. */
export function resolveAuthRouteIntent(options: {
  requestedReturnTo: string | null;
  isSigningOut: boolean;
}): { kind: "wait" } | { kind: "resolve"; requestedReturnTo: string | null } {
  if (options.isSigningOut) return { kind: "wait" };
  const safePath = sanitizeExplicitReturnTo(options.requestedReturnTo);
  // Authentication cannot be a post-auth destination (including nested returnTo).
  const isAuthRoute =
    safePath !== null && /^\/(fr|ar|en)\/connexion(?:[/?#]|$)/.test(safePath);
  return {
    kind: "resolve",
    requestedReturnTo: isAuthRoute ? null : options.requestedReturnTo,
  };
}

export function sanitizeReturnTo(
  value: string | null | undefined,
  locale: AppLocale,
): string {
  return sanitizeExplicitReturnTo(value) ?? workspaceFallback(locale);
}

export function resolveDefaultAuthenticatedDestination(options: {
  locale: AppLocale;
  hasAdminAccess: boolean;
}): string {
  return resolveCapabilityDestination(options);
}

export function resolveAuthenticatedDestination(options: {
  locale: AppLocale;
  requestedReturnTo?: string | null;
  hasAdminAccess: boolean;
}): string {
  const classified = classifyPostLoginReturnTo(options.requestedReturnTo);
  if (classified.kind === "public" || classified.kind === "admin") {
    return classified.path;
  }
  if (classified.kind === "workspace") {
    return options.hasAdminAccess
      ? resolveAdministrativeAccountPath(classified.path)
      : classified.path;
  }
  if (
    !options.hasAdminAccess &&
    (classified.kind === "professional" || classified.kind === "company")
  ) {
    return classified.path;
  }

  return resolveCapabilityDestination(options);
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

export function buildLocalizedPath(
  locale: AppLocale,
  pathname: string,
): string {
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
  return query ? `${pathnames.signIn}?${query}` : pathnames.signIn;
}

export function getAutomaticReturnTo(
  localizedPathname: string,
  searchParams: URLSearchParams,
  { afterExplicitSignOut = false }: { afterExplicitSignOut?: boolean } = {},
): string | undefined {
  if (afterExplicitSignOut) return undefined;
  const editorDestination = getAccountEditorReturnTo(
    localizedPathname,
    searchParams,
  );
  if (editorDestination !== null) return editorDestination.path;
  return shouldCaptureAutomaticReturnTo(localizedPathname)
    ? localizedPathname
    : undefined;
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
