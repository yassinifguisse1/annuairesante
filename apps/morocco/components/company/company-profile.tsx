import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import {
  BadgeCheck,
  Building2,
  CircleCheck,
  ClipboardList,
  Layers,
  MapPin,
  MapPinned,
  Package,
  ShieldQuestion,
  Stethoscope,
  Truck,
  UsersRound,
  IdCard,
  ScrollText,
  ShoppingBag,
  CalendarClock,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { CompanyVerifiedBadge } from "@/components/company/company-verified-badge";
import { ListingRequestLink } from "@/components/listing-requests/listing-request-link";
import { ClaimListingCta } from "@/components/public-profile/claim-listing-cta";
import { LeadContactForm } from "@/components/public-profile/lead-contact-form";
import { OpeningHoursCard } from "@/components/public-profile/opening-hours-card";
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
import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import { PublicContactList } from "@/components/public-profile/public-contact-list";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import { countryConfig } from "@/config/country";
import { WEEKDAYS } from "@/convex/providers/practicalValidators";
import type { PublicCompanyProfile as PublicCompanyProfileModel } from "@/convex/publicDirectory/validators";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type CompanyProfileProps = {
  company: PublicCompanyProfileModel;
  breadcrumbs: readonly BreadcrumbItem[];
};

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
  const practical = await getTranslations("practicalDetails");
  const registration = await getTranslations("practicalDetails.registration");
  const categories = company.categories.filter((item) => item.name !== null);
  const services = company.services.filter((item) => item.name !== null);
  const equipment = company.equipment.filter((item) => item.name !== null);
  const areaNames = [
    ...new Set(
      company.serviceAreas.flatMap((area) => {
        const name = displayArea(area);
        return name ? [name] : [];
      }),
    ),
  ];
  const contactLabels = {
    phone: t("phone"),
    whatsapp: t("whatsapp"),
    email: t("email"),
    website: t("website"),
  };
  const primaryBranch =
    company.branches.find((branch) => branch.isPrimary) ?? company.branches[0];
  const otherBranches = company.branches.filter(
    (branch) => branch !== primaryBranch,
  );
  // Company-level channels first; the primary branch's channels complete them.
  const contacts = [
    ...company.contactMethods,
    ...(primaryBranch?.contactMethods ?? []),
  ];
  // Sale and rental are what a visitor comes for; the rest are add-ons.
  const saleCount = equipment.filter((item) => item.offersSale).length;
  const rentalCount = equipment.filter((item) => item.offersRental).length;
  const offerNames = [
    saleCount > 0 ? t("sale") : null,
    rentalCount > 0 ? t("rental") : null,
  ].filter((value): value is string => value !== null);
  const serviceNames = [
    equipment.some((item) => item.offersDelivery) ? t("delivery") : null,
    equipment.some((item) => item.offersInstallation)
      ? t("installation")
      : null,
    equipment.some((item) => item.offersMaintenance) ? t("maintenance") : null,
  ].filter((value): value is string => value !== null);

  const meta: ProfileHeroMeta[] = [];
  if (primaryBranch?.location.city.name) {
    meta.push({
      icon: MapPin,
      label: t("mainCity"),
      text: primaryBranch.location.city.name,
    });
  }
  if (offerNames.length > 0) {
    meta.push({
      icon: ShoppingBag,
      label: t("offerLabel"),
      text: offerNames.join(" · "),
    });
  }

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <ProfileHero
        actions={
          <ProfileActions
            contacts={contacts}
            labels={{
              sendRequest: t("sendRequest"),
              call: t("call"),
              whatsapp: t("whatsapp"),
            }}
          />
        }
        badge={
          company.verified ? (
            <CompanyVerifiedBadge
              ariaLabel={t("verifiedAria")}
              label={t("verified")}
            />
          ) : null
        }
        kicker={categories.map((category) => category.name).join(" · ") || null}
        meta={meta}
        imageUrl={company.imageUrl}
        name={company.displayName}
        shape="organization"
        slug={company.slug}
        subtitle={company.headline}
      />

      <div className="mt-6 grid gap-6 min-[1024px]:mt-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] min-[1024px]:items-start min-[1024px]:gap-8">
        <div className="grid min-w-0 gap-5">
          <ProfileFacts
            facts={[
              {
                key: "categories",
                icon: Layers,
                label: t("categories"),
                value:
                  categories.length > 0 ? (
                    <ProfileValueChips
                      values={categories.flatMap((category) =>
                        category.name ? [category.name] : [],
                      )}
                    />
                  ) : null,
              },
              {
                key: "address",
                icon: MapPin,
                wide: true,
                label: t("addressLabel"),
                value: primaryBranch
                  ? formatAddress(primaryBranch.location)
                  : null,
                ...(primaryBranch
                  ? {
                      action: (
                        <DirectionsLink
                          label={t("getDirections")}
                          location={primaryBranch.location}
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
                key: "offer",
                icon: ShoppingBag,
                label: t("offerLabel"),
                value:
                  offerNames.length > 0 ? (
                    <ProfileValueChips values={offerNames} />
                  ) : null,
              },
              {
                key: "services",
                icon: Truck,
                label: t("servicesLabel"),
                value:
                  serviceNames.length > 0 ? (
                    <ProfileValueChips values={serviceNames} />
                  ) : null,
              },
              {
                key: "ice",
                icon: IdCard,
                label: registration("ice"),
                value: company.registration.ice ? (
                  <>
                    <span className="tabular-nums" dir="ltr">
                      {company.registration.ice}
                    </span>
                    <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
                      {registration(
                        company.verified ? "verifiedNote" : "declaredNote",
                      )}
                    </span>
                  </>
                ) : null,
              },
              ...(company.registration.rcNumber
                ? [
                    {
                      key: "rcNumber",
                      icon: ScrollText,
                      label: registration("rcNumber"),
                      value: company.registration.rcNumber ? (
                        <>
                          <span className="tabular-nums" dir="ltr">
                            {company.registration.rcNumber}
                          </span>
                          <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
                            {registration(
                              company.verified
                                ? "verifiedNote"
                                : "declaredNote",
                            )}
                          </span>
                        </>
                      ) : null,
                    },
                  ]
                : []),
              {
                key: "verification",
                icon: company.verified ? BadgeCheck : ShieldQuestion,
                label: t("verification"),
                value: company.verified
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
                key: "activity",
                title: t("factGroups.activity"),
                facts: ["categories", "offer", "services"],
              },
              {
                key: "identity",
                title: t("factGroups.identity"),
                facts: ["ice", "rcNumber", "verification"],
              },
            ]}
            icon={ClipboardList}
            id="company-practical-info"
            notProvided={t("notProvided")}
            title={t("practicalInfo")}
          />

          {company.description ? (
            <ProfileSection
              icon={Building2}
              id="company-about"
              title={t("about")}
            >
              <p className="max-w-[70ch] whitespace-pre-line text-[0.98rem] leading-7 text-[#29464b] [overflow-wrap:anywhere]">
                {company.description}
              </p>
            </ProfileSection>
          ) : null}

          {services.length > 0 ? (
            <ProfileSection
              icon={Stethoscope}
              id="company-services"
              title={t("services")}
            >
              <ul className="m-0 grid list-none gap-x-6 gap-y-3 p-0 min-[640px]:grid-cols-2">
                {services.map((service) => (
                  <li
                    className="flex items-start gap-2.5 text-[0.95rem] text-[#29464b]"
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

          {equipment.length > 0 ? (
            <ProfileSection
              icon={Package}
              id="company-equipment"
              title={t("equipment")}
            >
              {saleCount > 0 || rentalCount > 0 ? (
                <p className="m-0 mb-4 flex flex-wrap gap-2">
                  {saleCount > 0 ? (
                    <OfferBadge
                      kind="sale"
                      label={t("saleCount", { count: saleCount })}
                    />
                  ) : null}
                  {rentalCount > 0 ? (
                    <OfferBadge
                      kind="rental"
                      label={t("rentalCount", { count: rentalCount })}
                    />
                  ) : null}
                </p>
              ) : null}
              <ul className="m-0 grid list-none gap-2.5 p-0 min-[640px]:grid-cols-2">
                {equipment.map((item) => {
                  const services = [
                    item.offersDelivery ? t("delivery") : null,
                    item.offersInstallation ? t("installation") : null,
                    item.offersMaintenance ? t("maintenance") : null,
                  ].filter((value): value is string => value !== null);
                  return (
                    <li
                      className="flex min-w-0 flex-col gap-3 rounded-2xl bg-[#f5f9f8] p-4 shadow-[inset_0_0_0_1px_rgba(20,45,50,0.04)]"
                      key={item.key}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#087f78] shadow-[0_0_0_1px_rgba(20,45,50,0.06)]">
                          <Package
                            aria-hidden="true"
                            size={18}
                            strokeWidth={1.75}
                          />
                        </span>
                        <p className="m-0 min-w-0 pt-2 font-semibold leading-6 text-[#171d1f] [overflow-wrap:anywhere]">
                          {item.name}
                        </p>
                      </div>
                      {item.offersSale || item.offersRental ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.offersSale ? (
                            <OfferBadge kind="sale" label={t("sale")} />
                          ) : null}
                          {item.offersRental ? (
                            <OfferBadge kind="rental" label={t("rental")} />
                          ) : null}
                        </div>
                      ) : null}
                      {services.length > 0 ? (
                        <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[0.82rem] text-[#3b5559]">
                          {services.map((service) => (
                            <li
                              className="flex items-center gap-1"
                              key={service}
                            >
                              <CircleCheck
                                aria-hidden="true"
                                className="text-[#087f78]"
                                size={14}
                                strokeWidth={2}
                              />
                              {service}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </ProfileSection>
          ) : null}

          {otherBranches.length > 0 ? (
            <ProfileSection
              icon={MapPinned}
              id="company-branches"
              title={t("otherLocations")}
            >
              <ul className="m-0 grid list-none gap-3 p-0">
                {otherBranches.map((branch) => (
                  <ProfileAddressCard
                    directionsLabel={t("getDirections")}
                    eyebrow={null}
                    key={`${branch.location.addressLine1}-${branch.location.city.slug}`}
                    location={branch.location}
                    title={branch.branchLabel ?? branch.location.city.name}
                  >
                    {branch.contactMethods.length > 0 ? (
                      <div className="mt-3">
                        <PublicContactList
                          contacts={branch.contactMethods}
                          labels={contactLabels}
                        />
                      </div>
                    ) : null}
                  </ProfileAddressCard>
                ))}
              </ul>
            </ProfileSection>
          ) : null}

          {company.affiliations.length > 0 ? (
            <ProfileSection
              icon={UsersRound}
              id="company-affiliated-professionals"
              title={t("affiliatedProfessionals")}
            >
              <ul className="m-0 grid list-none gap-2.5 p-0 min-[640px]:grid-cols-2">
                {company.affiliations.map((affiliation) => (
                  <li key={affiliation.slug}>
                    <Link
                      className="flex min-h-14 items-center gap-3 rounded-2xl p-2 pe-4 no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,box-shadow] duration-150 hover:bg-[#f6fbfa] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.35)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                      href={pathnames.professional(affiliation.slug)}
                    >
                      <ProviderMonogram
                        name={affiliation.displayName}
                        seed={affiliation.slug}
                        shape="person"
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
            contactLabels={contactLabels}
            contacts={contacts}
            slug={company.slug}
            targetType="company"
          />
          <ClaimListingCta kind="company" slug={company.slug} />
          <ListingRequestLink kind="company" slug={company.slug} />
        </div>

        <aside
          aria-label={t("contact")}
          className="grid min-w-0 gap-5 min-[1024px]:sticky min-[1024px]:top-24"
        >
          <ProfileContactCard
            contacts={contacts}
            copy={{
              title: t("contactTitle"),
              description: t("contactDescription", {
                name: company.displayName,
              }),
              missing: (channels) => t("contactMissing", { channels }),
              requestLabel: t("sendRequest"),
              labels: contactLabels,
              actions: {
                phone: t("call"),
                whatsapp: t("chat"),
                email: t("write"),
                website: t("visit"),
              },
            }}
            id="company-contact-details"
          />
          <OpeningHoursCard
            copy={{
              title: practical("openingHours"),
              closed: practical("closed"),
              notProvided: t("notProvided"),
              openNow: practical("openNow"),
              closedNow: practical("closedNow"),
              dayNames: Object.fromEntries(
                WEEKDAYS.map((day) => [day, practical(`days.${day}`)]),
              ) as Record<(typeof WEEKDAYS)[number], string>,
            }}
            hours={company.openingHours}
            timeZone={countryConfig.timeZone}
          />
        </aside>
      </div>
    </article>
  );
}

/** Sale and rental get distinct colors and icons so they read at a glance. */
function OfferBadge({
  kind,
  label,
}: {
  kind: "sale" | "rental";
  label: string;
}) {
  const Icon = kind === "sale" ? ShoppingBag : CalendarClock;
  return (
    <span
      className={
        kind === "sale"
          ? "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#087f78] px-2.5 text-xs font-bold text-white"
          : "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#3f4fa0] px-2.5 text-xs font-bold text-white"
      }
    >
      <Icon aria-hidden="true" size={13} strokeWidth={2.25} />
      {label}
    </span>
  );
}
