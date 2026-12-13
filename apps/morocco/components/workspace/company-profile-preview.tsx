"use client";

import { useQuery } from "convex/react";
import {
  BadgeCheck,
  Building2,
  ClipboardList,
  IdCard,
  Layers,
  MapPin,
  MapPinned,
  Package,
  ScrollText,
  ShieldQuestion,
  ShoppingBag,
  Stethoscope,
  Truck,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { CompanyEquipmentList } from "@/components/company/company-equipment-list";
import { CompanyVerifiedBadge } from "@/components/company/company-verified-badge";
import { OpeningHoursCard } from "@/components/public-profile/opening-hours-card";
import { openingHoursPlaces } from "@/components/public-profile/opening-hours-places";
import {
  formatAddress,
  ProfileAddressCard,
  ProfileFacts,
  ProfileHero,
  ProfileSection,
  ProfileValueChips,
  type ProfileHeroMeta,
} from "@/components/public-profile/profile-layout";
import { PublicContactList } from "@/components/public-profile/public-contact-list";
import { equipmentCardData } from "@/components/workspace/company-products-settings";
import type { CompanyWorkspace } from "@/components/workspace/company-settings-tables";
import {
  ListingPreviewDialog,
  PreviewContactCard,
  PreviewHeroActions,
  PreviewLoading,
  PreviewServiceList,
  previewText,
  resolvePreviewOpeningHours,
} from "@/components/workspace/listing-profile-preview";
import { api } from "@/convex/_generated/api";
import { getLocalizedName } from "@/convex/localization";
import { isSafeProviderContactValue } from "@/convex/providers/contactValidation";
import type { AppLocale } from "@/i18n/locales";

type ManagedContact = CompanyWorkspace["contactMethods"][number];
type GeographyRecord = CompanyWorkspace["branches"][number]["city"];

const CONTACT_TYPE_ORDER = ["phone", "whatsapp", "email", "website"] as const;

function publicContactsOf<Contact extends Omit<ManagedContact, "_id">>(
  contacts: readonly Contact[],
): Contact[] {
  return contacts.filter(
    (contact) =>
      contact.status === "active" &&
      contact.isPublic &&
      isSafeProviderContactValue(contact.type, contact.value),
  );
}

/** Same order as the public contact card, each channel value once. */
function contactCardEntries<Contact extends Omit<ManagedContact, "_id">>(
  contacts: readonly Contact[],
): Contact[] {
  const seen = new Set<string>();
  return CONTACT_TYPE_ORDER.flatMap((type) =>
    contacts
      .filter((contact) => contact.type === type)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
  ).filter((contact) => {
    const key = `${contact.type}:${contact.value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Catalog entries without a name in this language are not published. */
function namedEntries<
  Entry extends { key: string; nameFr: string; nameAr: string; nameEn?: string },
>(entries: readonly Entry[], locale: AppLocale) {
  return entries.flatMap((entry) => {
    const name = getLocalizedName(entry, locale);
    return name ? [{ ...entry, name }] : [];
  });
}

export function CompanyProfilePreviewDialog({
  workspace,
  locale,
  open,
  onClose,
}: {
  workspace: CompanyWorkspace;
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
        <CompanyProfilePreviewContent
          locale={previewLocale}
          workspace={workspace}
        />
      )}
    </ListingPreviewDialog>
  );
}

/** Mirrors the public company page with the saved, publishable data only. */
export function CompanyProfilePreviewContent({
  workspace,
  locale,
}: {
  workspace: CompanyWorkspace;
  locale: AppLocale;
}) {
  const t = useTranslations("companyProfile");
  const practical = useTranslations("practicalDetails");
  const registrationT = useTranslations("practicalDetails.registration");
  const previewT = useTranslations("provider.profilePreview");
  const { managed } = workspace;

  // This query refuses members who cannot edit the listing; the other two
  // answer null for them and for archived listings.
  const canReadDetails = workspace.membershipPermissions.includes("listing.edit");
  const details = useQuery(
    api.providers.practical.getPracticalDetails,
    canReadDetails ? { target: { kind: "company", id: managed._id } } : "skip",
  );
  const mediaTarget = { kind: "company" as const, companyId: managed._id };
  const profileImage = useQuery(
    api.listingMedia.queries.getManagedProfileImage,
    { target: mediaTarget },
  );
  const managedHours = useQuery(
    api.openingHours.queries.getManagedOpeningHours,
    { target: mediaTarget },
  );
  const isLoading =
    (canReadDetails && details === undefined) ||
    profileImage === undefined ||
    managedHours === undefined;

  const verified = managed.verificationStatus === "company_verified";
  const headline = previewText(
    { fr: managed.headlineFr, ar: managed.headlineAr, en: managed.headlineEn },
    locale,
  );
  const description = previewText(
    {
      fr: managed.descriptionFr,
      ar: managed.descriptionAr,
      en: managed.descriptionEn,
    },
    locale,
  );

  const categories = namedEntries(workspace.categories, locale);
  const services = [
    ...namedEntries(workspace.services, locale),
    ...(managed.customServices ?? []).map((name, index) => ({
      key: `custom:${index}:${name}`,
      name,
    })),
  ];
  const equipment = workspace.equipment
    .filter((entry) => entry.details.name || getLocalizedName(entry, locale))
    .map((entry) => equipmentCardData(entry, locale));
  const offerNames = [
    equipment.some((item) => item.offersSale) ? t("sale") : null,
    equipment.some((item) => item.offersRental) ? t("rental") : null,
  ].filter((value) => value !== null);
  const serviceNames = [
    equipment.some((item) => item.offersDelivery) ? t("delivery") : null,
    equipment.some((item) => item.offersInstallation) ? t("installation") : null,
    equipment.some((item) => item.offersMaintenance) ? t("maintenance") : null,
  ].filter((value) => value !== null);

  const place = (record: GeographyRecord) => ({
    slug: record.slug,
    name: getLocalizedName(record, locale),
  });
  const listingDefaultHours = resolvePreviewOpeningHours(
    managedHours?.listing,
    locale,
  );
  const branches = workspace.branches
    .filter((branch) => branch.status === "active" && branch.isPublic)
    .map((branch) => ({
      id: branch._id,
      label: branch.branchLabel,
      isPrimary: branch.isPrimary,
      allContacts: branch.contactMethods,
      contacts: publicContactsOf(branch.contactMethods),
      location: {
        isPrimary: branch.isPrimary,
        addressLine1: branch.addressLine1,
        ...(branch.addressLine2 ? { addressLine2: branch.addressLine2 } : {}),
        ...(branch.postalCode ? { postalCode: branch.postalCode } : {}),
        region: place(branch.region),
        provincePrefecture: place(branch.provincePrefecture),
        city: place(branch.city),
        ...(branch.neighborhood
          ? { neighborhood: place(branch.neighborhood) }
          : {}),
        openingHours:
          resolvePreviewOpeningHours(
            managedHours?.places.find(({ place: { id } }) => id === branch._id)
              ?.hours,
            locale,
          ) ?? listingDefaultHours,
      },
    }));
  const primaryBranch =
    branches.find((branch) => branch.isPrimary) ?? branches[0];
  const otherBranches = branches.filter((branch) => branch !== primaryBranch);

  const areaNames = [
    ...new Set(
      workspace.serviceAreas.flatMap((area) => {
        const name = [
          area.neighborhood,
          area.city,
          area.provincePrefecture,
          area.region,
        ]
          .map((record) => (record ? getLocalizedName(record, locale) : null))
          .find(Boolean);
        return name ? [name] : [];
      }),
    ),
  ];

  // Company channels first; the primary branch's channels complete them.
  const contacts = contactCardEntries([
    ...publicContactsOf(workspace.contactMethods),
    ...(primaryBranch?.contacts ?? []),
  ]);
  const privateContactCount = [
    ...workspace.contactMethods,
    ...(primaryBranch?.allContacts ?? []),
  ].filter((contact) => contact.status === "active" && !contact.isPublic).length;
  const contactLabels = {
    phone: t("phone"),
    whatsapp: t("whatsapp"),
    email: t("email"),
    website: t("website"),
  };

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

  const registrationValue = (number: string) => (
    <>
      <span className="tabular-nums" dir="ltr">
        {number}
      </span>
      <span className="mt-0.5 block text-xs font-normal text-[#6b8185]">
        {registrationT(verified ? "verifiedNote" : "declaredNote")}
      </span>
    </>
  );
  const ice = details?.registration.ice;
  const rcNumber = details?.registration.rcNumber;

  return (
    <div className="grid gap-5" dir={locale === "ar" ? "rtl" : "ltr"}>
      {isLoading ? (
        <PreviewLoading>{previewT("loadingCompanyDetails")}</PreviewLoading>
      ) : null}

      <ProfileHero
        actions={
          <PreviewHeroActions
            contacts={contacts}
            labels={{
              call: t("call"),
              whatsapp: t("whatsapp"),
              sendRequest: t("sendRequest"),
            }}
          />
        }
        badge={
          verified ? (
            <CompanyVerifiedBadge
              ariaLabel={t("verifiedAria")}
              label={t("verified")}
            />
          ) : null
        }
        image={profileImage?.image ?? null}
        kicker={categories.map(({ name }) => name).join(" · ") || null}
        meta={meta}
        name={managed.displayName}
        shape="organization"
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
                value: primaryBranch
                  ? formatAddress(primaryBranch.location)
                  : null,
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
                key: "categories",
                icon: Layers,
                label: t("categories"),
                value:
                  categories.length > 0 ? (
                    <ProfileValueChips
                      values={categories.map(({ name }) => name)}
                    />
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
              ...(details
                ? [
                    {
                      key: "ice",
                      icon: IdCard,
                      label: registrationT("ice"),
                      value: ice ? registrationValue(ice) : null,
                    },
                  ]
                : []),
              ...(rcNumber
                ? [
                    {
                      key: "rcNumber",
                      icon: ScrollText,
                      label: registrationT("rcNumber"),
                      value: registrationValue(rcNumber),
                    },
                  ]
                : []),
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
            id="preview-company-practical-info"
            notProvided={t("notProvided")}
            title={t("practicalInfo")}
          />

          <ProfileSection
            icon={Building2}
            id="preview-company-about"
            title={t("about")}
          >
            {description ? (
              <p className="max-w-[70ch] whitespace-pre-line text-[0.98rem] leading-7 text-[#29464b] [overflow-wrap:anywhere]">
                {description}
              </p>
            ) : (
              <p className="text-sm text-[#6b8185]">
                {previewT("noDescriptionInLocale")}
              </p>
            )}
          </ProfileSection>

          {services.length > 0 ? (
            <ProfileSection
              icon={Stethoscope}
              id="preview-company-services"
              title={t("services")}
            >
              <PreviewServiceList services={services} />
            </ProfileSection>
          ) : null}

          {equipment.length > 0 ? (
            <ProfileSection
              icon={Package}
              id="preview-company-equipment"
              title={t("equipment")}
            >
              <CompanyEquipmentList equipment={equipment} />
            </ProfileSection>
          ) : null}

          {otherBranches.length > 0 ? (
            <ProfileSection
              icon={MapPinned}
              id="preview-company-branches"
              title={t("otherLocations")}
            >
              <ul className="m-0 grid list-none gap-3 p-0">
                {otherBranches.map((branch) => (
                  <ProfileAddressCard
                    directionsLabel={t("getDirections")}
                    eyebrow={null}
                    key={branch.id}
                    location={branch.location}
                    title={branch.label ?? branch.location.city.name}
                  >
                    {branch.contacts.length > 0 ? (
                      <div className="mt-3">
                        <PublicContactList
                          contacts={branch.contacts}
                          labels={contactLabels}
                        />
                      </div>
                    ) : null}
                  </ProfileAddressCard>
                ))}
              </ul>
            </ProfileSection>
          ) : null}
        </div>

        <aside className="grid min-w-0 gap-5">
          <PreviewContactCard
            contacts={contacts}
            copy={{
              title: t("contactTitle"),
              description: t("contactDescription", {
                name: managed.displayName,
              }),
              labels: contactLabels,
            }}
            id="preview-company-contacts"
            privateContactCount={privateContactCount}
          />

          {/* Null means the hours cannot be read here, not that none are set. */}
          {managedHours === null ? null : (
            <OpeningHoursCard
              headingId="preview-company-opening-hours"
              notProvided={t("notProvided")}
              places={openingHoursPlaces(branches, listingDefaultHours)}
              title={practical("openingHours")}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
