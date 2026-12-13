import { getTranslations } from "next-intl/server";

import { RelatedLandingLinks } from "@/components/public-directory/specialty-discovery";
import type { PublicDirectoryOption } from "@/domain/public-directory";
import { pathnames } from "@/routing/pathnames";

/** Category links under the results. */
const MAX_RELATED_CATEGORIES = 12;

/**
 * Links to the Company Category landings, kept in the same city when there is
 * one. The current category, if any, is left out.
 */
export async function RelatedCompanyCategories({
  categories,
  currentSlug,
  citySlug,
}: {
  categories: readonly PublicDirectoryOption[];
  currentSlug?: string | undefined;
  citySlug?: string | undefined;
}) {
  const t = await getTranslations("companyDirectory");
  const links = categories
    .flatMap(({ key, slug, name }) =>
      name === null || slug === currentSlug
        ? []
        : [
            {
              key,
              name,
              href: citySlug
                ? pathnames.companyCategoryCity(slug, citySlug)
                : pathnames.companyCategory(slug),
            },
          ],
    )
    .slice(0, MAX_RELATED_CATEGORIES);
  return (
    <RelatedLandingLinks
      id="company-categories"
      links={links}
      title={t("category.browse")}
    />
  );
}
