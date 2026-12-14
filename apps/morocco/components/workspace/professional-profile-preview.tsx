"use client";

import { useQuery } from "convex/react";
import {
  BadgeCheck,
  Banknote,
  ClipboardList,
  IdCard,
  Languages,
  MapPin,
  MapPinned,
  ScrollText,
  ShieldQuestion,
  Stethoscope,
  Truck,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { ProfessionalVerifiedBadge } from "@/components/professional/professional-verified-badge";
import { OpeningHoursCard } from "@/components/public-profile/opening-hours-card";
import {
  openingHoursPlaces,
  type OpeningHoursPlace,
} from "@/components/public-profile/opening-hours-places";
import {
  formatAddress,
  ProfileAddressCard,
  ProfileFacts,
  ProfileHero,
  ProfileSection,
  ProfileValueChips,
  type ProfileHeroMeta,
} from "@/components/public-profile/profile-layout";
import { formatConsultationFee } from "@/components/public-profile/profile-links";
import { catalogLabel } from "@/components/workspace/catalog-label";
import {
  ListingPreviewDialog,
  PreviewContactCard,
  PreviewHeroActions,
  PreviewLoading,
  PreviewServiceList,
  previewText,
  resolvePreviewOpeningHours,
} from "@/components/workspace/listing-profile-preview";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import type { AppLocale } from "@/i18n/locales";

export function ProfessionalProfilePreviewDialog({
  workspace,
  locale,
  open,
  onClose,
}: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <ListingPreviewDialog
      locale={locale}
      onClose={onClose}
      open={open}
      profileStatus={workspace.managed.profileStatus}
    >
      {(previewLocale) => (
        <ProfessionalProfilePreviewContent
          locale={previewLocale}
          workspace={workspace}
        />
      )}
    </ListingPreviewDialog>
  );
}

