import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  HeartPulse,
  House,
  MapPin,
  Package,
  Stethoscope,
  Truck,
} from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { CitiesGrid } from "@/components/cities/cities-grid";
import { HeroSearch } from "@/components/home/hero-search";
import { getPublicProviderCardCopy } from "@/components/public-directory/public-directory-results";
import {
  PublicCompanyCardView,
  PublicProfessionalCardView,
} from "@/components/public-directory/public-provider-cards";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { PopularCity } from "@/config/home-cities";
import type {
  PublicCompanyCard,
  PublicCompanyDirectoryPage,
  PublicDirectoryCatalogs,
  PublicDirectoryOption,
  PublicProfessionalCard,
  PublicProfessionalDirectoryPage,
} from "@/domain/public-directory";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

/** Links per "find care" card; the directory holds the rest. */
const MAX_BROWSE_LINKS = 6;

export type CityIdentity = {
  slug: string;
  name: string;
  /** Curated copy and photo, when the city has an editorial entry. */
  editorial: {
    eyebrow: string;
    h1: string;
    intro: string;
    region: string;
    image: { src: string; alt: string };
  } | null;
};

function named(options: readonly PublicDirectoryOption[]) {
  return options.filter(
    (option): option is PublicDirectoryOption & { name: string } =>
      option.name !== null,
  );
}

function SectionHeader({
  id,
  title,
  description,
  action,
}: {
  id: string;
  title: string;
  description?: string | undefined;
  action?: { href: string; label: string } | undefined;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.35rem,2.2vw,1.75rem)] leading-tight font-semibold tracking-[-0.035em] text-[#11201f] [text-wrap:balance]"
          id={id}
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-1.5 max-w-[56ch] text-[0.92rem] leading-6 text-[#567176] [text-wrap:pretty]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? (
        <Link
          className="inline-flex min-h-10 shrink-0 items-center gap-1 text-[0.88rem] font-semibold text-[#087f78] underline-offset-4 hover:text-[#09645f] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={action.href}
        >
          {action.label}
          <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={15} />
        </Link>
      ) : null}
    </div>
  );
}

function EmptyCard({
  icon: Icon,
  text,
  href,
  label,
}: {
  icon: typeof Stethoscope;
  text: string;
  href: string;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] bg-white p-5 shadow-[0_0_0_1px_rgba(20,45,50,0.07)]">
      <p className="flex min-w-0 items-center gap-3 text-[0.92rem] text-[#3b5a5f]">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef7f4] text-[#087f78]"
        >
          <Icon size={19} strokeWidth={2} />
        </span>
        {text}
      </p>
      <Link
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#11201f] px-4 text-[0.85rem] font-bold text-white no-underline transition-[background-color,scale] duration-150 hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
        href={href}
      >
        {label}
        <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={15} />
      </Link>
    </div>
  );
}

function NextPage({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-5 flex justify-center">
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#11201f] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.1)] transition-[background-color,scale] duration-150 hover:bg-[#f3f8f7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
        href={href}
      >
        {label}
        <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
      </Link>
    </div>
  );
}

function BrowseCard({
  icon: Icon,
  title,
  links,
  hubHref,
  hubLabel,
}: {
  icon: typeof Stethoscope;
  title: string;
  links: readonly { key: string; name: string; href: string }[];
  hubHref: string;
  hubLabel: string;
}) {
  if (links.length === 0) return null;
  return (
    <section className="flex flex-col rounded-[1.5rem] bg-white p-2 shadow-[0_0_0_1px_rgba(20,45,50,0.07)]">
      <h3 className="flex items-center gap-2.5 px-3 pt-3 pb-2 text-[0.98rem] font-bold text-[#11201f]">
        <span
          aria-hidden="true"
          className="grid size-9 place-items-center rounded-xl bg-[#eef7f4] text-[#087f78]"
        >
          <Icon size={18} strokeWidth={2} />
        </span>
        {title}
      </h3>
      <ul className="m-0 grid list-none p-0">
        {links.map((link) => (
          <li key={link.key}>
            <Link
              className="group/row flex min-h-11 items-center justify-between gap-3 rounded-[1rem] px-3 text-[0.9rem] font-semibold text-[#29464b] no-underline transition-colors duration-150 hover:bg-[#f3f8f7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-[#087f7875]"
              href={link.href}
            >
              <span className="min-w-0 truncate">{link.name}</span>
              <ArrowRight
                aria-hidden="true"
                className="shrink-0 text-[#9fb2b1] transition-colors duration-150 group-hover/row:text-[#087f78] rtl:rotate-180"
                size={15}
              />
            </Link>
          </li>
        ))}
      </ul>
      <Link
        className="mt-auto inline-flex min-h-11 items-center gap-1 px-3 pt-1 text-[0.82rem] font-semibold text-[#087f78] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
        href={hubHref}
      >
        {hubLabel}
        <ArrowUpRight
          aria-hidden="true"
          className="rtl:-scale-x-100"
          size={14}
        />
      </Link>
    </section>
  );
}

