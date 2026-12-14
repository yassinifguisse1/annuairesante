import { getTranslations } from "next-intl/server";

import { FeaturedListingsSection } from "@/components/home/featured-listings-section";
import { getPublicProviderCardCopy } from "@/components/public-directory/public-directory-results";
import { PublicProfessionalCardView } from "@/components/public-directory/public-provider-cards";
import type { PublicProfessionalCard } from "@/domain/public-directory";
import { pathnames } from "@/routing/pathnames";

export async function VerifiedProfessionalsSection({
  professionals,
}: {
  professionals: readonly PublicProfessionalCard[];
}) {
  const [t, copy] = await Promise.all([
    getTranslations("professionals"),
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
      count={professionals.length}
      id="professionnels"
      kind="professional"
      viewAllHref={pathnames.professionalsHub}
    >
      {professionals.map((professional) => (
        <li className="min-w-0" key={professional.slug}>
          <PublicProfessionalCardView
            copy={copy}
            headingLevel="h3"
            professional={professional}
          />
        </li>
      ))}
    </FeaturedListingsSection>
  );
}
