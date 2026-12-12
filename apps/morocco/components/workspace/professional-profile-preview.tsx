"use client";

import { useQuery } from "convex/react";
import {
  BadgeCheck,
  Banknote,
  CircleCheck,
  ClipboardList,
  Eye,
  Globe2,
  IdCard,
  Languages,
  LoaderCircle,
  Mail,
  MapPin,
  MapPinned,
  MessageCircle,
  MessageSquareText,
  Phone,
  ScrollText,
  ShieldQuestion,
  Stethoscope,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { ProfessionalVerifiedBadge } from "@/components/professional/professional-verified-badge";
import { OpeningHoursCard } from "@/components/public-profile/opening-hours-card";
import {
  openingHoursPlaces,
  type OpeningHoursPlace,
} from "@/components/public-profile/opening-hours-places";
import {
  contactDisplayValue,
  formatAddress,
  ProfileAddressCard,
  ProfileFacts,
  ProfileHero,
  ProfileSection,
  ProfileValueChips,
  type ProfileHeroMeta,
} from "@/components/public-profile/profile-layout";
import { formatConsultationFee } from "@/components/public-profile/profile-links";
import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/components/workspace/catalog-label";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import type { AppLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";

const PREVIEW_LOCALES: readonly AppLocale[] = ["fr", "ar", "en"];

function resolvePreviewOpeningHours(
  hours:
    | {
        weekly: PublicOpeningHours["weekly"];
        noteFr?: string;
        noteAr?: string;
        noteEn?: string;
      }
    | null
    | undefined,
  locale: AppLocale,
): PublicOpeningHours | null {
  if (!hours) return null;
  const note =
    (locale === "ar"
      ? hours.noteAr
      : locale === "en"
        ? hours.noteEn
        : hours.noteFr) ??
    hours.noteFr ??
    null;
  return { weekly: hours.weekly, note };
}

function localizedHeadline(
  managed: ProfessionalWorkspace["managed"],
  locale: AppLocale,
): string | null {
  const value =
    locale === "ar"
      ? managed.headlineAr
      : locale === "en"
        ? managed.headlineEn
        : managed.headlineFr;
  return value && value.trim().length > 0 ? value.trim() : null;
}

function localizedBio(
  managed: ProfessionalWorkspace["managed"],
  locale: AppLocale,
): string | null {
  const value =
    locale === "ar"
      ? managed.bioAr
      : locale === "en"
        ? managed.bioEn
        : managed.bioFr;
  return value && value.trim().length > 0 ? value.trim() : null;
}

const CONTACT_ICON = {
  phone: Phone,
  whatsapp: MessageCircle,
  email: Mail,
  website: Globe2,
} as const;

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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const providerT = useTranslations("provider");
  const t = useTranslations("provider.profilePreview");
  const [previewLocale, setPreviewLocale] = useState<AppLocale>(locale);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const status = workspace.managed.profileStatus;
  const noticeKey =
    status === "archived"
      ? "noticeArchived"
      : status === "published"
        ? "noticePublished"
        : "noticeDraft";

  return (
    <dialog
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden bg-transparent p-2 text-[#142d32] sm:p-5 open:grid backdrop:bg-[#142d3275]"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={dialogRef}
    >
      <div className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-[1.5rem] border border-[#142d3220] bg-[#f4f7f6] shadow-[0_28px_90px_rgba(20,45,50,0.3)] sm:max-h-[calc(100dvh-2.5rem)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce6e3] bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <Badge className="border-[#087f7833] bg-[#eefaf7] text-[#09645f]">
              <Eye aria-hidden="true" size={13} />
              {t("badge")}
            </Badge>
            <Badge className="border-[#dce6e3] bg-[#f4f8f7] text-[#345459]">
              {providerT(`status.${status}`)}
            </Badge>
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-base font-semibold text-[#171d1f] sm:text-lg"
              id={titleId}
            >
              {t("title")}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              aria-label={t("previewLanguage")}
              className="inline-flex rounded-full border border-[#142d3214] bg-[#f4f7f6] p-0.5"
              role="group"
            >
              {PREVIEW_LOCALES.map((item) => (
                <button
                  aria-pressed={previewLocale === item}
                  className={cn(
                    "min-h-8 rounded-full px-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]",
                    previewLocale === item
                      ? "bg-white text-[#09645f] shadow-xs"
                      : "text-[#567176] hover:text-[#142d32]",
                  )}
                  key={item}
                  onClick={() => setPreviewLocale(item)}
                  type="button"
                >
                  {providerT(`locale.${item}`)}
                </button>
              ))}
            </div>
            <button
              aria-label={t("close")}
              className={cn(secondaryButtonClassName, "min-h-9 px-3 text-xs")}
              onClick={onClose}
              type="button"
            >
              <X aria-hidden="true" size={15} />
              <span className="hidden sm:inline">{t("close")}</span>
            </button>
          </div>
        </div>

        <p
          className="border-b border-[#ead1ac] bg-[#fff8ec] px-4 py-2.5 text-xs leading-5 font-medium text-[#5c3b0d] sm:px-6"
          id={descriptionId}
        >
          {t(noticeKey)}
        </p>

        <div className="overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-6">
          {open ? (
            <ProfessionalProfilePreviewContent
              locale={previewLocale}
              workspace={workspace}
            />
          ) : null}
        </div>
      </div>
      <button
        aria-label={t("close")}
        className="absolute inset-0 size-full bg-transparent"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
    </dialog>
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
  const headline = localizedHeadline(managed, locale);
  const bio = localizedBio(managed, locale);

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
  const primaryPhone = publicContacts.find((c) => c.type === "phone");
  const primaryWhatsapp = publicContacts.find((c) => c.type === "whatsapp");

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
        <p className="flex items-center gap-2 text-xs font-medium text-[#567176]">
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
            size={14}
          />
          {previewT("loadingPractical")}
        </p>
      ) : null}

      <ProfileHero
        actions={
          <>
            {primaryPhone ? (
              <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#087f78] px-5 text-[0.86rem] font-bold text-white opacity-90">
                <Phone aria-hidden="true" size={16} strokeWidth={2} />
                {t("call")}
                <span className="font-semibold opacity-85" dir="ltr">
                  {contactDisplayValue(primaryPhone)}
                </span>
              </span>
            ) : null}
            {primaryWhatsapp ? (
              <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#128c4a] px-5 text-[0.86rem] font-bold text-white opacity-90">
                <MessageCircle aria-hidden="true" size={16} strokeWidth={2} />
                {t("whatsapp")}
              </span>
            ) : null}
            <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white/85 px-5 text-[0.86rem] font-bold text-[#142d32] shadow-[0_0_0_1px_rgba(20,45,50,0.12)]">
              <MessageSquareText aria-hidden="true" size={17} strokeWidth={2} />
              {t("sendRequest")}
            </span>
          </>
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
          <section
            aria-labelledby="preview-professional-contacts"
            className="relative isolate min-w-0 overflow-hidden rounded-[1.75rem] bg-[linear-gradient(160deg,#0c524d_0%,#083b38_100%)] p-3 text-white shadow-[0_24px_48px_-28px_rgba(8,59,56,0.7)]"
          >
            <div className="px-3 pt-3 pb-4">
              <h3
                className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.2rem] font-semibold tracking-[-0.03em]"
                id="preview-professional-contacts"
              >
                {t("contactTitle")}
              </h3>
              <p className="mt-1.5 text-[0.88rem] leading-6 text-white/75">
                {t("contactDescription", { name: managed.displayName })}
              </p>
            </div>
            {publicContacts.length > 0 ? (
              <ul className="m-0 grid min-w-0 list-none gap-1.5 p-0">
                {publicContacts.map((contact) => {
                  const Icon = CONTACT_ICON[contact.type];
                  return (
                    <li
                      className="flex min-h-14 min-w-0 items-center gap-3 rounded-2xl bg-white/[0.08] p-2 pe-3 text-white"
                      key={contact._id}
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-xl",
                          contact.type === "whatsapp"
                            ? "bg-[#25d366] text-[#083b38]"
                            : "bg-white/[0.12] text-[#9fe7d8]",
                        )}
                      >
                        <Icon aria-hidden="true" size={18} strokeWidth={2} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-white/65">
                          {t(contact.type)}
                        </span>
                        <span
                          className="block truncate text-[0.95rem] font-semibold rtl:text-end"
                          dir="ltr"
                        >
                          {contactDisplayValue(contact)}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mx-3 mb-2 rounded-xl bg-white/[0.08] px-3 py-2.5 text-xs leading-5 text-white/80">
                {previewT("noPublicContacts")}
              </p>
            )}
            {privateContactCount > 0 ? (
              <p className="mx-3 mt-3 mb-1 text-xs leading-5 text-white/65">
                {previewT("privateContactsHidden", {
                  count: privateContactCount,
                })}
              </p>
            ) : null}
          </section>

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
