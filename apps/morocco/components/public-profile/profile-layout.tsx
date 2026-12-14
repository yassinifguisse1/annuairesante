import {
  ArrowUpRight,
  Globe2,
  type LucideIcon,
  Mail,
  MessageCircle,
  MessageSquareText,
  Navigation,
  Phone,
} from "lucide-react";
import type { ReactNode } from "react";

import {
  formatPhoneNumber,
  PROFILE_FORM_ID,
  websiteLabel,
  whatsappHref,
} from "@/components/public-profile/profile-links";
import { profileSurfaceClassName } from "@/components/public-profile/profile-surface";
import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import type { PublicProfileImage } from "@/convex/listingMedia/validators";
import type { PublicProfessionalProfile } from "@/convex/publicDirectory/validators";
import { cn } from "@/lib/utils";

type Contact = PublicProfessionalProfile["contactMethods"][number];
type ContactType = Contact["type"];
type Location = PublicProfessionalProfile["locations"][number];

const buttonBaseClassName =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[0.86rem] font-bold no-underline transition-[background-color,box-shadow,scale] duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] motion-reduce:transition-none";

const BUTTON_VARIANTS = {
  primary:
    "bg-[#087f78] text-white shadow-[0_8px_20px_rgba(8,127,120,0.2)] hover:bg-[#09645f]",
  whatsapp:
    "bg-[#128c4a] text-white shadow-[0_8px_20px_rgba(18,140,74,0.22)] hover:bg-[#0e7a40]",
  secondary:
    "bg-white/85 text-[#142d32] shadow-[0_0_0_1px_rgba(20,45,50,0.12)] hover:bg-white hover:shadow-[0_0_0_1px_rgba(8,127,120,0.4)]",
} as const;

export { profileSurfaceClassName };

export function formatAddress(location: Location) {
  const cityLine = [location.postalCode, location.city.name]
    .filter((part): part is string => Boolean(part))
    .join(" ");
  return [
    location.addressLine1,
    location.addressLine2,
    location.neighborhood?.name,
    cityLine,
  ]
    .filter((part): part is string => Boolean(part))
    .join(", ");
}

