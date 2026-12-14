import { ArrowRight, MapPin, Truck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import {
  QuickFilterNav,
  type QuickFilterChip,
} from "@/components/public-directory/public-directory-filters";
import { getPublicProviderCardCopy } from "@/components/public-directory/public-directory-results";
import { PublicProfessionalCardView } from "@/components/public-directory/public-provider-cards";
import type {
  PublicDirectoryOption,
  PublicProfessionalCard,
} from "@/domain/public-directory";
import { getPathname, Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

/** City shortcuts on a specialty page; the full list lives in the filters. */
const MAX_CITY_LINKS = 8;
/** Related specialty links under the results. */
const MAX_RELATED_SPECIALTIES = 12;

function named(options: readonly PublicDirectoryOption[]) {
  return options.filter(
    (option): option is PublicDirectoryOption & { name: string } =>
      option.name !== null,
  );
}

/**
 * Switch city without leaving the specialty: "All of Morocco" plus the main
 * cities, each an indexable specialty-city page.
 */
export async function SpecialtyCityLinks({
  specialtySlug,
  ...props
}: {
  specialtySlug: string;
  cities: readonly PublicDirectoryOption[];
  currentCitySlug?: string | undefined;
}) {
  return (
    <LandingCityLinks
      {...props}
      cityHref={(citySlug) => pathnames.specialtyCity(specialtySlug, citySlug)}
      countryHref={pathnames.specialty(specialtySlug)}
    />
  );
}

/** City shortcuts of any landing that also exists per city. */
export async function LandingCityLinks({
  countryHref,
  cityHref,
  cities,
  currentCitySlug,
}: {
  countryHref: string;
  cityHref: (citySlug: string) => string;
  cities: readonly PublicDirectoryOption[];
  currentCitySlug?: string | undefined;
}) {
  const [t, locale] = await Promise.all([
    getTranslations("professionalDirectory"),
    getLocale(),
  ]);
  // The chip row uses plain links, so prefix the locale here.
  const localized = (href: string) => getPathname({ href, locale });
  const all = named(cities);
  const shown = all.slice(0, MAX_CITY_LINKS);
  const current = all.find((city) => city.slug === currentCitySlug);
  if (current && !shown.includes(current)) shown.push(current);
  const chips: QuickFilterChip[] = [
    {
      key: "all",
      label: t("search.allCities"),
      active: !currentCitySlug,
      href: localized(countryHref),
      icon: MapPin,
    },
    ...shown.map((city) => ({
      key: city.slug,
      label: city.name,
      active: city.slug === currentCitySlug,
      href: localized(cityHref(city.slug)),
      icon: null,
    })),
  ];
  return <QuickFilterNav chips={chips} label={t("related.cities")} />;
}

function SectionTitle({
  id,
  icon: Icon,
  title,
  description,
}: {
  id: string;
  icon: typeof Truck;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-4">
      <h2
        className="flex items-center gap-2.5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.2rem] leading-tight font-semibold tracking-[-0.03em] text-[#11201f]"
        id={id}
      >
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-lg bg-[#eef7f4] text-[#087f78]"
        >
          <Icon size={16} strokeWidth={2} />
        </span>
        {title}
      </h2>
      {description ? (
        <p className="mt-1.5 max-w-[60ch] text-[0.9rem] leading-6 text-[#567176] [text-wrap:pretty]">
          {description}
        </p>
      ) : null}
    </div>
  );
}

/** Specialists based elsewhere who list the city as a service area. */
export async function SpecialtyServingSection({
  cityName,
  professionals,
}: {
  cityName: string;
  professionals: readonly PublicProfessionalCard[];
}) {
  if (professionals.length === 0) return null;
  const [t, copy] = await Promise.all([
    getTranslations("professionalDirectory"),
    getPublicProviderCardCopy(),
  ]);
  return (
    <section aria-labelledby="specialty-serving" className="@container mt-4">
      <SectionTitle
        description={t("serving.description", { city: cityName })}
        icon={Truck}
        id="specialty-serving"
        title={t("serving.title", { city: cityName })}
      />
      <ul className="m-0 grid list-none gap-4 p-0 @[36rem]:grid-cols-2 @[62rem]:grid-cols-3">
        {professionals.map((professional) => (
          <li className="min-w-0" key={professional.slug}>
            <PublicProfessionalCardView
              copy={copy}
              headingLevel="h3"
              professional={professional}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Other specialties, kept in the same city when there is one. */
export async function RelatedSpecialties({
  specialties,
  currentSlug,
  citySlug,
}: {
  specialties: readonly PublicDirectoryOption[];
  currentSlug: string;
  citySlug?: string | undefined;
}) {
  const t = await getTranslations("professionalDirectory");
  const others = named(specialties)
    .filter((specialty) => specialty.slug !== currentSlug)
    .slice(0, MAX_RELATED_SPECIALTIES);
  return (
    <RelatedLandingLinks
      id="specialty-related"
      links={others.map((specialty) => ({
        key: specialty.key,
        name: specialty.name,
        href: citySlug
          ? pathnames.specialtyCity(specialty.slug, citySlug)
          : pathnames.specialty(specialty.slug),
      }))}
      title={t("related.specialties")}
    />
  );
}

/** Card of links to sibling landings, shown under the results. */
export function RelatedLandingLinks({
  id,
  title,
  links,
}: {
  id: string;
  title: string;
  links: readonly { key: string; name: string; href: string }[];
}) {
  if (links.length === 0) return null;
  return (
    <section
      aria-labelledby={id}
      className="mt-6 rounded-[1.5rem] bg-white p-5 shadow-[0_0_0_1px_rgba(20,45,50,0.07)]"
    >
      <h2
        className="text-[1rem] font-bold text-[#11201f]"
        id={id}
      >
        {title}
      </h2>
      <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
        {links.map((link) => (
          <li key={link.key}>
            <Link
              className="group/link inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#f3f8f7] px-3.5 text-[0.85rem] font-semibold text-[#29464b] no-underline transition-[background-color,color,scale] duration-150 hover:bg-[#e2f2ee] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
              href={link.href}
            >
              {link.name}
              <ArrowRight
                aria-hidden="true"
                className="text-[#9fb2b1] transition-colors duration-150 group-hover/link:text-[#087f78] rtl:rotate-180"
                size={14}
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
