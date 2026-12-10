import {
  ArrowRight,
  MapPin,
  PackageCheck,
  Settings,
  ShoppingBag,
  Truck,
  Wrench,
} from "lucide-react";

import { VerifiedBadge } from "@/components/home/verified-badge";
import { ListingAvatar } from "@/components/public-profile/listing-avatar";
import { OpeningStatusBadge } from "@/components/public-profile/opening-hours";
import type {
  PublicCompanyCard,
  PublicProfessionalCard,
} from "@/domain/public-directory";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type PublicProviderCardCopy = {
  verified: string;
  viewProfile: string;
  physicalLocation: string;
  serviceAreas: string;
  services: string;
  equipment: string;
  capabilities: {
    sale: string;
    rental: string;
    delivery: string;
    installation: string;
    maintenance: string;
  };
};

function visibleName(item: { name: string | null; slug: string }) {
  return item.name ?? item.slug;
}

function CardLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start pt-4 text-sm font-bold text-[#087f78] no-underline transition-[color,gap] before:absolute before:inset-0 hover:gap-2 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
      data-profile=""
      href={href}
    >
      {label}
      <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
    </Link>
  );
}

function GeographySummary({
  primaryCity,
  serviceAreaCities,
  copy,
}: {
  primaryCity: { name: string | null; slug: string } | null;
  serviceAreaCities: readonly { name: string | null; slug: string }[];
  copy: PublicProviderCardCopy;
}) {
  return (
    <dl className="mt-3 grid gap-2 text-xs text-[#567176]">
      {primaryCity ? (
        <div className="flex min-w-0 items-start gap-2">
          <MapPin
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[#087f78]"
            size={15}
          />
          <dt className="sr-only">{copy.physicalLocation}</dt>
          <dd className="font-semibold">{visibleName(primaryCity)}</dd>
        </div>
      ) : null}
      {serviceAreaCities.length > 0 ? (
        <div className="flex min-w-0 items-start gap-2">
          <Truck
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[#087f78]"
            size={15}
          />
          <dt className="shrink-0 font-bold text-[#29464b]">
            {copy.serviceAreas}:
          </dt>
          <dd className="min-w-0">
            {serviceAreaCities.map(visibleName).join(" · ")}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

export function PublicProfessionalCardView({
  professional,
  copy,
}: {
  professional: PublicProfessionalCard;
  copy: PublicProviderCardCopy;
}) {
  const primaryLabel = professional.primarySpecialty
    ? visibleName(professional.primarySpecialty)
    : professional.primaryProfession
      ? visibleName(professional.primaryProfession)
      : null;

  return (
    <article className="group/card relative flex h-full min-w-0 flex-col rounded-[1.2rem] border border-[#142d3214] bg-white p-5 shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_16px_36px_rgba(35,65,67,0.09)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none">
      <div className="flex items-start gap-3">
        {/* The name is the adjacent heading, so the thumbnail is decorative. */}
        <ListingAvatar alt="" image={professional.profileImage} name={professional.displayName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl leading-tight font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere]">
              {professional.displayName}
            </h2>
            {professional.verified ? (
              <VerifiedBadge label={copy.verified} />
            ) : null}
          </div>
          {primaryLabel ? (
            <p className="mt-1 text-sm font-bold text-[#087f78]">
              {primaryLabel}
            </p>
          ) : null}
        </div>
      </div>

      {professional.headline ? (
        <p className="mt-4 line-clamp-3 text-sm leading-6 text-[#29464b]">
          {professional.headline}
        </p>
      ) : null}

      <GeographySummary
        copy={copy}
        primaryCity={professional.primaryLocationCity}
        serviceAreaCities={professional.serviceAreaCities}
      />
      {professional.openingHours ? (
        <div className="mt-3">
          <OpeningStatusBadge hours={professional.openingHours} />
        </div>
      ) : null}

      {professional.services.length > 0 ? (
        <ul
          aria-label={copy.services}
          className="mt-4 flex list-none flex-wrap gap-1.5 p-0"
        >
          {professional.services.map((service) => (
            <li
              className="rounded-full border border-[#087f7820] bg-[#eefaf7] px-2.5 py-1 text-xs font-bold text-[#09645f]"
              key={service.slug}
            >
              {visibleName(service)}
            </li>
          ))}
        </ul>
      ) : null}

      <CardLink
        href={pathnames.professional(professional.slug)}
        label={copy.viewProfile}
      />
    </article>
  );
}

const CAPABILITY_ICONS = {
  sale: ShoppingBag,
  rental: PackageCheck,
  delivery: Truck,
  installation: Wrench,
  maintenance: Settings,
} as const;

export function PublicCompanyCardView({
  company,
  copy,
}: {
  company: PublicCompanyCard;
  copy: PublicProviderCardCopy;
}) {
  const capabilities = (
    Object.keys(CAPABILITY_ICONS) as Array<keyof typeof CAPABILITY_ICONS>
  ).filter((capability) =>
    company.equipment.some((equipment) =>
      capability === "sale"
        ? equipment.offersSale
        : capability === "rental"
          ? equipment.offersRental
          : capability === "delivery"
            ? equipment.offersDelivery
            : capability === "installation"
              ? equipment.offersInstallation
              : equipment.offersMaintenance,
    ),
  );

  return (
    <article className="group/card relative flex h-full min-w-0 flex-col rounded-[1.2rem] border border-[#142d3214] bg-white p-5 shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_16px_36px_rgba(35,65,67,0.09)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none">
      <div className="flex items-start gap-3">
        <ListingAvatar alt="" image={company.profileImage} name={company.displayName} shape="logo" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl leading-tight font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere]">
              {company.displayName}
            </h2>
            {company.verified ? <VerifiedBadge label={copy.verified} /> : null}
          </div>
          {company.primaryCategory ? (
            <p className="mt-1 text-sm font-bold text-[#087f78]">
              {visibleName(company.primaryCategory)}
            </p>
          ) : null}
        </div>
      </div>

      {company.headline ? (
        <p className="mt-4 line-clamp-3 text-sm leading-6 text-[#29464b]">
          {company.headline}
        </p>
      ) : null}

      <GeographySummary
        copy={copy}
        primaryCity={company.primaryLocationCity}
        serviceAreaCities={company.serviceAreaCities}
      />
      {company.openingHours ? (
        <div className="mt-3">
          <OpeningStatusBadge hours={company.openingHours} />
        </div>
      ) : null}

      {company.services.length > 0 ? (
        <ul
          aria-label={copy.services}
          className="mt-4 flex list-none flex-wrap gap-1.5 p-0"
        >
          {company.services.map((service) => (
            <li
              className="rounded-full border border-[#087f7820] bg-[#eefaf7] px-2.5 py-1 text-xs font-bold text-[#09645f]"
              key={service.slug}
            >
              {visibleName(service)}
            </li>
          ))}
        </ul>
      ) : null}

      {company.equipment.length > 0 ? (
        <p className="mt-3 text-xs leading-5 text-[#567176]">
          <strong className="text-[#29464b]">{copy.equipment}:</strong>{" "}
          {company.equipment.map(visibleName).join(" · ")}
        </p>
      ) : null}

      {capabilities.length > 0 ? (
        <ul
          className="mt-3 flex list-none flex-wrap gap-x-3 gap-y-2 border-t border-[#142d3212] pt-3 text-xs font-semibold text-[#29464b]"
          aria-label={copy.equipment}
        >
          {capabilities.map((capability) => {
            const Icon = CAPABILITY_ICONS[capability];
            return (
              <li className="inline-flex items-center gap-1.5" key={capability}>
                <Icon
                  aria-hidden="true"
                  className="text-[#087f78]"
                  size={14}
                />
                {copy.capabilities[capability]}
              </li>
            );
          })}
        </ul>
      ) : null}

      <CardLink
        href={pathnames.company(company.slug)}
        label={copy.viewProfile}
      />
    </article>
  );
}
