import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { getTranslations } from "next-intl/server";

import { CompanyAbout } from "@/components/company/company-about";
import { CompanyBrands } from "@/components/company/company-brands";
import { CompanyCapabilities } from "@/components/company/company-capabilities";
import { CompanyContact } from "@/components/company/company-contact";
import { CompanyCoverage } from "@/components/company/company-coverage";
import { CompanyGallery } from "@/components/company/company-gallery";
import { CompanyLocation } from "@/components/company/company-location";
import { CompanyProducts } from "@/components/company/company-products";
import { CompanyProfileHeader } from "@/components/company/company-profile-header";
import { CompanyServices } from "@/components/company/company-services";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { CompanyProfile as CompanyProfileModel } from "@/domain/company";
import type { LocalizedCompanyCopy } from "@/domain/company";
import { formatDate } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";

export type CompanyProfileProps = {
  company: CompanyProfileModel;
  copy: LocalizedCompanyCopy;
  locale: AppLocale;
  breadcrumbs: readonly BreadcrumbItem[];
};

export async function CompanyProfile({
  company,
  copy,
  locale,
  breadcrumbs,
}: CompanyProfileProps) {
  const t = await getTranslations("companyProfile");
  const lastUpdatedLabel = t("lastUpdated", {
    date: formatDate(company.lastUpdated, locale),
  });
  const capabilityItems = [
    { key: "sale", label: t("sale"), available: company.saleAvailable },
    { key: "rental", label: t("rental"), available: company.rentalAvailable },
    {
      key: "delivery",
      label: t("delivery"),
      available: company.deliveryAvailable,
    },
    {
      key: "installation",
      label: t("installation"),
      available: company.installationAvailable,
    },
    {
      key: "maintenance",
      label: t("maintenance"),
      available: company.maintenanceAvailable,
    },
    {
      key: "homeIntervention",
      label: t("homeIntervention"),
      available: company.homeIntervention,
    },
  ];
  const headerBadges = capabilityItems
    .filter((item) => item.available)
    .map((item) => ({ key: item.key, label: item.label }));
  const contactCopy = {
    title: t("finalCtaTitle"),
    description: t("finalCtaDescription", { name: company.name }),
    contactLabel: t("finalCta"),
    callLabel: t("call"),
    callNameLabel: t("callName", { name: company.name }),
    websiteLabel: t("viewSite"),
    visitWebsiteLabel: t("visitWebsite", { name: company.name }),
  };

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <div className="mt-6 grid gap-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)] min-[1024px]:items-start min-[1024px]:gap-10">
        <div className="grid min-w-0 gap-10">
          <CompanyProfileHeader
            capabilityLabels={headerBadges}
            company={company}
            copy={copy}
            coverAlt={company.coverImage.alt[locale]}
            labels={{
              verifiedLabel: t("verified"),
              verifiedAria: t("verifiedAria"),
              lastUpdatedLabel,
              contactLabel: t("contact"),
              callLabel: t("call"),
              callNameLabel: t("callName", { name: company.name }),
              viewSiteLabel: t("viewSite"),
              visitWebsiteLabel: t("visitWebsite", { name: company.name }),
            }}
            logoAlt={company.logo.alt[locale]}
          />
          <CompanyAbout description={copy.description} title={t("about")} />
          <CompanyServices services={copy.services} title={t("services")} />
          <CompanyProducts products={copy.products} title={t("products")} />
          <CompanyCapabilities
            availableLabel={t("available")}
            items={capabilityItems}
            notAvailableLabel={t("notAvailable")}
            title={t("capabilities")}
          />
          <CompanyCoverage
            city={copy.city}
            copy={{
              title: t("coverage"),
              mainCityLabel: t("mainCity"),
              zonesLabel: t("interventionZones"),
              deliveryZonesLabel: t("deliveryZones"),
            }}
            deliveryZones={copy.deliveryZones}
            zones={copy.interventionZones}
          />
          <CompanyLocation
            address={copy.address}
            city={copy.city}
            copy={{
              title: t("location"),
              addressLabel: t("address"),
              openingHoursLabel: t("openingHours"),
              hoursUnavailable: t("hoursUnavailable"),
              mapPlaceholder: t("mapPlaceholder"),
              mapUnavailable: t("mapUnavailable"),
              phoneLabel: t("phone"),
              websiteLabel: t("website"),
              visitWebsiteLabel: t("visitWebsite", { name: company.name }),
              callNameLabel: t("callName", { name: company.name }),
            }}
            openingHours={copy.openingHours}
            {...(company.phone ? { phone: company.phone } : {})}
            {...(company.website ? { website: company.website } : {})}
          />
          <CompanyBrands brands={copy.brands} title={t("brands")} />
          <CompanyGallery
            images={company.gallery}
            locale={locale}
            title={t("gallery")}
          />
          <section
            aria-labelledby="contact-final"
            className="rounded-[1.25rem] border border-[#142d3214] bg-[#eefaf7] px-5 py-6 min-[768px]:px-6"
          >
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere]"
              id="contact-final"
            >
              {t("finalCtaTitle")}
            </h2>
            <p className="mt-3 max-w-[42rem] text-[0.95rem] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
              {t("finalCtaDescription", { name: company.name })}
            </p>
            <a
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-5 text-[0.86rem] font-[740] text-white no-underline transition hover:-translate-y-px hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transform-none"
              href="#contact"
            >
              {t("finalCta")}
            </a>
          </section>
        </div>

        <div className="min-[1024px]:sticky min-[1024px]:top-24">
          <CompanyContact
            copy={contactCopy}
            name={company.name}
            {...(company.phone ? { phone: company.phone } : {})}
            {...(company.website ? { website: company.website } : {})}
          />
        </div>
      </div>
    </article>
  );
}
