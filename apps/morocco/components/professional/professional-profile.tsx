import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { getTranslations } from "next-intl/server";

import { ProfessionalAbout } from "@/components/professional/professional-about";
import { ProfessionalAvailability } from "@/components/professional/professional-availability";
import { ProfessionalContactCard } from "@/components/professional/professional-contact-card";
import { ProfessionalLocations } from "@/components/professional/professional-locations";
import { ProfessionalProfileHeader } from "@/components/professional/professional-profile-header";
import { ProfessionalQualifications } from "@/components/professional/professional-qualifications";
import { ProfessionalServices } from "@/components/professional/professional-services";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { LocalizedProfessionalCopy } from "@/domain/professional";
import type { ProfessionalProfile as ProfessionalProfileModel } from "@/domain/professional";
import { formatDate } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";

export type ProfessionalProfileProps = {
  professional: ProfessionalProfileModel;
  copy: LocalizedProfessionalCopy;
  locale: AppLocale;
  breadcrumbs: readonly BreadcrumbItem[];
};

export async function ProfessionalProfile({
  professional,
  copy,
  locale,
  breadcrumbs,
}: ProfessionalProfileProps) {
  const t = await getTranslations("profile");
  const lastUpdatedLabel = t("lastUpdated", {
    date: formatDate(professional.lastUpdated, locale),
  });
  const contactCopy = {
    title: t("contactTitle"),
    description: t("contactDescription", { name: professional.displayName }),
    contactLabel: t("contact"),
    callLabel: t("call"),
    callNameLabel: t("callName", { name: professional.displayName }),
    websiteLabel: t("website"),
    visitWebsiteLabel: t("visitWebsite", { name: professional.displayName }),
  };

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <div className="mt-6 grid gap-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)] min-[1024px]:items-start min-[1024px]:gap-10">
        <div className="grid min-w-0 gap-10">
          <ProfessionalProfileHeader
            copy={copy}
            imageAlt={professional.profileImage.alt[locale]}
            labels={{
              verifiedLabel: t("verified"),
              verifiedAria: t("verifiedAria"),
              languagesLabel: t("languages"),
              homeVisitLabel: t("homeVisit"),
              lastUpdatedLabel,
              contactLabel: t("contact"),
              callLabel: t("call"),
              callNameLabel: t("callName", { name: professional.displayName }),
            }}
            professional={professional}
          />
          <ProfessionalAbout bio={copy.bio} title={t("about")} />
          <ProfessionalServices
            services={copy.services}
            title={t("services")}
          />
          <ProfessionalLocations
            cabinetAvailable={professional.cabinetAvailable}
            city={copy.city}
            copy={{
              title: t("locations"),
              mainCityLabel: t("mainCity"),
              zonesLabel: t("interventionZones"),
              homeVisitLabel: t("homeVisit"),
              cabinetLabel: t("cabinet"),
              availableLabel: t("available"),
              notAvailableLabel: t("notAvailable"),
              noPrivateAddress: t("noPrivateAddress"),
            }}
            homeVisit={professional.homeVisit}
            zones={copy.interventionZones}
          />
          <ProfessionalQualifications
            experience={copy.experience}
            experienceLabel={t("experience")}
            qualifications={copy.qualifications}
            title={t("qualifications")}
          />
          <ProfessionalAvailability
            description={copy.availability}
            {...(copy.indicativePrice ? { price: copy.indicativePrice } : {})}
            title={t("availability")}
          />
        </div>

        <div className="min-[1024px]:sticky min-[1024px]:top-24">
          <ProfessionalContactCard
            copy={contactCopy}
            name={professional.displayName}
            {...(professional.phone ? { phone: professional.phone } : {})}
            {...(professional.website ? { website: professional.website } : {})}
          />
        </div>
      </div>
    </article>
  );
}