export async function CityDiscoveryPage({
  city,
  breadcrumbs,
  catalogs,
  professionals,
  companies,
  servingProfessionals,
  servingCompanies,
  professionalsNextHref,
  companiesNextHref,
  relatedCities,
  cityContext,
}: {
  city: CityIdentity;
  breadcrumbs: readonly BreadcrumbItem[];
  catalogs: PublicDirectoryCatalogs;
  professionals: PublicProfessionalDirectoryPage;
  companies: PublicCompanyDirectoryPage;
  /** Providers based elsewhere that list this city as a service area. */
  servingProfessionals: readonly PublicProfessionalCard[];
  servingCompanies: readonly PublicCompanyCard[];
  professionalsNextHref?: string | undefined;
  companiesNextHref?: string | undefined;
  relatedCities: readonly PopularCity[];
  cityContext: Record<PopularCity["contextKey"], string>;
}) {
  const [t, common, copy] = await Promise.all([
    getTranslations("citiesDirectory"),
    getTranslations("publicDirectory"),
    getPublicProviderCardCopy(),
  ]);
  const name = city.name;
  const professionalsHref = `${pathnames.professionalsHub}?city=${city.slug}`;
  const companiesHref = `${pathnames.companiesHub}?city=${city.slug}`;

  const specialtyLinks = named(catalogs.specialties)
    .slice(0, MAX_BROWSE_LINKS)
    .map((item) => ({
      key: item.key,
      name: item.name,
      href: pathnames.specialtyCity(item.slug, city.slug),
    }));
  const homeCareLinks = named(catalogs.services)
    .slice(0, MAX_BROWSE_LINKS)
    .map((item) => ({
      key: item.key,
      name: item.name,
      href: pathnames.homeCareServiceCity(item.slug, city.slug),
    }));
  const equipmentLinks = named(catalogs.equipmentTypes)
    .slice(0, MAX_BROWSE_LINKS)
    .map((item) => ({
      key: item.key,
      name: item.name,
      href: pathnames.equipmentCity(item.slug, city.slug),
    }));

  const companyCategoryLinks = named(catalogs.companyCategories)
    .slice(0, MAX_BROWSE_LINKS)
    .map((item) => ({
      key: item.key,
      name: item.name,
      href: pathnames.companyCategoryCity(item.slug, city.slug),
    }));

  const statCount = (count: number, more: boolean) =>
    more ? `${count}+` : String(count);
  const servingCount = servingProfessionals.length + servingCompanies.length;
  // With nobody based in the city, providers who travel there lead the page.
  const servingFirst =
    professionals.items.length === 0 && companies.items.length === 0;

  const servingSection =
    servingCount > 0 ? (
      <section aria-labelledby="city-serving">
        <SectionHeader
          description={t("page.servingIntro", { city: name })}
          id="city-serving"
          title={t("page.servingTitle", { city: name })}
        />
        <ul className="m-0 grid list-none gap-4 p-0 min-[720px]:grid-cols-2 min-[1180px]:grid-cols-3">
          {servingProfessionals.map((professional) => (
            <li className="min-w-0" key={`p-${professional.slug}`}>
              <PublicProfessionalCardView
                copy={copy}
                headingLevel="h3"
                professional={professional}
              />
            </li>
          ))}
          {servingCompanies.map((company) => (
            <li className="min-w-0" key={`c-${company.slug}`}>
              <PublicCompanyCardView
                company={company}
                copy={copy}
                headingLevel="h3"
              />
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <main id="contenu-principal">
      {/* Hero */}
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1rem,2.5vw,2rem)]">
        <div className="mx-auto grid max-w-[1500px] gap-6 overflow-hidden rounded-[2rem] bg-[linear-gradient(150deg,#eef7f4_0%,#f6faf8_50%,#fdf6ee_100%)] p-[clamp(1.1rem,3.5vw,2.75rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.06)] min-[1024px]:grid-cols-[minmax(0,1.2fr)_minmax(20rem,0.8fr)] min-[1024px]:items-center min-[1024px]:gap-10">
          <div className="min-w-0">
            <Breadcrumbs items={breadcrumbs} />
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.75rem] font-bold text-[#09645f] shadow-[0_0_0_1px_rgba(8,127,120,0.12)]">
              <MapPin aria-hidden="true" size={14} strokeWidth={2} />
              {city.editorial?.eyebrow ?? t("page.eyebrow", { city: name })}
            </p>
            <h1 className="mt-3 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.06] font-semibold tracking-[-0.045em] text-[#11201f] [text-wrap:balance]">
              {city.editorial?.h1 ?? t("page.title", { city: name })}
            </h1>
            <p className="mt-3 max-w-[50ch] text-[0.98rem] leading-7 text-[#3b5a5f] [text-wrap:pretty]">
              {t("page.intro", { city: name })}
            </p>

            <dl className="mt-5 flex flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[0.82rem] shadow-[0_0_0_1px_rgba(20,45,50,0.07)]">
                <Stethoscope
                  aria-hidden="true"
                  className="text-[#087f78]"
                  size={15}
                  strokeWidth={2}
                />
                <dt className="order-1 text-[#567176]">
                  {common("professionals")}
                </dt>
                <dd className="m-0 font-bold text-[#11201f] tabular-nums">
                  {statCount(professionals.items.length, !professionals.isDone)}
                </dd>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[0.82rem] shadow-[0_0_0_1px_rgba(20,45,50,0.07)]">
                <Building2
                  aria-hidden="true"
                  className="text-[#087f78]"
                  size={15}
                  strokeWidth={2}
                />
                <dt className="order-1 text-[#567176]">
                  {common("companies")}
                </dt>
                <dd className="m-0 font-bold text-[#11201f] tabular-nums">
                  {statCount(companies.items.length, !companies.isDone)}
                </dd>
              </div>
              {servingCount > 0 ? (
                <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[0.82rem] shadow-[0_0_0_1px_rgba(20,45,50,0.07)]">
                  <Truck
                    aria-hidden="true"
                    className="text-[#087f78]"
                    size={15}
                    strokeWidth={2}
                  />
                  <dt className="order-1 text-[#567176]">
                    {t("page.servingStat")}
                  </dt>
                  <dd className="m-0 font-bold text-[#11201f] tabular-nums">
                    {servingCount}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="max-w-[46rem]">
              <HeroSearch
                defaults={{ q: "", where: name, type: "tous" }}
                showPopular={false}
              />
            </div>
          </div>

          <div className="relative hidden aspect-[4/3] overflow-hidden rounded-[1.5rem] bg-[linear-gradient(160deg,#cfe7e2_0%,#a9d3cb_100%)] min-[1024px]:block">
            {city.editorial ? (
              <Image
                alt={city.editorial.image.alt}
                className="object-cover"
                fill
                priority
                sizes="(max-width: 1023px) 0px, 36vw"
                src={city.editorial.image.src}
              />
            ) : (
              <MapPin
                aria-hidden="true"
                className="absolute inset-0 m-auto text-white/70"
                size={72}
                strokeWidth={1.5}
              />
            )}
            {city.editorial ? (
              <span className="absolute start-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1.5 text-[0.8rem] font-semibold text-[#11201f] shadow-[0_6px_18px_rgba(17,32,31,0.18)] backdrop-blur">
                <MapPin
                  aria-hidden="true"
                  className="text-[#087f78]"
                  size={14}
                  strokeWidth={2}
                />
                {name} · {city.editorial.region}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1500px] gap-[clamp(2.5rem,5vw,3.75rem)] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,3.75rem)]">
        {/* Find care */}
        <section aria-labelledby="city-browse">
          <SectionHeader
            description={t("page.browseIntro", { city: name })}
            id="city-browse"
            title={t("page.browseTitle", { city: name })}
          />
          <div className="grid gap-4 min-[720px]:grid-cols-2 min-[1280px]:grid-cols-4">
            <BrowseCard
              hubHref={pathnames.professionalsHub}
              hubLabel={t("page.allSpecialties")}
              icon={HeartPulse}
              links={specialtyLinks}
              title={t("specialties.title", { city: name })}
            />
            <BrowseCard
              hubHref={pathnames.homeCareHub}
              hubLabel={t("page.allHomeCare")}
              icon={House}
              links={homeCareLinks}
              title={t("homeCare.title", { city: name })}
            />
            <BrowseCard
              hubHref={pathnames.equipmentHub}
              hubLabel={t("page.allEquipment")}
              icon={Package}
              links={equipmentLinks}
              title={t("equipment.title", { city: name })}
            />
            <BrowseCard
              hubHref={pathnames.companiesHub}
              hubLabel={t("page.allCompanies")}
              icon={Building2}
              links={companyCategoryLinks}
              title={t("page.companyCategoriesTitle", { city: name })}
            />
          </div>
        </section>

        {servingFirst ? servingSection : null}

        {/* Based in the city */}
        <section aria-labelledby="city-professionals">
          <SectionHeader
            action={
              professionals.items.length > 0
                ? { href: professionalsHref, label: t("page.seeAll") }
                : undefined
            }
            id="city-professionals"
            title={t("professionals.title", { city: name })}
          />
          {professionals.items.length > 0 ? (
            <ul className="m-0 grid list-none gap-4 p-0 min-[720px]:grid-cols-2 min-[1180px]:grid-cols-3">
              {professionals.items.map((professional) => (
                <li className="min-w-0" key={professional.slug}>
                  <PublicProfessionalCardView
                    copy={copy}
                    headingLevel="h3"
                    professional={professional}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyCard
              href={pathnames.professionalsHub}
              icon={Stethoscope}
              label={t("page.browseDirectory")}
              text={t("page.noProfessionals", { city: name })}
            />
          )}
          {professionalsNextHref ? (
            <NextPage href={professionalsNextHref} label={common("nextPage")} />
          ) : null}
        </section>

        <section aria-labelledby="city-companies">
          <SectionHeader
            action={
              companies.items.length > 0
                ? { href: companiesHref, label: t("page.seeAll") }
                : undefined
            }
            id="city-companies"
            title={t("companies.title", { city: name })}
          />
          {companies.items.length > 0 ? (
            <ul className="m-0 grid list-none gap-4 p-0 min-[720px]:grid-cols-2 min-[1180px]:grid-cols-3">
              {companies.items.map((company) => (
                <li className="min-w-0" key={company.slug}>
                  <PublicCompanyCardView
                    company={company}
                    copy={copy}
                    headingLevel="h3"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyCard
              href={pathnames.companiesHub}
              icon={Building2}
              label={t("page.browseDirectory")}
              text={t("page.noCompanies", { city: name })}
            />
          )}
          {companiesNextHref ? (
            <NextPage href={companiesNextHref} label={common("nextPage")} />
          ) : null}
        </section>

        {servingFirst ? null : servingSection}
        {relatedCities.length > 0 ? (
          <section aria-labelledby="city-related">
            <SectionHeader
              action={{ href: pathnames.citiesHub, label: t("page.allCities") }}
              id="city-related"
              title={t("related.title")}
            />
            <CitiesGrid
              cities={relatedCities}
              contextByKey={cityContext}
              label={t("related.title")}
            />
          </section>
        ) : null}
      </div>
    </main>
  );
}

/** The /villes hub: photo tiles for curated cities, then every active city. */
export async function CitiesHubPage({
  breadcrumbs,
  featured,
  cityContext,
  cities,
}: {
  breadcrumbs: readonly BreadcrumbItem[];
  featured: readonly PopularCity[];
  cityContext: Record<PopularCity["contextKey"], string>;
  cities: readonly PublicDirectoryOption[];
}) {
  const [t, popular] = await Promise.all([
    getTranslations("citiesDirectory"),
    getTranslations("cities"),
  ]);
  const all = named(cities);
  return (
    <main id="contenu-principal">
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1rem,2.5vw,2rem)]">
        <div className="mx-auto max-w-[1500px] rounded-[2rem] bg-[linear-gradient(150deg,#eef7f4_0%,#f6faf8_50%,#fdf6ee_100%)] px-[clamp(1.1rem,4vw,3rem)] py-[clamp(1.4rem,3.5vw,2.5rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.06)]">
          <Breadcrumbs items={breadcrumbs} />
          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.75rem] font-bold text-[#09645f] shadow-[0_0_0_1px_rgba(8,127,120,0.12)]">
            <MapPin aria-hidden="true" size={14} strokeWidth={2} />
            {t("hub.eyebrow")}
          </p>
          <h1 className="mt-3 max-w-[24ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,3.4vw,2.85rem)] leading-[1.06] font-semibold tracking-[-0.045em] text-[#11201f] [text-wrap:balance]">
            {t("hub.title")}
          </h1>
          <p className="mt-3 max-w-[52ch] text-[0.98rem] leading-7 text-[#3b5a5f] [text-wrap:pretty]">
            {t("page.hubIntro")}
          </p>
          <div className="max-w-[46rem]">
            <HeroSearch showPopular={false} />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1500px] gap-[clamp(2.5rem,5vw,3.75rem)] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,5vw,3.75rem)]">
        {featured.length > 0 ? (
          <section aria-labelledby="cities-featured">
            <SectionHeader id="cities-featured" title={popular("title")} />
            <CitiesGrid
              cities={featured}
              contextByKey={cityContext}
              label={popular("title")}
            />
          </section>
        ) : null}

        <section aria-labelledby="cities-all">
          <SectionHeader id="cities-all" title={t("hub.gridLabel")} />
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {all.map((city) => (
              <li key={city.key}>
                <Link
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[0.9rem] font-semibold text-[#29464b] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,color,scale] duration-150 hover:bg-[#eef7f4] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]"
                  href={pathnames.city(city.slug)}
                >
                  <MapPin
                    aria-hidden="true"
                    className="text-[#087f78]"
                    size={14}
                    strokeWidth={2}
                  />
                  {city.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
