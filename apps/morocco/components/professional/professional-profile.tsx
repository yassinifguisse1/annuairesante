import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { Building2, Languages, MapPin, Stethoscope } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { ProfessionalVerifiedBadge } from "@/components/professional/professional-verified-badge";
import { ListingRequestLink } from "@/components/listing-requests/listing-request-link";
import { ClaimListingCta } from "@/components/public-profile/claim-listing-cta";
import { LeadContactForm } from "@/components/public-profile/lead-contact-form";
import { ListingAvatar } from "@/components/public-profile/listing-avatar";
import { OpeningHoursPlaces, type OpeningHoursPlace } from "@/components/public-profile/opening-hours-section";
import { PublicContactList } from "@/components/public-profile/public-contact-list";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { PublicProfessionalProfile as PublicProfessionalProfileModel } from "@/convex/publicDirectory/validators";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type ProfessionalProfileProps = {
  professional: PublicProfessionalProfileModel;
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

function displayArea(
  area: PublicProfessionalProfileModel["serviceAreas"][number],
) {
  return (
    area.neighborhood?.name ??
    area.city?.name ??
    area.provincePrefecture?.name ??
    area.region.name
  );
}

export async function ProfessionalProfile({
  professional,
  breadcrumbs,
}: ProfessionalProfileProps) {
  const t = await getTranslations("profile");
  const professions = professional.professions.filter(
    (item) => item.name !== null,
  );
  const specialties = professional.specialties.filter(
    (item) => item.name !== null,
  );
  const services = professional.services.filter((item) => item.name !== null);
  const languages = professional.languages.filter((item) => item.name !== null);
  const areas = professional.serviceAreas.flatMap((area) => {
    const name = displayArea(area);
    return name ? [{ ...area, name }] : [];
  });
  const located = professional.locations.flatMap((location): OpeningHoursPlace[] =>
    location.openingHours
      ? [{
        key: `${location.addressLine1}-${location.city.slug}`,
        label: `${location.addressLine1}${location.city.name ? ` — ${location.city.name}` : ""}`,
        hours: location.openingHours,
      }]
      : [],
  );
  const hoursPlaces: OpeningHoursPlace[] =
    professional.locations.length === 0 && professional.openingHours
      ? [{ key: "default", label: null, hours: professional.openingHours }]
      : located.length === 1
        ? [{ ...located[0]!, label: null }]
        : located;

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <header className="mt-6 overflow-hidden rounded-[1.75rem] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1.25rem,4vw,3.25rem)] py-[clamp(1.75rem,4vw,3.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
        <div className="flex flex-col gap-5 min-[640px]:flex-row min-[640px]:items-start">
        <ListingAvatar
          alt={t("photoAlt", { name: professional.displayName })}
          image={professional.profileImage}
          name={professional.displayName}
          preload
          size="lg"
        />
        <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {professional.verified ? (
            <ProfessionalVerifiedBadge
              ariaLabel={t("verifiedAria")}
              label={t("verified")}
            />
          ) : null}
          {professions.map((profession) => (
            <span
              className="inline-flex min-h-8 items-center rounded-full border border-white bg-white/75 px-3 text-xs font-bold text-[#29464b]"
              key={profession.key}
            >
              {profession.name}
            </span>
          ))}
        </div>
        <h1 className="mt-4 max-w-[24ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.25rem,5vw,4.25rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {professional.displayName}
        </h1>
        {professional.headline ? (
          <p className="mt-4 max-w-[50rem] text-[clamp(1rem,1.5vw,1.18rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
            {professional.headline}
          </p>
        ) : null}
        {languages.length > 0 ? (
          <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-[#567176]">
            <Languages aria-hidden="true" size={18} />
            <span className="font-semibold">{t("languages")}:</span>
            {languages.map((language) => language.name).join(", ")}
          </p>
        ) : null}
        </div>
        </div>
      </header>

      <div className="mt-8 grid gap-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)] min-[1024px]:items-start">
        <div className="grid min-w-0 gap-6">
          {professional.bio ? (
            <Section id="professional-about" title={t("about")}>
              <p className="whitespace-pre-line text-[0.98rem] leading-7 text-[#29464b] [overflow-wrap:anywhere]">
                {professional.bio}
              </p>
            </Section>
          ) : null}

          {specialties.length > 0 ? (
            <Section id="professional-specialties" title={t("specialties")}>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {specialties.map((specialty) => (
                  <li
                    className="rounded-full bg-[#eefaf7] px-3.5 py-2 text-sm font-semibold text-[#09645f]"
                    key={specialty.key}
                  >
                    {specialty.name}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {services.length > 0 ? (
            <Section id="professional-services" title={t("services")}>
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

          {professional.locations.length > 0 ? (
            <Section id="professional-locations" title={t("physicalLocations")}>
              <ul className="m-0 grid list-none gap-3 p-0">
                {professional.locations.map((location) => (
                  <li
                    className="flex items-start gap-3 rounded-xl border border-[#142d3210] bg-[#f8faf9] px-4 py-4 text-sm leading-6 text-[#29464b]"
                    key={`${location.addressLine1}-${location.city.slug}`}
                  >
                    <MapPin
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-[#087f78]"
                      size={18}
                    />
                    <span>
                      {location.isPrimary ? (
                        <strong className="mb-1 block text-[#171d1f]">
                          {t("primaryLocation")}
                        </strong>
                      ) : null}
                      {location.addressLine1}
                      {location.addressLine2 ? `, ${location.addressLine2}` : ""}
                      {location.city.name ? ` — ${location.city.name}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {hoursPlaces.length > 0 ? (
            <Section id="professional-opening-hours" title={t("openingHours")}>
              <OpeningHoursPlaces idPrefix="professional-hours-place" places={hoursPlaces} />
            </Section>
          ) : null}

          {areas.length > 0 ? (
            <Section id="professional-service-areas" title={t("serviceAreas")}>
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

          {professional.affiliations.length > 0 ? (
            <Section id="professional-affiliations" title={t("affiliations")}>
              <ul className="m-0 grid list-none gap-2 p-0">
                {professional.affiliations.map((affiliation) => (
                  <li key={affiliation.slug}>
                    <Link
                      className="flex min-h-11 items-center gap-3 rounded-xl border border-[#142d3214] px-4 py-3 font-semibold text-[#09645f] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                      href={pathnames.company(affiliation.slug)}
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

        {professional.contactMethods.length > 0 ? (
          <aside
            aria-labelledby="professional-public-contacts"
            className="rounded-[1.25rem] border border-[#142d3214] bg-[#f5f8f7] px-5 py-6 min-[1024px]:sticky min-[1024px]:top-24"
          >
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.035em] text-[#171d1f]"
              id="professional-public-contacts"
            >
              {t("publicContacts")}
            </h2>
            <div className="mt-4">
              <PublicContactList
                contacts={professional.contactMethods}
                labels={{
                  phone: t("phone"),
                  whatsapp: t("whatsapp"),
                  email: t("email"),
                  website: t("website"),
                }}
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
        contacts={professional.contactMethods}
        slug={professional.slug}
        targetType="professional"
      />
      <ClaimListingCta kind="professional" slug={professional.slug} />
      <ListingRequestLink kind="professional" slug={professional.slug} />
    </article>
  );
}
