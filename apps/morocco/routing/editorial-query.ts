import { EDITORIAL_CATEGORIES } from "../config/editorial.ts";

export type GuideSearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseGuidesParams(params: GuideSearchParams): {
  category?: string;
  query?: string;
  cursor?: string;
} {
  const categoryValue = firstValue(params.category)?.trim();
  const category = EDITORIAL_CATEGORIES.find(
    (item) => item.slug === categoryValue,
  )?.slug;
  const query = firstValue(params.q)?.trim().slice(0, 80);
  const cursor = firstValue(params.cursor)?.trim();

  return {
    ...(category ? { category } : {}),
    ...(query ? { query } : {}),
    ...(cursor ? { cursor } : {}),
  };
}

export function serializeGuidesParams(options: {
  category?: string;
  query?: string;
  cursor?: string | null;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (options.category) params.set("category", options.category);
  if (options.query) params.set("q", options.query);
  if (options.cursor) params.set("cursor", options.cursor);
  return params;
}

export function hasGuidesFilters(params: GuideSearchParams): boolean {
  const parsed = parseGuidesParams(params);
  return Boolean(parsed.category || parsed.query || parsed.cursor);
}
