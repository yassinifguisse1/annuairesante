import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { Building2, MapPin, Stethoscope, Wrench } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { CompanyVerifiedBadge } from "@/components/company/company-verified-badge";
import { ListingRequestLink } from "@/components/listing-requests/listing-request-link";
import { ClaimListingCta } from "@/components/public-profile/claim-listing-cta";
import { LeadContactForm } from "@/components/public-profile/lead-contact-form";
import { ListingAvatar } from "@/components/public-profile/listing-avatar";
import { OpeningHoursPlaces, type OpeningHoursPlace } from "@/components/public-profile/opening-hours-section";
import { PublicContactList } from "@/components/public-profile/public-contact-list";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { PublicCompanyProfile as PublicCompanyProfileModel } from "@/convex/publicDirectory/validators";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type CompanyProfileProps = {
  company: PublicCompanyProfileModel;
  breadcrumbs: readonly BreadcrumbItem[];
};

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-[1.25rem] border border-[#142d3214] bg-white px-5 py-6 shadow-[0_12px_32px_rgba(20,45,50,0.05)] min-[768px]:px-7"
    >
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] font-semibold tracking-[-0.035em] text-[#171d1f]"
        id={id}
      >
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function displayArea(area: PublicCompanyProfileModel["serviceAreas"][number]) {
  return (
    area.neighborhood?.name ??
    area.city?.name ??
    area.provincePrefecture?.name ??
    area.region.name
  );
}

export async function CompanyProfile({
  company,
  breadcrumbs,
}: CompanyProfileProps) {
  const t = await getTranslations("companyProfile");
  const categories = company.categories.filter((item) => item.name !== null);
  const services = company.services.filter((item) => item.name !== null);
  const equipment = company.equipment.filter((item) => item.name !== null);
  const areas = company.serviceAreas.flatMap((area) => {
    const name = displayArea(area);
    return name ? [{ ...area, name }] : [];
  });
  const branchHours = company.branches.flatMap((branch): OpeningHoursPlace[] =>
    branch.location.openingHours
      ? [{
        key: `${branch.location.addressLine1}-${branch.location.city.slug}`,
        label: branch.branchLabel ?? `${branch.location.addressLine1}${branch.location.city.name ? ` — ${branch.location.city.name}` : ""}`,
        hours: branch.location.openingHours,
      }]
      : [],
  );
  const hoursPlaces: OpeningHoursPlace[] =
    company.branches.length === 0 && company.openingHours
      ? [{ key: "default", label: null, hours: company.openingHours }]
      : branchHours.length === 1
        ? [{ ...branchHours[0]!, label: null }]
        : branchHours;
  const contactLabels = {
    phone: t("phone"),
    whatsapp: t("whatsapp"),
    email: t("email"),
    website: t("website"),
  };

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <header className="mt-6 overflow-hidden rounded-[1.75rem] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1.25rem,4vw,3.25rem)] py-[clamp(1.75rem,4vw,3.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
        <div className="flex flex-col gap-5 min-[640px]:flex-row min-[640px]:items-start">
        <ListingAvatar
          alt={t("logoAlt", { name: company.displayName })}
          image={company.profileImage}
          name={company.displayName}
          preload
          shape="logo"
          size="lg"
        />
        <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {company.verified ? (
            <CompanyVerifiedBadge
              ariaLabel={t("verifiedAria")}
              label={t("verified")}
            />
          ) : null}
          {categories.map((category) => (
            <span
              className="inline-flex min-h-8 items-center rounded-full border border-white bg-white/75 px-3 text-xs font-bold text-[#29464b]"
              key={category.key}
            >
              {category.name}
            </span>
          ))}
        </div>
        <h1 className="mt-4 max-w-[24ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.25rem,5vw,4.25rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {company.displayName}
        </h1>
        {company.headline ? (
          <p className="mt-4 max-w-[50rem] text-[clamp(1rem,1.5vw,1.18rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
            {company.headline}
          </p>
        ) : null}
        </div>
        </div>
      </header>

      <div className="mt-8 grid gap-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)] min-[1024px]:items-start">
        <div className="grid min-w-0 gap-6">
          {company.description ? (
            <Section id="company-about" title={t("about")}>
              <p className="whitespace-pre-line text-[0.98rem] leading-7 text-[#29464b] [overflow-wrap:anywhere]">
                {company.description}
              </p>
            </Section>
          ) : null}

          {services.length > 0 ? (
            <Section id="company-services" title={t("services")}>
              <ul className="m-0 grid list-none gap-2 p-0 min-[640px]:grid-cols-2">
                {services.map((service) => (
                  <li
                    className="flex items-start gap-2 rounded-xl bg-[#f5f8f7] px-4 py-3 text-sm font-semibold text-[#29464b]"
                    key={service.key}
                  >
                    <Stethoscope
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-[#087f78]"
                      size={17}
                    />
                    {service.name}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {equipment.length > 0 ? (
            <Section id="company-equipment" title={t("equipment")}>
              <ul className="m-0 grid list-none gap-3 p-0">
                {equipment.map((item) => {
                  const capabilities = [
                    item.offersSale ? t("sale") : null,
                    item.offersRental ? t("rental") : null,
                    item.offersDelivery ? t("delivery") : null,
                    item.offersInstallation ? t("installation") : null,
                    item.offersMaintenance ? t("maintenance") : null,
                  ].filter((value): value is string => value !== null);
                  return (
                    <li
                      className="rounded-xl border border-[#142d3210] bg-[#f8faf9] px-4 py-4"
                      key={item.key}
                    >
                      <p className="flex items-center gap-2 font-semibold text-[#171d1f]">
                        <Wrench
                          aria-hidden="true"
                          className="text-[#087f78]"
                          size={17}
                        />
                        {item.name}
                      </p>
                      {capabilities.length > 0 ? (
                        <p className="mt-1.5 text-sm text-[#567176]">
                          {capabilities.join(" · ")}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Section>
          ) : null}

          {company.branches.length > 0 ? (
            <Section id="company-branches" title={t("branches")}>
              <ul className="m-0 grid list-none gap-3 p-0">
                {company.branches.map((branch) => (
                  <li
                    className="rounded-xl border border-[#142d3210] bg-[#f8faf9] px-4 py-4"
                    key={`${branch.location.addressLine1}-${branch.location.city.slug}`}
                  >
                    <p className="flex items-start gap-2 font-semibold text-[#171d1f]">
                      <MapPin
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-[#087f78]"
                        size={18}
                      />
                      <span>
                        {branch.isPrimary ? (
                          <span className="mb-0.5 block text-xs text-[#567176]">
                            {t("primaryBranch")}
                          </span>
                        ) : null}
                        {branch.branchLabel ?? branch.location.city.name}
                      </span>
                    </p>
                    <p className="mt-2 text-sm leading-6 text-[#29464b]">
                      {branch.location.addressLine1}
                      {branch.location.addressLine2
                        ? `, ${branch.location.addressLine2}`
                        : ""}
                      {branch.location.city.name
                        ? ` — ${branch.location.city.name}`
                        : ""}
                    </p>
                    {branch.contactMethods.length > 0 ? (
                      <div className="mt-3">
                        <PublicContactList
                          contacts={branch.contactMethods}
                          labels={contactLabels}
                        />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {hoursPlaces.length > 0 ? (
            <Section id="company-opening-hours" title={t("openingHours")}>
              <OpeningHoursPlaces idPrefix="company-hours-place" places={hoursPlaces} />
            </Section>
          ) : null}

          {areas.length > 0 ? (
            <Section id="company-service-areas" title={t("serviceAreas")}>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {areas.map((area) => (
                  <li
                    className="rounded-full border border-[#087f7824] bg-[#eefaf7] px-3.5 py-2 text-sm font-semibold text-[#09645f]"
                    key={`${area.scopeLevel}-${area.name}`}
                  >
                    {area.name}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {company.affiliations.length > 0 ? (
            <Section
              id="company-affiliated-professionals"
              title={t("affiliatedProfessionals")}
            >
              <ul className="m-0 grid list-none gap-2 p-0">
                {company.affiliations.map((affiliation) => (
                  <li key={affiliation.slug}>
                    <Link
                      className="flex min-h-11 items-center gap-3 rounded-xl border border-[#142d3214] px-4 py-3 font-semibold text-[#09645f] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                      href={pathnames.professional(affiliation.slug)}
                    >
                      <Building2 aria-hidden="true" size={18} />
                      <span>
                        {affiliation.displayName}
                        {affiliation.branches.length > 0 ? (
                          <span className="mt-0.5 block text-xs font-normal text-[#567176]">
                            {affiliation.branches
                              .flatMap((branch) =>
                                branch.branchLabel ? [branch.branchLabel] : [],
                              )
                              .join(", ")}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>

        {company.contactMethods.length > 0 ? (
          <aside
            aria-labelledby="company-public-contacts"
            className="rounded-[1.25rem] border border-[#142d3214] bg-[#f5f8f7] px-5 py-6 min-[1024px]:sticky min-[1024px]:top-24"
          >
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.035em] text-[#171d1f]"
              id="company-public-contacts"
            >
              {t("publicContacts")}
            </h2>
            <div className="mt-4">
              <PublicContactList
                contacts={company.contactMethods}
                labels={contactLabels}
              />
            </div>
          </aside>
        ) : null}
      </div>
      <LeadContactForm
        contactLabels={{
          phone: t("phone"),
          whatsapp: t("whatsapp"),
          email: t("email"),
          website: t("website"),
        }}
        contacts={company.contactMethods}
        slug={company.slug}
        targetType="company"
      />
      <ClaimListingCta kind="company" slug={company.slug} />
      <ListingRequestLink kind="company" slug={company.slug} />
    </article>
  );
}
