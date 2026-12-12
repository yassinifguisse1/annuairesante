import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import {
  Accessibility,
  Activity,
  Ambulance,
  Armchair,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BedDouble,
  Check,
  ChevronDown,
  HandHeart,
  HeartHandshake,
  HeartPulse,
  Info,
  LayoutGrid,
  type LucideIcon,
  MapPin,
  Microscope,
  PhoneCall,
  Search,
  Stethoscope,
  Syringe,
  Wind,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import { Link } from "@/i18n/navigation";
import type { PublicGroupedCatalog } from "@/lib/public-directory";
import { pathnames } from "@/routing/pathnames";

export type CatalogLandingVariant = "homeCare" | "equipment";

/** Static FAQ entry keys rendered on the page and mirrored in FAQPage JSON-LD. */
export const CATALOG_LANDING_FAQ_KEYS = ["q1", "q2", "q3", "q4", "q5"] as const;
const STEP_KEYS = ["s1", "s2", "s3"] as const;
const CHECKLIST_KEYS = ["i1", "i2", "i3", "i4"] as const;
const TRUST_KEYS = ["free", "direct", "moderated"] as const;
const MAX_CITY_LINKS = 10;

/**
 * Presentation-only icon map keyed by the stable taxonomy category key. Unknown
 * keys (new categories added by operators) fall back to a neutral grid icon.
 */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  care: HeartPulse,
  rehabilitation: Activity,
  assistance: HandHeart,
  accompaniment: HeartHandshake,
  transport: Ambulance,
  consultations: Stethoscope,
  "diagnostics-exams": Microscope,
  "clinical-procedures": Syringe,
  mobility: Accessibility,
  "bed-rest-comfort": BedDouble,
  respiratory: Wind,
  "clinic-rehabilitation": Armchair,
};

const STEP_ICONS = [Search, BadgeCheck, PhoneCall] as const;

const VARIANT_THEME = {
  homeCare: {
    heroGlow:
      "bg-[radial-gradient(60rem_30rem_at_100%_0%,rgba(244,180,140,0.28),transparent_60%),radial-gradient(40rem_28rem_at_0%_100%,rgba(8,127,120,0.12),transparent_65%)]",
    iconTile: "bg-[#fdf0e7] text-[#b4532a]",
  },
  equipment: {
    heroGlow:
      "bg-[radial-gradient(60rem_30rem_at_100%_0%,rgba(110,190,220,0.26),transparent_60%),radial-gradient(40rem_28rem_at_0%_100%,rgba(8,127,120,0.14),transparent_65%)]",
    iconTile: "bg-[#e7f3f7] text-[#1f6a85]",
  },
} as const;

export type CatalogLandingPageProps = {
  variant: CatalogLandingVariant;
  breadcrumbs: readonly BreadcrumbItem[];
  catalog: PublicGroupedCatalog;
  hrefFor: (slug: string) => string;
};

