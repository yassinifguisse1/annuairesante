import { normalizeSlug } from "@annuaire-sante/seo/slug";

const HONORIFIC_PREFIX =
  /^(?:dr|docteur|prof(?:esseur)?|pr|mr|mrs|ms|mme|mlle|m)\.?\s+/i;

export function suggestProviderSlug(displayName: string): string {
  return normalizeSlug(displayName.trim().replace(HONORIFIC_PREFIX, ""));
}
