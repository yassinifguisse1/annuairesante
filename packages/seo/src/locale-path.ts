export function localePath(
  locale: string,
  path: string = "/",
): `/${string}` {
  const normalized = path === "" || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;

  return `/${locale}${normalized}`;
}

export function parseLocalePrefix(
  pathname: string,
  locales: readonly string[],
): { locale: string | null; rest: string } {
  const segments = pathname.split("/").filter(Boolean);
  const [first, ...rest] = segments;

  if (!first || !locales.includes(first)) {
    return { locale: null, rest: pathname.startsWith("/") ? pathname : `/${pathname}` };
  }

  return {
    locale: first,
    rest: rest.length === 0 ? "/" : `/${rest.join("/")}`,
  };
}