export async function CatalogLandingPage({
  variant,
  breadcrumbs,
  catalog,
  hrefFor,
}: CatalogLandingPageProps) {
  const [t, common] = await Promise.all([
    getTranslations(`catalogLanding.${variant}`),
    getTranslations("catalogLanding.common"),
  ]);
  // Category keys come from the Convex taxonomy, so descriptions are looked up
  // dynamically; categories without copy simply render without a description.
  const groupDescriptions = (t.raw as (key: string) => unknown)(
    "groups",
  ) as Partial<Record<string, string>>;
  const theme = VARIANT_THEME[variant];
  const itemCount = catalog.groups.reduce(
    (total, group) => total + group.items.length,
    0,
  );
  const cities = catalog.cities.slice(0, MAX_CITY_LINKS);

  return (
    <main id="contenu-principal" className="pb-[clamp(3rem,6vw,5rem)]">
      {/* Hero */}
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1rem,2.5vw,2rem)]">
        <div className="relative mx-auto max-w-[1500px] overflow-hidden rounded-[clamp(1.5rem,3vw,2.25rem)] bg-[#f7faf8] shadow-[0_0_0_1px_rgba(20,45,50,0.06),0_30px_60px_-40px_rgba(13,63,60,0.35)]">
          <div aria-hidden="true" className={`absolute inset-0 ${theme.heroGlow}`} />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(rgba(20,45,50,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(20,45,50,0.035)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)] bg-[size:44px_44px]"
          />
          <div className="relative grid gap-[clamp(1.75rem,4vw,3.5rem)] px-[clamp(1.1rem,4.5vw,4rem)] py-[clamp(1.5rem,4.5vw,4rem)] min-[1080px]:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] min-[1080px]:items-center">
            <div className="min-w-0">
              <Breadcrumbs items={breadcrumbs} />
              <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-[0.75rem] font-bold tracking-[0.02em] text-[#09645f] shadow-[0_0_0_1px_rgba(8,127,120,0.14)] backdrop-blur">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#087f78]" />
                {t("eyebrow")}
              </p>
              <h1 className="mt-4 max-w-[18ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.2rem,4.8vw,3.9rem)] leading-[1.02] font-semibold tracking-[-0.05em] text-[#11201f] [text-wrap:balance]">
                {t("title")}
              </h1>
              <p className="mt-5 max-w-[40rem] text-[clamp(1rem,1.25vw,1.12rem)] leading-[1.7] text-[#35545a] [text-wrap:pretty]">
                {t("intro")}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0d3f3c] px-6 text-[0.92rem] font-bold text-white no-underline shadow-[0_12px_26px_-12px_rgba(13,63,60,0.7)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transform-none"
                  href="#categories"
                >
                  {common("browseCta")}
                  <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />
                </a>
                <a
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[0.92rem] font-bold text-[#142d32] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.12)] transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href="#comment-ca-marche"
                >
                  {common("howItWorksCta")}
                </a>
              </div>
              <ul className="mt-7 grid list-none gap-2.5 p-0 text-[0.88rem] font-semibold text-[#29464b] min-[560px]:grid-cols-3 min-[560px]:gap-4">
                {TRUST_KEYS.map((key) => (
                  <li className="flex items-center gap-2" key={key}>
                    <span
                      aria-hidden="true"
                      className="grid size-5 shrink-0 place-items-center rounded-full bg-[#087f78] text-white"
                    >
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {common(`trust.${key}`)}
                  </li>
                ))}
              </ul>
            </div>

            {catalog.groups.length > 0 ? (
              <nav
                aria-label={common("indexTitle")}
                className="min-w-0 rounded-[1.6rem] bg-white/90 p-[clamp(1rem,2vw,1.5rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_24px_50px_-30px_rgba(13,63,60,0.4)] backdrop-blur"
              >
                <div className="flex items-baseline justify-between gap-3 px-2">
                  <p className="text-[0.78rem] font-bold tracking-[0.06em] text-[#567176] uppercase">
                    {common("indexTitle")}
                  </p>
                  <p className="text-[0.78rem] font-semibold text-[#7a9296]">
                    {t("indexSummary", {
                      items: itemCount,
                      groups: catalog.groups.length,
                    })}
                  </p>
                </div>
                <ul className="mt-3 grid list-none gap-1 p-0">
                  {catalog.groups.map((group) => {
                    const Icon = CATEGORY_ICONS[group.key] ?? LayoutGrid;
                    return (
                      <li key={group.key}>
                        <a
                          className="group/index flex min-h-14 items-center gap-3 rounded-2xl px-2 py-2 no-underline transition-colors hover:bg-[#f2f7f5] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                          href={`#${groupAnchor(group.slug)}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`grid size-10 shrink-0 place-items-center rounded-xl ${theme.iconTile}`}
                          >
                            <Icon size={19} strokeWidth={1.9} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.95rem] font-bold text-[#142d32]">
                              {group.name ?? group.slug}
                            </span>
                            <span className="block text-[0.78rem] text-[#6b8589]">
                              {t("groupCount", { count: group.items.length })}
                            </span>
                          </span>
                          <ArrowRight
                            aria-hidden="true"
                            className="shrink-0 text-[#9bb0b3] transition-transform group-hover/index:translate-x-0.5 group-hover/index:text-[#087f78] rtl:rotate-180 rtl:group-hover/index:-translate-x-0.5"
                            size={16}
                          />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            ) : null}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section
        aria-labelledby="categories-heading"
        className="scroll-mt-24 px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,6vw,5rem)]"
        id="categories"
      >
        <div className="mx-auto max-w-[1280px]">
          <SectionHeader
            description={t("categoriesDescription")}
            eyebrow={common("categoriesEyebrow")}
            id="categories-heading"
            title={t("categoriesTitle")}
          />
          {catalog.groups.length > 0 ? (
            <div className="mt-8 grid gap-4">
              {catalog.groups.map((group) => {
                const Icon = CATEGORY_ICONS[group.key] ?? LayoutGrid;
                const headingId = `${groupAnchor(group.slug)}-heading`;
                return (
                  <section
                    aria-labelledby={headingId}
                    className="scroll-mt-24 rounded-[1.75rem] bg-white p-[clamp(1.1rem,2.6vw,2rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.07)] min-[900px]:grid min-[900px]:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] min-[900px]:gap-8"
                    id={groupAnchor(group.slug)}
                    key={group.key}
                  >
                    <div className="min-w-0">
                      <span
                        aria-hidden="true"
                        className={`grid size-12 place-items-center rounded-2xl ${theme.iconTile}`}
                      >
                        <Icon size={22} strokeWidth={1.8} />
                      </span>
                      <h3
                        className="mt-4 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-tight font-semibold tracking-[-0.03em] text-[#11201f]"
                        id={headingId}
                      >
                        {group.name ?? group.slug}
                      </h3>
                      {groupDescriptions[group.key] ? (
                        <p className="mt-2 text-[0.92rem] leading-6 text-[#4a666b] [text-wrap:pretty]">
                          {groupDescriptions[group.key]}
                        </p>
                      ) : null}
                      <p className="mt-3 text-[0.78rem] font-bold tracking-[0.04em] text-[#7a9296] uppercase">
                        {t("groupCount", { count: group.items.length })}
                      </p>
                    </div>
                    <ul className="mt-5 grid list-none content-start gap-2 p-0 min-[560px]:grid-cols-2 min-[900px]:mt-0 min-[1180px]:grid-cols-3">
                      {group.items.map((item) => (
                        <li key={item.key}>
                          <Link
                            className="group/item flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-[#f6f9f8] px-4 py-3 text-[0.94rem] font-semibold text-[#1f3a3f] no-underline shadow-[inset_0_0_0_1px_rgba(20,45,50,0.05)] transition-[background-color,box-shadow,color] duration-200 hover:bg-white hover:text-[#09645f] hover:shadow-[inset_0_0_0_1px_rgba(8,127,120,0.35),0_10px_24px_-16px_rgba(13,63,60,0.45)] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                            href={hrefFor(item.slug)}
                          >
                            <span className="min-w-0">{item.name}</span>
                            <span
                              aria-hidden="true"
                              className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[#7a9296] shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-colors group-hover/item:bg-[#087f78] group-hover/item:text-white"
                            >
                              <ArrowRight className="rtl:rotate-180" size={14} />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : (
            <p className="mt-8 rounded-2xl border border-dashed border-[#142d3230] bg-white p-6 text-sm text-[#567176]">
              {common("emptyCatalog")}
            </p>
          )}
        </div>
      </section>

      {/* How it works */}
      <section
        aria-labelledby="comment-ca-marche-heading"
        className="scroll-mt-24 px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,6vw,5rem)]"
        id="comment-ca-marche"
      >
        <div className="mx-auto max-w-[1280px] rounded-[2rem] bg-[#0d3f3c] px-[clamp(1.1rem,4vw,3.5rem)] py-[clamp(2rem,5vw,3.75rem)] text-[#d5e0e2]">
          <p className="text-[0.78rem] font-bold tracking-[0.08em] text-[#9ee0d8] uppercase">
            {common("stepsEyebrow")}
          </p>
          <h2
            className="mt-3 max-w-[24ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.8vw,2.4rem)] leading-[1.1] font-semibold tracking-[-0.04em] text-white [text-wrap:balance]"
            id="comment-ca-marche-heading"
          >
            {t("steps.title")}
          </h2>
          <ol className="mt-8 grid list-none gap-4 p-0 min-[860px]:grid-cols-3">
            {STEP_KEYS.map((key, index) => {
              const Icon = STEP_ICONS[index] ?? Search;
              return (
                <li
                  className="relative rounded-[1.4rem] bg-white/[0.06] p-6 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                  key={key}
                >
                  <div className="flex items-center justify-between">
                    <span
                      aria-hidden="true"
                      className="grid size-11 place-items-center rounded-xl bg-[#9ee0d8] text-[#0d3f3c]"
                    >
                      <Icon size={20} strokeWidth={2} />
                    </span>
                    <span
                      aria-hidden="true"
                      className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[2.4rem] leading-none font-semibold tracking-[-0.05em] text-white/15"
                    >
                      {`0${index + 1}`}
                    </span>
                  </div>
                  <h3 className="mt-5 text-[1.08rem] font-bold text-white">
                    {t(`steps.${key}.title`)}
                  </h3>
                  <p className="mt-2 text-[0.92rem] leading-6 text-[#c3d3d5]">
                    {t(`steps.${key}.description`)}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Checklist + note */}
      <section
        aria-labelledby="checklist-heading"
        className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,6vw,5rem)]"
      >
        <div className="mx-auto grid max-w-[1280px] gap-4 min-[960px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="rounded-[1.75rem] bg-white p-[clamp(1.25rem,3vw,2.25rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.07)]">
            <p className="text-[0.78rem] font-bold tracking-[0.08em] text-[#087f78] uppercase">
              {common("checklistEyebrow")}
            </p>
            <h2
              className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.5rem,2.4vw,2rem)] leading-tight font-semibold tracking-[-0.04em] text-[#11201f]"
              id="checklist-heading"
            >
              {t("checklist.title")}
            </h2>
            <ul className="mt-6 grid list-none gap-3 p-0 min-[640px]:grid-cols-2">
              {CHECKLIST_KEYS.map((key) => (
                <li
                  className="flex gap-3 rounded-2xl bg-[#f6f9f8] p-4 text-[0.92rem] leading-6 text-[#29464b]"
                  key={key}
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#dff1ee] text-[#087f78]"
                  >
                    <Check size={14} strokeWidth={2.6} />
                  </span>
                  {t(`checklist.items.${key}`)}
                </li>
              ))}
            </ul>
          </div>
          <aside className="flex flex-col justify-between rounded-[1.75rem] bg-[linear-gradient(160deg,#fbf4ec,#f4f8f6)] p-[clamp(1.25rem,3vw,2.25rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.06)]">
            <div>
              <span
                aria-hidden="true"
                className="grid size-11 place-items-center rounded-xl bg-white text-[#087f78] shadow-[0_0_0_1px_rgba(20,45,50,0.08)]"
              >
                <Info size={20} />
              </span>
              <h2 className="mt-5 text-[1.15rem] font-bold text-[#142d32]">
                {t("checklist.noteTitle")}
              </h2>
              <p className="mt-2 text-[0.92rem] leading-6 text-[#4a666b] [text-wrap:pretty]">
                {t("checklist.noteBody")}
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* Cities */}
      {cities.length > 0 ? (
        <section
          aria-labelledby="cities-heading"
          className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,6vw,5rem)]"
        >
          <div className="mx-auto max-w-[1280px]">
            <SectionHeader
              description={t("citiesDescription")}
              eyebrow={common("citiesEyebrow")}
              id="cities-heading"
              title={common("citiesTitle")}
            />
            <ul className="mt-6 flex list-none flex-wrap gap-2 p-0">
              {cities.map((city) => (
                <li key={city.key}>
                  <Link
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-[0.9rem] font-semibold text-[#29464b] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.1)] transition-colors hover:text-[#09645f] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.4)] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                    href={pathnames.city(city.slug)}
                  >
                    <MapPin aria-hidden="true" className="text-[#087f78]" size={15} />
                    {city.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.9rem] font-bold text-[#087f78] no-underline hover:underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                  href={pathnames.citiesHub}
                >
                  {common("allCities")}
                  <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={15} />
                </Link>
              </li>
            </ul>
          </div>
        </section>
      ) : null}

      {/* FAQ */}
      <section
        aria-labelledby="faq-heading"
        className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,6vw,5rem)]"
      >
        <div className="mx-auto grid max-w-[1280px] gap-8 min-[960px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]">
          <SectionHeader
            description={common("faqDescription")}
            eyebrow={common("faqEyebrow")}
            id="faq-heading"
            title={t("faqTitle")}
          />
          <div className="grid gap-2">
            {CATALOG_LANDING_FAQ_KEYS.map((key) => (
              <details
                className="group/faq rounded-[1.25rem] bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.07)] open:shadow-[0_0_0_1px_rgba(8,127,120,0.3)]"
                key={key}
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[0.98rem] font-bold text-[#142d32] [&::-webkit-details-marker]:hidden">
                  {t(`faq.${key}.question`)}
                  <ChevronDown
                    aria-hidden="true"
                    className="shrink-0 text-[#7a9296] transition-transform duration-200 group-open/faq:rotate-180"
                    size={18}
                  />
                </summary>
                <p className="px-5 pb-5 text-[0.93rem] leading-7 text-[#4a666b] [text-wrap:pretty]">
                  {t(`faq.${key}.answer`)}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Provider CTA */}
      <section
        aria-labelledby="provider-cta-heading"
        className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,6vw,5rem)]"
      >
        <div className="relative mx-auto flex max-w-[1280px] flex-col gap-6 overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#0d3f3c,#0a5450)] px-[clamp(1.25rem,4vw,3.5rem)] py-[clamp(1.75rem,4vw,3rem)] text-white min-[860px]:flex-row min-[860px]:items-center min-[860px]:justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-[#9ee0d8]/10"
          />
          <div className="relative max-w-[40rem]">
            <p className="text-[0.78rem] font-bold tracking-[0.08em] text-[#9ee0d8] uppercase">
              {common("providerEyebrow")}
            </p>
            <h2
              className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.5rem,2.6vw,2.1rem)] leading-tight font-semibold tracking-[-0.04em]"
              id="provider-cta-heading"
            >
              {t("providerTitle")}
            </h2>
            <p className="mt-2 text-[0.95rem] leading-6 text-[#c3d3d5]">
              {common("providerDescription")}
            </p>
          </div>
          <Link
            className="relative inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[0.92rem] font-bold text-[#0d3f3c] no-underline shadow-[0_12px_26px_-12px_rgba(0,0,0,0.5)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#f4f7f6] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8] motion-reduce:transform-none"
            href={pathnames.workspaceOnboarding}
          >
            {common("providerCta")}
            <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={17} />
          </Link>
        </div>
      </section>
    </main>
  );
}

function groupAnchor(slug: string) {
  return `categorie-${slug}`;
}

function SectionHeader({
  id,
  eyebrow,
  title,
  description,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="max-w-[46rem]">
      <p className="text-[0.78rem] font-bold tracking-[0.08em] text-[#087f78] uppercase">
        {eyebrow}
      </p>
      <h2
        className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.8vw,2.4rem)] leading-[1.1] font-semibold tracking-[-0.04em] text-[#11201f] [text-wrap:balance]"
        id={id}
      >
        {title}
      </h2>
      <p className="mt-3 text-[clamp(0.95rem,1.1vw,1.02rem)] leading-[1.65] text-[#4a666b] [text-wrap:pretty]">
        {description}
      </p>
    </header>
  );
}
