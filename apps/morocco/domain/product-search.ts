import { normalizeSearchTerm } from "./home-search.ts";

/** Convex reads at most 16 terms; a product name never needs that many. */
const MAXIMUM_SEARCH_TERMS = 8;

type LocalizedNames = { nameFr: string; nameAr: string; nameEn?: string | undefined };

function searchWords(value: string): string[] {
  return normalizeSearchTerm(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * What the product search index reads for one Company Equipment item: its name,
 * its brand and the names of its Equipment Type, when it has one. Accent-free
 * lowercase, so it must be compared with `productSearchTerms`.
 */
export function productSearchText(
  product: { name?: string | undefined; brand?: string | undefined },
  type: LocalizedNames | null,
): string {
  const words = [product.name, product.brand, type?.nameFr, type?.nameAr, type?.nameEn].flatMap(
    (value) => searchWords(value ?? ""),
  );
  return [...new Set(words)].join(" ");
}

/** The words a visitor typed, normalized like `productSearchText`. */
export function productSearchTerms(text: string): string[] {
  return [...new Set(searchWords(text))].slice(0, MAXIMUM_SEARCH_TERMS);
}

/** True when every term starts a word of the product: the index alone accepts any one of them. */
export function matchesProductSearch(
  searchText: string | undefined,
  terms: readonly string[],
): boolean {
  const words = searchText?.split(" ") ?? [];
  return terms.length > 0 && terms.every((term) => words.some((word) => word.startsWith(term)));
}
