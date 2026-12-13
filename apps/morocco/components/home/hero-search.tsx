"use client";

import { MapPin, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { SearchField } from "@/components/home/search-field";
import { FOOTER_CITY_LINKS } from "@/config/footer";
import { getPathname, Link } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

const HEALTH_SEARCH_KEYS = [
  "generalPractitioner",
  "cardiologist",
  "homeNurse",
  "physiotherapist",
  "hospitalBed",
  "wheelchair",
  "oxygenConcentrator",
  "ambulance",
] as const;

const POPULAR_SEARCHES = [
  { key: "cardiologist", href: pathnames.specialty("cardiologue") },
  { key: "hospitalBed", href: pathnames.equipment("lit-medicalise") },
  { key: "homeNurse", href: pathnames.homeCareService("infirmier-a-domicile") },
  { key: "oxygen", href: pathnames.equipment("concentrateur-oxygene") },
] as const;

const RESULT_TYPES = [
  { value: "tous", label: "typeAll" },
  { value: "professionnels", label: "typeProfessionals" },
  { value: "entreprises", label: "typeCompanies" },
  { value: "materiel-services", label: "typeEquipment" },
] as const;

const SEARCH_CONTROL_CLASS_NAME =
  "min-h-7 w-full min-w-0 appearance-none border-0 bg-transparent text-[0.87rem] font-semibold text-[#142d32] outline-none placeholder:text-[#567176] placeholder:opacity-100";

export function HeroSearch({
  defaults,
  showPopular = true,
}: {
  /** Prefills the form, e.g. on the results page. */
  defaults?: { q: string; where: string; type: string };
  showPopular?: boolean;
} = {}) {
  const t = useTranslations("hero");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const cityNames = FOOTER_CITY_LINKS.map((city) => city.name[locale]);

  return (
    <div className="mt-7 scroll-mt-24" id="recherche">
      <form
        action={getPathname({ href: pathnames.search, locale })}
        aria-label={t("searchLabel")}
        method="get"
        role="search"
      >
        {/* Result type as pills: one tap, always visible, no dropdown. */}
        {/* relative: keeps the visually hidden radios inside this scrolling row. */}
        <fieldset className="relative -mx-1 m-0 flex min-w-0 gap-1.5 overflow-x-auto border-0 px-1 py-1 [scrollbar-width:none] min-[641px]:flex-wrap min-[641px]:overflow-visible">
          <legend className="sr-only">{t("typeAriaLabel")}</legend>
          {RESULT_TYPES.map(({ value, label }) => (
            <label className="shrink-0 cursor-pointer" key={value}>
              <input
                className="peer sr-only"
                defaultChecked={value === (defaults?.type ?? "tous")}
                name="type"
                type="radio"
                value={value}
              />
              <span className="inline-flex min-h-9 items-center rounded-full bg-white/70 px-3.5 text-[0.82rem] font-semibold text-[#3b5559] shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,color,box-shadow] duration-150 hover:bg-white peer-checked:bg-[#11201f] peer-checked:text-white peer-checked:shadow-none peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#087f7875]">
                {t(label)}
              </span>
            </label>
          ))}
        </fieldset>

        {/* Bar radius 1.5rem = field radius 1rem + 0.5rem padding. */}
        <div className="mt-3 grid gap-2 rounded-[1.5rem] bg-white p-2 shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_18px_40px_-18px_rgba(20,50,50,0.3)] min-[641px]:grid-cols-[minmax(0,1fr)_auto] min-[1440px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]">
          {/* Full row for "what" until the bar is wide enough for all three. */}
          <div className="min-w-0 min-[641px]:col-span-2 min-[1440px]:col-span-1">
            <SearchField
              htmlFor="recherche-sante"
              icon={Search}
              label={t("whatLabel")}
            >
              <input
                autoComplete="off"
                className={SEARCH_CONTROL_CLASS_NAME}
                defaultValue={defaults?.q}
                id="recherche-sante"
                list="recherches-sante"
                name="q"
                placeholder={t("whatPlaceholder")}
                type="search"
              />
              <datalist id="recherches-sante">
                {HEALTH_SEARCH_KEYS.map((key) => (
                  <option key={key} value={t(`suggestions.${key}`)} />
                ))}
              </datalist>
            </SearchField>
          </div>

          <SearchField
            htmlFor="localisation"
            icon={MapPin}
            label={t("whereLabel")}
          >
            <input
              autoComplete="address-level2"
              defaultValue={defaults?.where}
              className={SEARCH_CONTROL_CLASS_NAME}
              id="localisation"
              list="villes-maroc"
              name="ou"
              placeholder={t("wherePlaceholder")}
              type="search"
            />
            <datalist id="villes-maroc">
              {cityNames.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </SearchField>

          <button
            className="inline-flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-2xl border-0 bg-[#087f78] px-6 text-[0.95rem] font-semibold text-white shadow-[0_10px_24px_-8px_rgba(8,127,120,0.55)] transition-[background-color,scale] duration-150 hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] motion-reduce:transition-none"
            type="submit"
          >
            <Search aria-hidden="true" size={19} strokeWidth={2} />
            {t("search")}
          </button>
        </div>
      </form>

      {showPopular ? (
        <nav
          aria-label={t("popularLabel")}
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          <span className="text-[0.8rem] font-semibold text-[#567176]">
            {t("popularLabel")}
          </span>
          {POPULAR_SEARCHES.map((search) => (
            <Link
              className="inline-flex min-h-8 items-center rounded-full bg-white/60 px-3 text-[0.8rem] font-semibold text-[#29464b] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.07)] transition-[background-color,color] duration-150 hover:bg-white hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={search.href}
              key={search.key}
            >
              {t(`suggestions.${search.key}`)}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