export function ProfessionalProfilePreviewContent({
  workspace,
  locale,
}: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
}) {
  const t = useTranslations("profile");
  const practical = useTranslations("practicalDetails");
  const registrationT = useTranslations("practicalDetails.registration");
  const previewT = useTranslations("provider.profilePreview");
  const details = useQuery(api.providers.practical.getPracticalDetails, {
    target: { kind: "professional", id: workspace.managed._id },
  });
  const mediaTarget = {
    kind: "professional" as const,
    professionalId: workspace.managed._id,
  };
  const profileImage = useQuery(
    api.listingMedia.queries.getManagedProfileImage,
    { target: mediaTarget },
  );
  const managedHours = useQuery(
    api.openingHours.queries.getManagedOpeningHours,
    { target: mediaTarget },
  );

  const listingDefaultHours = resolvePreviewOpeningHours(
    managedHours?.listing,
    locale,
  );
  const locationById = new Map(
    workspace.locations.map((loc) => [loc.professionalLocationId, loc]),
  );
  const placeHoursById = new Map<string, PublicOpeningHours | null>();
  for (const place of managedHours?.places ?? []) {
    if (place.place.kind === "professionalLocation") {
      placeHoursById.set(
        place.place.id,
        resolvePreviewOpeningHours(place.hours, locale) ?? listingDefaultHours,
      );
    }
  }
  const hoursPlaces: OpeningHoursPlace[] = managedHours
    ? openingHoursPlaces(
        managedHours.places.map((place) => {
          const matched =
            place.place.kind === "professionalLocation"
              ? locationById.get(place.place.id)
              : undefined;
          const effective =
            resolvePreviewOpeningHours(place.hours, locale) ??
            listingDefaultHours;
          return {
            label: place.label,
            location: {
              addressLine1: place.addressLine1,
              city: matched
                ? {
                    slug: matched.city.slug,
                    name: catalogLabel(matched.city, locale),
                  }
                : { slug: "", name: null },
              openingHours: effective,
            },
          };
        }),
        listingDefaultHours,
      )
    : [];

  const { managed } = workspace;
  const verified = managed.verificationStatus === "professional_verified";
  const headline = previewText(
    { fr: managed.headlineFr, ar: managed.headlineAr, en: managed.headlineEn },
    locale,
  );
  const bio = previewText(
    { fr: managed.bioFr, ar: managed.bioAr, en: managed.bioEn },
    locale,
  );

  const professions = [
    ...[...workspace.professions]
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
      .map((item) => ({ key: `catalog:${item.key}`, name: catalogLabel(item, locale) })),
    ...(managed.customProfessions ?? []).map((name, index) => ({
      key: `custom:${index}:${name}`,
      name,
    })),
  ];
  const specialties = [
    ...[...workspace.specialties]
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
      .map((item) => ({ key: `catalog:${item.key}`, name: catalogLabel(item, locale) })),
    ...(managed.customSpecialties ?? []).map((name, index) => ({
      key: `custom:${index}:${name}`,
      name,
    })),
  ];
  const services = [
    ...workspace.services.map((item) => ({
      key: `catalog:${item.key}`,
      name: catalogLabel(item, locale),
    })),
    ...(managed.customServices ?? []).map((name, index) => ({
      key: `custom:${index}:${name}`,
      name,
    })),
  ];
  const languages = [
    ...workspace.languages.map((item) => ({
      key: `catalog:${item.key}`,
      name: catalogLabel(item, locale),
    })),
    ...(managed.customLanguages ?? []).map((name, index) => ({
      key: `custom:${index}:${name}`,
      name,
    })),
  ];

  const locations = workspace.locations.map((loc) => ({
    isPrimary: loc.isPrimary,
    addressLine1: loc.addressLine1,
    ...(loc.addressLine2 ? { addressLine2: loc.addressLine2 } : {}),
    ...(loc.postalCode ? { postalCode: loc.postalCode } : {}),
    region: { slug: loc.region.slug, name: catalogLabel(loc.region, locale) },
    provincePrefecture: {
      slug: loc.provincePrefecture.slug,
      name: catalogLabel(loc.provincePrefecture, locale),
    },
    city: { slug: loc.city.slug, name: catalogLabel(loc.city, locale) },
    ...(loc.neighborhood
      ? {
          neighborhood: {
            slug: loc.neighborhood.slug,
            name: catalogLabel(loc.neighborhood, locale),
          },
        }
      : {}),
    openingHours:
      placeHoursById.get(loc.professionalLocationId) ?? listingDefaultHours,
  }));
  const primaryLocation =
    locations.find((loc) => loc.isPrimary) ?? locations[0];
  const otherLocations = locations.filter((loc) => loc !== primaryLocation);

  const areaNames = [
    ...new Set(
      workspace.serviceAreas.map((area) =>
        catalogLabel(
          area.neighborhood ??
            area.city ??
            area.provincePrefecture ??
            area.region,
          locale,
        ),
      ),
    ),
  ];

  const activeContacts = workspace.contactMethods.filter(
    (contact) => contact.status === "active",
  );
  const publicContacts = activeContacts
    .filter((contact) => contact.isPublic)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  const privateContactCount = activeContacts.length - publicContacts.length;

  const meta: ProfileHeroMeta[] = [];
  if (primaryLocation?.city.name) {
    meta.push({
      icon: MapPin,
      label: t("mainCity"),
      text: primaryLocation.city.name,
    });
  }
  if (languages.length > 0) {
    meta.push({
      icon: Languages,
      label: t("languages"),
      text: languages.map((lang) => lang.name).join(", "),
    });
  }
  if (details?.consultationFee) {
    meta.push({
      icon: Banknote,
      label: practical("consultationFee"),
      text: formatConsultationFee(
        details.consultationFee,
        locale,
        countryConfig.currency,
      ),
    });
  }

  const registrationFacts =
    details?.registration.applicable.flatMap((key) => {
      if (key !== "inpe" && key !== "ordreNumber") return [];
      const number = details.registration[key];
      return [
        {
          key,
          icon: key === "inpe" ? IdCard : ScrollText,
          label: registrationT(key),
          value: number ? (
            <>
              <span className="tabular-nums" dir="ltr">
                {number}
              </span>
              <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
                {registrationT(verified ? "verifiedNote" : "declaredNote")}
              </span>
            </>
          ) : null,
        },
      ];
    }) ?? [];

  return (
    <div className="grid gap-5" dir={locale === "ar" ? "rtl" : "ltr"}>
      {details === undefined ||
      profileImage === undefined ||
      managedHours === undefined ? (
        <PreviewLoading>{previewT("loadingPractical")}</PreviewLoading>
      ) : null}

      <ProfileHero
        actions={
          <PreviewHeroActions
            contacts={publicContacts}
            labels={{
              call: t("call"),
              whatsapp: t("whatsapp"),
              sendRequest: t("sendRequest"),
            }}
          />
        }
        badge={
          verified ? (
            <ProfessionalVerifiedBadge
              ariaLabel={t("verifiedAria")}
              label={t("verified")}
            />
          ) : null
        }
        image={profileImage?.image ?? null}
        kicker={
          [...professions, ...specialties]
            .map((entry) => entry.name)
            .join(" · ") || null
        }
        meta={meta}
        name={managed.displayName}
        shape="person"
        slug={managed.slug}
        subtitle={headline ?? previewT("noHeadlineInLocale")}
      />

      <div className="grid gap-5 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] min-[1024px]:items-start">
        <div className="grid min-w-0 gap-5">
          <ProfileFacts
            facts={[
              {
                key: "address",
                icon: MapPin,
                wide: true,
                label: t("addressLabel"),
                value: primaryLocation ? formatAddress(primaryLocation) : null,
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
                value:
                  languages.length > 0
                    ? languages.map((lang) => lang.name).join(", ")
                    : null,
              },
              {
                key: "consultation-fee",
                icon: Banknote,
                label: practical("consultationFee"),
                value: details?.consultationFee ? (
                  <>
                    {formatConsultationFee(
                      details.consultationFee,
                      locale,
                      countryConfig.currency,
                    )}
                    <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
                      {practical("feeIndicative")}
                    </span>
                  </>
                ) : null,
              },
              ...registrationFacts,
              {
                key: "verification",
                icon: verified ? BadgeCheck : ShieldQuestion,
                label: t("verification"),
                value: verified ? t("verifiedByPlatform") : t("notVerified"),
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
            id="preview-professional-practical-info"
            notProvided={t("notProvided")}
            title={t("practicalInfo")}
          />

          <ProfileSection
            icon={UserRound}
            id="preview-professional-about"
            title={t("about")}
          >
            {bio ? (
              <p className="max-w-[70ch] whitespace-pre-line text-[0.98rem] leading-7 text-[#29464b] [overflow-wrap:anywhere]">
                {bio}
              </p>
            ) : (
              <p className="text-sm text-[#6b8185]">
                {previewT("noBioInLocale")}
              </p>
            )}
          </ProfileSection>

          {services.length > 0 ? (
            <ProfileSection
              icon={Stethoscope}
              id="preview-professional-services"
              title={t("services")}
            >
              <PreviewServiceList services={services} />
            </ProfileSection>
          ) : null}

          {otherLocations.length > 0 ? (
            <ProfileSection
              icon={MapPinned}
              id="preview-professional-locations"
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
        </div>

        <aside className="grid min-w-0 gap-5">
          <PreviewContactCard
            contacts={publicContacts}
            copy={{
              title: t("contactTitle"),
              description: t("contactDescription", { name: managed.displayName }),
              labels: {
                phone: t("phone"),
                whatsapp: t("whatsapp"),
                email: t("email"),
                website: t("website"),
              },
            }}
            id="preview-professional-contacts"
            privateContactCount={privateContactCount}
          />

          <OpeningHoursCard
            headingId="preview-professional-opening-hours"
            notProvided={t("notProvided")}
            places={hoursPlaces}
            title={practical("openingHours")}
          />
        </aside>
      </div>
    </div>
  );
}
