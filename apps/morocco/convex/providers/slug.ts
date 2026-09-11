import { isValidSlug, normalizeSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

const HONORIFIC_PREFIX =
  /^(?:dr|docteur|prof(?:esseur)?|pr|mr|mrs|ms|mme|mlle|m)\.?\s+/i;

export function suggestSlugFromDisplayName(displayName: string): string {
  return normalizeSlug(displayName.trim().replace(HONORIFIC_PREFIX, ""));
}

export function requireRequestedSlug(value: string): string {
  const slug = value.trim();
  if (!isValidSlug(slug)) {
    throw new ConvexError({
      code: "INVALID_PROVIDER_SLUG",
      message:
        "Slug must be lowercase, ASCII-safe, human-readable, and hyphen-separated.",
    });
  }
  return slug;
}

export async function findAvailableSlugVariant(
  isTaken: (slug: string) => Promise<boolean>,
  base: string,
): Promise<string> {
  if (!(await isTaken(base))) return base;
  for (let index = 2; index <= 99; index += 1) {
    const candidate = `${base}-${index}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new ConvexError({
    code: "SLUG_SUGGESTION_EXHAUSTED",
    message: "Could not find an available public URL.",
  });
}

export function duplicateSlugError(code: string, suggestion: string): never {
  throw new ConvexError({
    code,
    message: "This public URL is already in use.",
    suggestion,
  });
}