export function directionsHref(location: Location) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatAddress(location))}`;
}

function externalProps(type: ContactType) {
  return type === "website" || type === "whatsapp"
    ? { rel: "noopener noreferrer", target: "_blank" }
    : {};
}

export function contactHref(contact: Pick<Contact, "type" | "value">) {
  if (contact.type === "phone") return `tel:${contact.value}`;
  if (contact.type === "whatsapp") return whatsappHref(contact.value);
  if (contact.type === "email") return `mailto:${contact.value}`;
  return contact.value;
}

export function contactDisplayValue(contact: Pick<Contact, "type" | "value">) {
  if (contact.type === "phone" || contact.type === "whatsapp") {
    return formatPhoneNumber(contact.value);
  }
  if (contact.type === "website") return websiteLabel(contact.value);
  return contact.value;
}

/** Primary first, then the rest, without repeating the same value. */
function contactsOfType(contacts: readonly Contact[], type: ContactType) {
  const seen = new Set<string>();
  return contacts
    .filter((contact) => contact.type === type)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
    .filter((contact) => {
      if (seen.has(contact.value)) return false;
      seen.add(contact.value);
      return true;
    });
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export type ProfileHeroMeta = { icon: LucideIcon; label: string; text: string };

// Faint "+" grid: a quiet healthcare cue that reads as texture, not decoration.
/**
 * Identity block modelled on a printed directory card: a large portrait (or
 * logo) beside the name, the practice in brand color, then the key facts as
 * a short icon list and the contact actions.
 */
export function ProfileHero({
  name,
  slug,
  shape,
  badge,
  kicker,
  subtitle,
  meta,
  actions,
  image,
}: {
  image: PublicProfileImage | null;
  name: string;
  slug: string;
  shape: "person" | "organization";
  /** Shown above the name, e.g. the verified badge. */
  badge: ReactNode;
  /** Profession or category line shown in brand color under the name. */
  kicker: string | null;
  subtitle: string | null;
  meta: readonly ProfileHeroMeta[];
  actions: ReactNode;
}) {
  const person = shape === "person";
  return (
    // Card radius 2rem = portrait radius 1.25rem + 0.75rem padding.
    <header
      className={profileSurfaceClassName(
        "mt-5 grid gap-x-8 gap-y-5 rounded-[2rem] p-3 min-[640px]:grid-cols-[auto_minmax(0,1fr)]",
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-[1.25rem] bg-[#f4f7f6]",
          person
            ? "aspect-[4/5] w-[7.5rem] min-[640px]:w-[12rem] min-[1024px]:w-[14.5rem]"
            : "aspect-square w-[7.5rem] min-[640px]:w-[11rem] min-[1024px]:w-[12.5rem]",
        )}
      >
        <ProviderMonogram
          image={image}
          preload
          name={name}
          seed={slug}
          shape={shape}
          size="fill"
        />
      </div>

      <div className="flex min-w-0 flex-col px-2 pb-3 min-[640px]:px-0 min-[640px]:py-4 min-[640px]:pe-5">
        {badge ? <div className="mb-3 flex">{badge}</div> : null}
        <h1 className="max-w-[24ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,3.2vw,2.6rem)] leading-[1.08] font-semibold tracking-[-0.04em] text-[#11201f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {name}
        </h1>
        {kicker ? (
          <p className="mt-2 text-[1.05rem] leading-6 font-semibold text-[#087f78] [text-wrap:pretty]">
            {kicker}
          </p>
        ) : null}
        {subtitle ? (
          <p className="mt-1.5 max-w-[60ch] text-[0.98rem] leading-6 text-[#3b5559] [text-wrap:pretty]">
            {subtitle}
          </p>
        ) : null}
        {meta.length > 0 ? (
          <dl className="m-0 mt-4 grid gap-2">
            {meta.map(({ icon: Icon, label, text }) => (
              <div className="flex min-w-0 items-start gap-2.5" key={label}>
                <Icon
                  aria-hidden="true"
                  className="mt-[0.2rem] shrink-0 text-[#5d7a7e]"
                  size={16}
                  strokeWidth={1.75}
                />
                <dt className="sr-only">{label}</dt>
                <dd className="m-0 min-w-0 text-[0.94rem] leading-6 text-[#29464b] [overflow-wrap:anywhere]">
                  {text}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="mt-6 grid gap-2.5 min-[520px]:flex min-[520px]:flex-wrap min-[640px]:mt-auto min-[640px]:pt-6 [&>a]:w-full min-[520px]:[&>a]:w-auto">
          {actions}
        </div>
      </div>
    </header>
  );
}

/**
 * The fastest ways to reach the listing: call and WhatsApp when published,
 * otherwise the request form takes the primary slot.
 */
export function ProfileActions({
  contacts,
  labels,
}: {
  contacts: readonly Contact[];
  labels: {
    sendRequest: string;
    call: string;
    whatsapp: string;
  };
}) {
  const phone = contactsOfType(contacts, "phone")[0];
  const whatsapp = contactsOfType(contacts, "whatsapp")[0];

  return (
    <>
      {phone ? (
        <a
          className={cn(buttonBaseClassName, BUTTON_VARIANTS.primary)}
          href={contactHref(phone)}
        >
          <Phone aria-hidden="true" size={16} strokeWidth={2} />
          {labels.call}
          <span className="font-semibold opacity-85" dir="ltr">
            {contactDisplayValue(phone)}
          </span>
        </a>
      ) : null}
      {whatsapp ? (
        <a
          className={cn(buttonBaseClassName, BUTTON_VARIANTS.whatsapp)}
          href={contactHref(whatsapp)}
          {...externalProps("whatsapp")}
        >
          <MessageCircle aria-hidden="true" size={16} strokeWidth={2} />
          {labels.whatsapp}
        </a>
      ) : null}
      <a
        className={cn(
          buttonBaseClassName,
          phone || whatsapp ? BUTTON_VARIANTS.secondary : BUTTON_VARIANTS.primary,
        )}
        href={`#${PROFILE_FORM_ID}`}
      >
        <MessageSquareText aria-hidden="true" size={17} strokeWidth={2} />
        {labels.sendRequest}
      </a>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Contact card                                                        */
/* ------------------------------------------------------------------ */

const CONTACT_ROWS: readonly { type: ContactType; icon: LucideIcon }[] = [
  { type: "phone", icon: Phone },
  { type: "whatsapp", icon: MessageCircle },
  { type: "email", icon: Mail },
  { type: "website", icon: Globe2 },
];

export type ProfileContactCardCopy = {
  title: string;
  description: string;
  /** Receives the comma-separated names of unpublished channels. */
  missing: (channels: string) => string;
  requestLabel: string;
  labels: Record<ContactType, string>;
  actions: Record<ContactType, string>;
};

/**
 * Dark "get in touch" card: every published channel is a tappable row, the
 * unpublished ones collapse into one quiet line, and the request form is the
 * fallback at the bottom.
 */
