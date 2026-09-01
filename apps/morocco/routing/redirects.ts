import type {
  PublicEntityType,
  SlugRedirect,
} from "@annuaire-sante/seo/contracts";

export const SLUG_REDIRECTS: readonly SlugRedirect[] = [
  {
    entityType: "professional",
    fromSlug: "salma-bennani",
    toSlug: "dr-salma-bennani",
  },
];

export function findSlugRedirect(
  entityType: PublicEntityType,
  slug: string,
): SlugRedirect | undefined {
  return SLUG_REDIRECTS.find(
    (redirect) =>
      redirect.entityType === entityType && redirect.fromSlug === slug,
  );
}
