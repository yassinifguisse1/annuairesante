export function joinUrl(origin: string, path: string): string {
  const normalizedOrigin = origin.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${normalizedOrigin}${normalizedPath}`;
}

export function stripSearchParams(path: string): string {
  const [pathname = "/"] = path.split(/[?#]/);
  return pathname === "" ? "/" : pathname;
}

export function buildCanonicalUrl(options: {
  origin: string;
  path: string;
}): string {
  return joinUrl(options.origin, stripSearchParams(options.path));
}
