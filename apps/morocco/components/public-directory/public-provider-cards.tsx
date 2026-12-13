import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  MapPin,
  Settings,
  ShoppingBag,
  Truck,
  Wrench,
} from "lucide-react";

import { OpeningStatusBadge } from "@/components/public-profile/opening-hours";
import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import type { PublicProfileImage } from "@/convex/listingMedia/validators";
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

type HeadingLevel = "h2" | "h3";

const MAX_VISIBLE_SERVICES = 3;
const MAX_VISIBLE_AREAS = 2;

const cardClassName =
  "group/card relative flex h-full min-w-0 flex-col rounded-[1.5rem] bg-white p-5 shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_1px_2px_rgba(20,45,50,0.04),0_12px_30px_-18px_rgba(20,45,50,0.16)] transition-[box-shadow,translate] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(8,127,120,0.3),0_2px_4px_rgba(20,45,50,0.04),0_20px_42px_-20px_rgba(20,45,50,0.26)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none";

function visibleName(item: { name: string | null; slug: string }) {
  return item.name ?? item.slug;
}

function CardIdentity({
  as: Heading,
  name,
  slug,
  shape,
  image,
  verified,
  verifiedLabel,
  kicker,
  city,
  cityLabel,
}: {
  as: HeadingLevel;
  name: string;
  slug: string;
  shape: "person" | "organization";
  image: PublicProfileImage | null;
  verified: boolean;
  verifiedLabel: string;
  kicker: string | null;
  city: string | null;
  cityLabel: string;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <ProviderMonogram
        className="size-14 text-[1.05rem]"
        image={image}
        name={name}
        seed={slug}
        shape={shape}
        verified={verified}
      />
      <div className="min-w-0 flex-1 pt-0.5">
        <Heading className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.08rem] leading-snug font-semibold tracking-[-0.025em] text-[#11201f] [overflow-wrap:anywhere]">
          {name}
        </Heading>
        {kicker ? (
          <p className="mt-0.5 line-clamp-1 text-[0.85rem] font-semibold text-[#087f78]">
            {kicker}
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8rem] text-[#567176]">
          {city ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin
                aria-hidden="true"
                className="shrink-0 text-[#6b8185]"
                size={14}
                strokeWidth={2}
              />
              <span className="sr-only">{cityLabel}: </span>
              <span className="truncate font-semibold text-[#29464b]">
                {city}
              </span>
            </span>
          ) : null}
          {verified ? (
            <span className="inline-flex items-center gap-1 font-semibold text-[#087f78]">
              <BadgeCheck aria-hidden="true" size={14} strokeWidth={2.2} />
              {verifiedLabel}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Compact open/closed status of the listing's primary place. */
function CardOpeningStatus({ hours }: { hours: PublicOpeningHours | null }) {
  if (!hours) return null;
  return (
    <div className="mt-3">
      <OpeningStatusBadge hours={hours} />
    </div>
  );
}

function Headline({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className="mt-3.5 line-clamp-2 text-[0.88rem] leading-6 text-[#3b5a5f]">
      {text}
    </p>
  );
}

function ServiceChips({
  services,
  label,
}: {
  services: readonly { key: string; slug: string; name: string | null }[];
  label: string;
}) {
  if (services.length === 0) return null;
  const visible = services.slice(0, MAX_VISIBLE_SERVICES);
  const hidden = services.length - visible.length;

  return (
    <ul
      aria-label={label}
      className="mt-3.5 flex list-none flex-wrap gap-1.5 p-0"
    >
      {visible.map((service) => (
        <li
          className="max-w-full truncate rounded-full bg-[#f3f8f7] px-2.5 py-1 text-[0.75rem] font-semibold text-[#29464b] shadow-[inset_0_0_0_1px_rgba(20,45,50,0.06)]"
          key={service.slug}
        >
          {visibleName(service)}
        </li>
      ))}
      {hidden > 0 ? (
        <li className="rounded-full px-1.5 py-1 text-[0.75rem] font-semibold text-[#6b8185] tabular-nums">
          +{hidden}
        </li>
      ) : null}
    </ul>
  );
}

/** Where the provider travels to, when it lists service areas. */
function ServiceAreas({
  cities,
  label,
}: {
  cities: readonly { name: string | null; slug: string }[];
  label: string;
}) {
  if (cities.length === 0) return null;
  const visible = cities.slice(0, MAX_VISIBLE_AREAS);
  const hidden = cities.length - visible.length;
  return (
    <dl className="mt-3 flex min-w-0 items-start gap-1.5 text-[0.8rem] text-[#567176]">
      <Truck
        aria-hidden="true"
        className="mt-px shrink-0 text-[#087f78]"
        size={15}
        strokeWidth={2}
      />
      <dt className="shrink-0 font-semibold text-[#29464b]">{label}:</dt>
      <dd className="m-0 min-w-0 line-clamp-1">
        {visible.map(visibleName).join(", ")}
        {hidden > 0 ? ` +${hidden}` : ""}
      </dd>
    </dl>
  );
}

/** Footer row; its link covers the whole card. */
function CardFooter({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-auto pt-4">
      <Link
        className="flex min-h-11 items-center justify-between gap-3 border-t border-[#142d320f] pt-3 text-[0.85rem] font-bold text-[#087f78] no-underline transition-colors duration-150 before:absolute before:inset-0 before:rounded-[1.5rem] hover:text-[#09645f] focus-visible:outline-none"
        data-profile=""
        href={href}
      >
        {label}
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-[#e2f2ee] transition-[background-color,color] duration-150 group-hover/card:bg-[#087f78] group-hover/card:text-white"
        >
          <ArrowRight className="rtl:rotate-180" size={15} strokeWidth={2.25} />
        </span>
      </Link>
    </div>
  );
}

export function PublicProfessionalCardView({
  professional,
  copy,
  headingLevel = "h2",
}: {
  professional: PublicProfessionalCard;
  copy: PublicProviderCardCopy;
  headingLevel?: HeadingLevel;
}) {
  const kicker = [professional.primarySpecialty, professional.primaryProfession]
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .map(visibleName)
    .join(" · ");

  return (
    <article className={cardClassName}>
      <CardIdentity
        as={headingLevel}
        city={
          professional.primaryLocationCity
            ? visibleName(professional.primaryLocationCity)
            : null
        }
        cityLabel={copy.physicalLocation}
        image={professional.profileImage}
        kicker={kicker || null}
        name={professional.displayName}
        shape="person"
        slug={professional.slug}
        verified={professional.verified}
        verifiedLabel={copy.verified}
      />
      <Headline text={professional.headline} />
      <CardOpeningStatus hours={professional.openingHours} />
      <ServiceAreas
        cities={professional.serviceAreaCities}
        label={copy.serviceAreas}
      />
      <ServiceChips label={copy.services} services={professional.services} />
      <CardFooter
        href={pathnames.professional(professional.slug)}
        label={copy.viewProfile}
      />
    </article>
  );
}

const CAPABILITIES = [
  "sale",
  "rental",
  "delivery",
  "installation",
  "maintenance",
] as const;
type Capability = (typeof CAPABILITIES)[number];

const CAPABILITY_ICONS = {
  sale: ShoppingBag,
  rental: CalendarClock,
  delivery: Truck,
  installation: Wrench,
  maintenance: Settings,
} as const;

/** Sale and rental are what visitors compare first, so they get color. */
const CAPABILITY_TONES: Record<Capability, string> = {
  sale: "bg-[#e2f2ee] text-[#09645f]",
  rental: "bg-[#e8ebf8] text-[#3f4fa0]",
  delivery: "bg-[#f3f8f7] text-[#29464b]",
  installation: "bg-[#f3f8f7] text-[#29464b]",
  maintenance: "bg-[#f3f8f7] text-[#29464b]",
};

function offers(
  equipment: PublicCompanyCard["equipment"][number],
  capability: Capability,
) {
  switch (capability) {
    case "sale":
      return equipment.offersSale;
    case "rental":
      return equipment.offersRental;
    case "delivery":
      return equipment.offersDelivery;
    case "installation":
      return equipment.offersInstallation;
    case "maintenance":
      return equipment.offersMaintenance;
  }
}

export function PublicCompanyCardView({
  company,
  copy,
  equipmentSlug,
  headingLevel = "h2",
}: {
  company: PublicCompanyCard;
  copy: PublicProviderCardCopy;
  /** Limits the offer badges to the equipment the visitor is looking for. */
  equipmentSlug?: string | undefined;
  headingLevel?: HeadingLevel;
}) {
  const capabilities = CAPABILITIES.filter((capability) =>
    company.equipment.some(
      (equipment) =>
        (equipmentSlug === undefined || equipment.slug === equipmentSlug) &&
        offers(equipment, capability),
    ),
  );

  return (
    <article className={cardClassName}>
      <CardIdentity
        as={headingLevel}
        city={
          company.primaryLocationCity
            ? visibleName(company.primaryLocationCity)
            : null
        }
        cityLabel={copy.physicalLocation}
        image={company.profileImage}
        kicker={
          company.primaryCategory ? visibleName(company.primaryCategory) : null
        }
        name={company.displayName}
        shape="organization"
        slug={company.slug}
        verified={company.verified}
        verifiedLabel={copy.verified}
      />
      <Headline text={company.headline} />
      <CardOpeningStatus hours={company.openingHours} />

      {capabilities.length > 0 ? (
        <ul
          aria-label={copy.equipment}
          className="mt-3.5 flex list-none flex-wrap gap-1.5 p-0"
        >
          {capabilities.map((capability) => {
            const Icon = CAPABILITY_ICONS[capability];
            return (
              <li
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold ${CAPABILITY_TONES[capability]}`}
                key={capability}
              >
                <Icon aria-hidden="true" size={13} strokeWidth={2} />
                {copy.capabilities[capability]}
              </li>
            );
          })}
        </ul>
      ) : null}

      {company.equipment.length > 0 ? (
        <p className="mt-3 line-clamp-2 text-[0.8rem] leading-5 text-[#567176]">
          <span className="font-semibold text-[#29464b]">
            {copy.equipment}:
          </span>{" "}
          {company.equipment.map(visibleName).join(" · ")}
        </p>
      ) : null}

      <ServiceAreas
        cities={company.serviceAreaCities}
        label={copy.serviceAreas}
      />
      <ServiceChips label={copy.services} services={company.services} />

      <CardFooter
        href={pathnames.company(company.slug)}
        label={copy.viewProfile}
      />
    </article>
  );
}