export function ProfileContactCard({
  id,
  contacts,
  copy,
}: {
  id: string;
  contacts: readonly Contact[];
  copy: ProfileContactCardCopy;
}) {
  const published = CONTACT_ROWS.flatMap((row) =>
    contactsOfType(contacts, row.type).map((contact) => ({ ...row, contact })),
  );
  const missing = CONTACT_ROWS.filter(
    ({ type }) => contactsOfType(contacts, type).length === 0,
  ).map(({ type }) => copy.labels[type]);

  return (
    // Card radius 1.75rem = row radius 1rem + 0.75rem gutter.
    <section
      aria-labelledby={id}
      className="relative isolate min-w-0 overflow-hidden rounded-[1.75rem] bg-[linear-gradient(160deg,#0c524d_0%,#083b38_100%)] p-3 text-white shadow-[0_24px_48px_-28px_rgba(8,59,56,0.7)]"
    >
      <div
        aria-hidden="true"
        className="absolute -end-16 -top-20 -z-10 size-56 rounded-full bg-[radial-gradient(circle,rgba(120,220,200,0.22),rgba(120,220,200,0)_70%)]"
      />
      <div className="px-3 pt-3 pb-4">
        <h2
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.3rem] font-semibold tracking-[-0.03em]"
          id={id}
        >
          {copy.title}
        </h2>
        <p className="mt-1.5 text-[0.9rem] leading-6 text-white/75 [text-wrap:pretty]">
          {copy.description}
        </p>
      </div>

      {published.length > 0 ? (
        <ul className="m-0 grid min-w-0 list-none gap-1.5 p-0">
          {published.map(({ type, icon: Icon, contact }) => (
            <li className="min-w-0" key={`${type}-${contact.value}`}>
              <a
                className="group/contact flex min-h-14 min-w-0 items-center gap-3 rounded-2xl bg-white/[0.07] p-2 pe-3 text-white no-underline transition-[background-color] duration-150 hover:bg-white/[0.13] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white/70"
                href={contactHref(contact)}
                {...externalProps(type)}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    type === "whatsapp"
                      ? "bg-[#25d366] text-[#083b38]"
                      : "bg-white/[0.12] text-[#9fe7d8]",
                  )}
                >
                  <Icon aria-hidden="true" size={18} strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-white/65">
                    {copy.labels[type]}
                  </span>
                  {/* One line: long emails are cut with an ellipsis and
                      the full value stays in the tooltip and the link. */}
                  <span
                    className="block truncate text-[0.95rem] font-semibold rtl:text-end"
                    dir="ltr"
                    title={contactDisplayValue(contact)}
                  >
                    {contactDisplayValue(contact)}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#09645f] transition-[scale] duration-150 group-active/contact:scale-[0.96]">
                  {copy.actions[type]}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {missing.length > 0 ? (
        <p className="mx-3 mt-3 text-xs leading-5 text-white/55">
          {copy.missing(missing.join(", "))}
        </p>
      ) : null}

      <a
        className={cn(
          buttonBaseClassName,
          "mt-4 w-full bg-white text-[#083b38] shadow-[0_8px_20px_rgba(0,0,0,0.18)] hover:bg-[#ecfaf6]",
        )}
        href={`#${PROFILE_FORM_ID}`}
      >
        <MessageSquareText aria-hidden="true" size={17} strokeWidth={2} />
        {copy.requestLabel}
      </a>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Practical information                                               */
/* ------------------------------------------------------------------ */

export type ProfileFact = {
  key: string;
  icon: LucideIcon;
  label: string;
  value: ReactNode | null;
  action?: ReactNode;
  /** Takes the full row, for long values such as an address. */
  wide?: boolean;
};

export type ProfileFactGroup = {
  key: string;
  title: string;
  /** Fact keys, in display order. Unknown keys are ignored. */
  facts: readonly string[];
};

/**
 * Practical facts split into small themed groups of tiles, so visitors scan
 * "where", "how" and "who checks this" instead of one long list.
 */
export function ProfileFacts({
  id,
  title,
  icon,
  facts,
  groups,
  notProvided,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  facts: readonly ProfileFact[];
  groups: readonly ProfileFactGroup[];
  notProvided: string;
}) {
  const byKey = new Map(facts.map((fact) => [fact.key, fact]));
  return (
    <ProfileSection icon={icon} id={id} title={title}>
      <div className="grid gap-7">
        {groups.map((group) => {
          const items = group.facts.flatMap((key) => {
            const fact = byKey.get(key);
            return fact ? [fact] : [];
          });
          if (items.length === 0) return null;
          const headingId = `${id}-${group.key}`;
          return (
            <section aria-labelledby={headingId} className="min-w-0" key={group.key}>
              <h3
                className="text-[0.8rem] font-semibold tracking-[0.04em] text-[#567176] uppercase"
                id={headingId}
              >
                {group.title}
              </h3>
              <dl className="m-0 mt-3 grid gap-2.5 min-[640px]:grid-cols-2">
                {items.map((fact) => (
                  <ProfileFactTile fact={fact} key={fact.key} notProvided={notProvided} />
                ))}
              </dl>
            </section>
          );
        })}
      </div>
    </ProfileSection>
  );
}

function ProfileFactTile({
  fact: { icon: Icon, label, value, action, wide },
  notProvided,
}: {
  fact: ProfileFact;
  notProvided: string;
}) {
  const empty = value === null;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-2xl px-4 py-3.5",
        empty
          ? "shadow-[inset_0_0_0_1px_rgba(20,45,50,0.07)]"
          : "bg-[#f5f9f8] shadow-[inset_0_0_0_1px_rgba(20,45,50,0.04)]",
        wide && "min-[640px]:col-span-2",
      )}
    >
      <dt
        className={cn(
          "flex items-center gap-1.5 text-xs font-semibold",
          empty ? "text-[#7d9296]" : "text-[#0b6f69]",
        )}
      >
        <Icon aria-hidden="true" className="shrink-0" size={14} strokeWidth={2} />
        {label}
      </dt>
      <dd
        className={cn(
          "m-0 mt-1.5 text-[0.95rem] leading-6 [overflow-wrap:anywhere]",
          empty ? "text-[#8aa0a4]" : "font-semibold text-[#171d1f]",
        )}
      >
        {value ?? notProvided}
      </dd>
      {!empty && action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

/** Short values (areas, categories) shown as chips inside a fact tile. */
export function ProfileValueChips({ values }: { values: readonly string[] }) {
  return (
    <span className="mt-0.5 flex flex-wrap gap-1.5">
      {values.map((value) => (
        <span
          className="inline-flex min-h-7 items-center rounded-full bg-white px-2.5 text-[0.82rem] font-semibold text-[#1d3a3e] shadow-[0_0_0_1px_rgba(20,45,50,0.08)]"
          key={value}
        >
          {value}
        </span>
      ))}
    </span>
  );
}

export function DirectionsLink({
  location,
  label,
}: {
  location: Location;
  label: string;
}) {
  return (
    <a
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[0.8rem] font-bold text-[#09645f] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.12)] transition-[box-shadow,scale] duration-150 hover:shadow-[0_0_0_1px_rgba(8,127,120,0.45)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] motion-reduce:transition-none"
      href={directionsHref(location)}
      rel="noopener noreferrer"
      target="_blank"
    >
      <Navigation aria-hidden="true" size={14} strokeWidth={2} />
      {label}
      <ArrowUpRight
        aria-hidden="true"
        className="-ms-0.5 rtl:-scale-x-100"
        size={13}
        strokeWidth={2}
      />
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

export function ProfileSection({
  id,
  title,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={profileSurfaceClassName("px-5 py-6 min-[768px]:px-7")}
    >
      <h2
        className="flex items-center gap-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.25rem] font-semibold tracking-[-0.03em] text-[#171d1f]"
        id={id}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-[0.7rem] bg-[#eefaf7] text-[#087f78]">
          <Icon aria-hidden="true" size={18} strokeWidth={2} />
        </span>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProfileChipList({
  items,
}: {
  items: readonly { key: string; label: string }[];
}) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {items.map((item) => (
        <li
          className="rounded-full bg-[#eefaf7] px-3.5 py-1.5 text-sm font-semibold text-[#09645f]"
          key={item.key}
        >
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function ProfileAddressCard({
  location,
  eyebrow,
  title,
  directionsLabel,
  children,
}: {
  location: Location;
  eyebrow: string | null;
  title: string | null;
  directionsLabel: string;
  children?: ReactNode;
}) {
  return (
    <li className="rounded-[0.9rem] bg-[#f6f9f8] p-4 shadow-[inset_0_0_0_1px_rgba(20,45,50,0.05)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-xs font-bold tracking-[0.02em] text-[#087f78]">
              {eyebrow}
            </p>
          ) : null}
          {title ? (
            <p className="mt-0.5 font-semibold text-[#171d1f] [overflow-wrap:anywhere]">
              {title}
            </p>
          ) : null}
          <p className="mt-1 text-sm leading-6 text-[#29464b] [overflow-wrap:anywhere]">
            {formatAddress(location)}
          </p>
        </div>
        <DirectionsLink label={directionsLabel} location={location} />
      </div>
      {children}
    </li>
  );
}
