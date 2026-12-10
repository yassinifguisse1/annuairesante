import { getTranslations } from "next-intl/server";

import { FeaturedListingsSection } from "@/components/home/featured-listings-section";
import { getPublicProviderCardCopy } from "@/components/public-directory/public-directory-results";
import { PublicCompanyCardView } from "@/components/public-directory/public-provider-cards";
import type { PublicCompanyCard } from "@/domain/public-directory";
import { pathnames } from "@/routing/pathnames";

export async function VerifiedCompaniesSection({
  companies,
}: {
  companies: readonly PublicCompanyCard[];
}) {
  const [t, copy] = await Promise.all([
    getTranslations("companies"),
    getPublicProviderCardCopy(),
  ]);

  return (
    <FeaturedListingsSection
      copy={{
        eyebrow: t("eyebrow"),
        title: t("title"),
        description: t("description"),
        viewAll: t("viewAll"),
        emptyTitle: t("emptyTitle"),
        emptyDescription: t("emptyDescription"),
        joinTitle: t("joinTitle"),
        joinDescription: t("joinDescription"),
      }}
      count={companies.length}
      id="entreprises"
      kind="company"
      viewAllHref={pathnames.companiesHub}
    >
      {companies.map((company) => (
        <li className="min-w-0" key={company.slug}>
          <PublicCompanyCardView
            company={company}
            copy={copy}
            headingLevel="h3"
          />
        </li>
      ))}
    </FeaturedListingsSection>
  );
}
