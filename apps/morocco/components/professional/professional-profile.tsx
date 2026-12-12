import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import {
  Banknote,
  BadgeCheck,
  Building2,
  CircleCheck,
  ClipboardList,
  Languages,
  MapPin,
  MapPinned,
  ShieldQuestion,
  Stethoscope,
  Truck,
  UserRound,
  IdCard,
  ScrollText,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { ProfessionalVerifiedBadge } from "@/components/professional/professional-verified-badge";
import { ListingRequestLink } from "@/components/listing-requests/listing-request-link";
import { ClaimListingCta } from "@/components/public-profile/claim-listing-cta";
import { LeadContactForm } from "@/components/public-profile/lead-contact-form";
import { OpeningHoursCard } from "@/components/public-profile/opening-hours-card";
import { openingHoursPlaces } from "@/components/public-profile/opening-hours-places";
import {
  DirectionsLink,
  formatAddress,
  ProfileActions,
  ProfileAddressCard,
  ProfileContactCard,
  ProfileFacts,
  ProfileValueChips,
  type ProfileHeroMeta,
  ProfileHero,
  ProfileSection,
} from "@/components/public-profile/profile-layout";
import { formatConsultationFee } from "@/components/public-profile/profile-links";
import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import { countryConfig } from "@/config/country";
import type { PublicProfessionalProfile as PublicProfessionalProfileModel } from "@/convex/publicDirectory/validators";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type ProfessionalProfileProps = {
  professional: PublicProfessionalProfileModel;
  breadcrumbs: readonly BreadcrumbItem[];
};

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
  const practical = await getTranslations("practicalDetails");
  const registration = await getTranslations("practicalDetails.registration");
  const locale = await getLocale();
  const professions = professional.professions.filter(
    (item) => item.name !== null,
  );
  const specialties = professional.specialties.filter(
    (item) => item.name !== null,
  );
  const canonicalServices = professional.services.filter(
    (item): item is typeof item & { name: string } => item.name !== null,
  );
  const services = [
    ...canonicalServices.map((service) => ({
      key: `catalog:${service.key}`,
      name: service.name,
    })),
    ...(professional.customServices ?? []).map((name, index) => ({
      key: `custom:${index}:${name}`,
      name,
    })),
  ];
  const canonicalLanguages = professional.languages.filter(
    (item): item is typeof item & { name: string } => item.name !== null,
  );
  const languageNames = [
    ...canonicalLanguages.map((language) => language.name),
    ...(professional.customLanguages ?? []),
  ];
  const areaNames = [
    ...new Set(
      professional.serviceAreas.flatMap((area) => {
        const name = displayArea(area);
        return name ? [name] : [];
      }),
    ),
  ];
  const primaryLocation =
    professional.locations.find((location) => location.isPrimary) ??
    professional.locations[0];
  const otherLocations = professional.locations.filter(
    (location) => location !== primaryLocation,
  );

  const meta: ProfileHeroMeta[] = [];
  if (primaryLocation?.city.name) {
    meta.push({
      icon: MapPin,
      label: t("mainCity"),
      text: primaryLocation.city.name,
    });
  }
  if (languageNames.length > 0) {
    meta.push({
      icon: Languages,
      label: t("languages"),
      text: languageNames.join(", "),
    });
  }

  if (professional.consultationFee) {
    meta.push({
      icon: Banknote,
      label: practical("consultationFee"),
      text: formatConsultationFee(
        professional.consultationFee,
        locale,
        countryConfig.currency,
      ),
    });
  }

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <ProfileHero
        actions={
          <ProfileActions
            contacts={professional.contactMethods}
            labels={{
              sendRequest: t("sendRequest"),
              call: t("call"),
              whatsapp: t("whatsapp"),
            }}
          />
        }
        badge={
          professional.verified ? (
            <ProfessionalVerifiedBadge
              ariaLabel={t("verifiedAria")}
              label={t("verified")}
            />
          ) : null
        }
        kicker={
          [
            ...professions.map((entry) => entry.name),
            ...(professional.customProfessions ?? []),
            ...specialties.map((entry) => entry.name),
            ...(professional.customSpecialties ?? []),
          ]
            .filter(Boolean)
            .join(" · ") || null
        }
        meta={meta}
        image={professional.profileImage}
        name={professional.displayName}
        shape="person"
        slug={professional.slug}
        subtitle={professional.headline}
      />

      <div className="mt-6 grid gap-6 min-[1024px]:mt-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] min-[1024px]:items-start min-[1024px]:gap-8">
        <div className="grid min-w-0 gap-5">
          <ProfileFacts
            facts={[
              {
                key: "address",
                icon: MapPin,
                wide: true,
                label: t("addressLabel"),
                value: primaryLocation ? formatAddress(primaryLocation) : null,
                ...(primaryLocation
                  ? {
                      action: (
                        <DirectionsLink
                          label={t("getDirections")}
                          location={primaryLocation}
                        />
                      ),
                    }
                  : {}),
              },
              {
                key: "service-areas",
                icon: Truck,
                wide: true,
                label: t("serviceAreas"),
                value:
                  areaNames.length > 0 ? (
                    <ProfileValueChips values={areaNames} />
                  ) : null,
              },
              {
                key: "languages",
                icon: Languages,
                label: t("languages"),
                value: languageNames.length > 0 ? languageNames.join(", ") : null,
              },
              {
                key: "consultation-fee",
                icon: Banknote,
                label: practical("consultationFee"),
                value: professional.consultationFee ? (
                  <>
                    {formatConsultationFee(
                      professional.consultationFee,
                      locale,
                      countryConfig.currency,
                    )}
                    <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
                      {practical("feeIndicative")}
                    </span>
                  </>
                ) : null,
              },
              // Only the numbers this listing's professions actually use.
              ...professional.registration.applicable.map((key) => {
                const number = professional.registration[key];
                return {
                  key,
                  icon: key === "inpe" ? IdCard : ScrollText,
                  label: registration(key),
                  value: number ? (
                    <>
                      <span className="tabular-nums" dir="ltr">
                        {number}
                      </span>
                      <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
                        {registration(
                          professional.verified
                            ? "verifiedNote"
                            : "declaredNote",
                        )}
                      </span>
                    </>
                  ) : null,
                };
              }),
              {
                key: "verification",
                icon: professional.verified ? BadgeCheck : ShieldQuestion,
                label: t("verification"),
                value: professional.verified
                  ? t("verifiedByPlatform")
                  : t("notVerified"),
              },
            ]}
            groups={[
              {
                key: "location",
                title: t("factGroups.location"),
                facts: ["address", "service-areas"],
              },
              {
                key: "consultation",
                title: t("factGroups.consultation"),
                facts: ["consultation-fee", "languages"],
              },
              {
                key: "identity",
                title: t("factGroups.identity"),
                facts: ["inpe", "ordreNumber", "verification"],
              },
            ]}
            icon={ClipboardList}
            id="professional-practical-info"
            notProvided={t("notProvided")}
            title={t("practicalInfo")}
          />

          {professional.bio ? (
            <ProfileSection
              icon={UserRound}
              id="professional-about"
              title={t("about")}
            >
              <p className="max-w-[70ch] whitespace-pre-line text-[0.98rem] leading-7 text-[#29464b] [overflow-wrap:anywhere]">
                {professional.bio}
              </p>
            </ProfileSection>
          ) : null}

          {services.length > 0 ? (
            <ProfileSection
              icon={Stethoscope}
              id="professional-services"
              title={t("services")}
            >
              <ul className="m-0 grid list-none gap-x-6 gap-y-3 p-0 min-[640px]:grid-cols-2">
                {services.map((service) => (
                  <li
                    className="flex items-start gap-2.5 text-[0.95rem] text-[#29464b] [overflow-wrap:anywhere]"
                    key={service.key}
                  >
                    <CircleCheck
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-[#087f78]"
                      size={18}
                      strokeWidth={2}
                    />
                    {service.name}
                  </li>
                ))}
              </ul>
            </ProfileSection>
          ) : null}

          {otherLocations.length > 0 ? (
            <ProfileSection
              icon={MapPinned}
              id="professional-locations"
              title={t("otherLocations")}
            >
              <ul className="m-0 grid list-none gap-3 p-0">
                {otherLocations.map((location) => (
                  <ProfileAddressCard
                    directionsLabel={t("getDirections")}
                    eyebrow={null}
                    key={`${location.addressLine1}-${location.city.slug}`}
                    location={location}
                    title={location.city.name}
                  />
                ))}
              </ul>
            </ProfileSection>
          ) : null}

          {professional.affiliations.length > 0 ? (
            <ProfileSection
              icon={Building2}
              id="professional-affiliations"
              title={t("affiliations")}
            >
              <ul className="m-0 grid list-none gap-2.5 p-0 min-[640px]:grid-cols-2">
                {professional.affiliations.map((affiliation) => (
                  <li key={affiliation.slug}>
                    <Link
                      className="flex min-h-14 items-center gap-3 rounded-2xl p-2 pe-4 no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,box-shadow] duration-150 hover:bg-[#f6fbfa] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.35)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                      href={pathnames.company(affiliation.slug)}
                    >
                      <ProviderMonogram
                        name={affiliation.displayName}
                        seed={affiliation.slug}
                        shape="organization"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold text-[#171d1f] [overflow-wrap:anywhere]">
                          {affiliation.displayName}
                        </span>
                        {affiliation.branches.some(
                          (branch) => branch.branchLabel,
                        ) ? (
                          <span className="mt-0.5 block text-xs text-[#567176]">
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
            </ProfileSection>
          ) : null}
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
        </div>

        <aside
          aria-label={t("contact")}
          className="grid min-w-0 gap-5 min-[1024px]:sticky min-[1024px]:top-24"
        >
          <ProfileContactCard
            contacts={professional.contactMethods}
            copy={{
              title: t("contactTitle"),
              description: t("contactDescription", {
                name: professional.displayName,
              }),
              missing: (channels) => t("contactMissing", { channels }),
              requestLabel: t("sendRequest"),
              labels: {
                phone: t("phone"),
                whatsapp: t("whatsapp"),
                email: t("email"),
                website: t("website"),
              },
              actions: {
                phone: t("call"),
                whatsapp: t("chat"),
                email: t("write"),
                website: t("visit"),
              },
            }}
            id="professional-contact-details"
          />
          <OpeningHoursCard
            headingId="professional-opening-hours"
            notProvided={t("notProvided")}
            places={openingHoursPlaces(professional.locations.map((location) => ({ location })), professional.openingHours)}
            title={practical("openingHours")}
          />
        </aside>
      </div>
    </article>
  );
}
