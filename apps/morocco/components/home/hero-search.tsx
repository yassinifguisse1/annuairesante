"use client";

import { ArrowUpRight, BriefcaseMedical, MapPin, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { SearchField } from "@/components/home/search-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FOOTER_CITY_LINKS } from "@/config/footer";
import { Link } from "@/i18n/navigation";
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

const SEARCH_CONTROL_CLASS_NAME =
  "min-h-7 w-full min-w-0 appearance-none border-0 bg-transparent text-[0.87rem] font-semibold text-[#142d32] outline-none placeholder:text-[#567176] placeholder:opacity-100";

export function HeroSearch() {
  const t = useTranslations("hero");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const cityNames = FOOTER_CITY_LINKS.map((city) => city.name[locale]);

  return (
    <div
      className="relative z-10 -mt-[3.4rem] scroll-mt-24 rounded-[1.15rem] border border-white/80 bg-white/95 p-2.5 shadow-[0_18px_45px_rgba(49,62,62,0.16)] backdrop-blur-xl min-[641px]:-mt-[4.6rem] min-[641px]:rounded-[1.35rem] min-[641px]:p-3 min-[1025px]:absolute min-[1025px]:inset-x-[clamp(1.5rem,3.4vw,3.25rem)] min-[1025px]:bottom-[clamp(1.5rem,3vw,2.4rem)] min-[1025px]:mt-0"
      id="recherche"
    >
      <form
        action="#"
        className="grid grid-cols-1 items-stretch gap-2 min-[641px]:grid-cols-2 min-[1280px]:grid-cols-[minmax(17rem,1.35fr)_minmax(13rem,0.9fr)_minmax(11rem,0.72fr)_auto]"
        method="get"
        role="search"
        aria-label={t("searchLabel")}
      >
        <SearchField
          htmlFor="recherche-sante"
          icon={Search}
          label={t("whatLabel")}
        >
          <input
            className={SEARCH_CONTROL_CLASS_NAME}
            autoComplete="off"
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

        <SearchField
          htmlFor="localisation"
          icon={MapPin}
          label={t("whereLabel")}
        >
          <input
            className={SEARCH_CONTROL_CLASS_NAME}
            autoComplete="address-level2"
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

        <SearchField
          htmlFor="type-prestataire"
          icon={BriefcaseMedical}
          label={t("typeLabel")}
        >
          <Select defaultValue="tous" name="type">
            <SelectTrigger
              className="group/select min-h-7 w-full border-0 p-0 shadow-none focus-visible:ring-0"
              id="type-prestataire"
              aria-label={t("typeAriaLabel")}
            >
              <SelectValue placeholder={t("typePlaceholder")} />
            </SelectTrigger>
            <SelectContent align="end" position="popper" sideOffset={10}>
              <SelectItem value="tous">{t("typeAll")}</SelectItem>
              <SelectItem value="professionnels">
                {t("typeProfessionals")}
              </SelectItem>
              <SelectItem value="entreprises">{t("typeCompanies")}</SelectItem>
              <SelectItem value="materiel-services">
                {t("typeEquipment")}
              </SelectItem>
            </SelectContent>
          </Select>
        </SearchField>

        <button
          className="group/search inline-flex min-h-16 min-w-0 items-center justify-center gap-2 rounded-2xl border-0 bg-[#087f78] px-4.5 text-[0.9rem] font-[760] text-white shadow-[0_12px_28px_rgba(8,127,120,0.21)] transition hover:-translate-y-px hover:bg-[#09645f] hover:shadow-[0_16px_32px_rgba(8,127,120,0.28)] focus-visible:outline-3 focus-visible:outline-[#087f7875] active:scale-[0.985] min-[641px]:min-h-[3.8rem] min-[1280px]:min-h-[4.25rem] min-[1280px]:min-w-[10.5rem] motion-reduce:transform-none motion-reduce:transition-none"
          type="submit"
        >
          <Search aria-hidden="true" size={20} strokeWidth={2} />
          <span>{t("search")}</span>
          <ArrowUpRight
            className="rtl:-scale-x-100 transition-transform duration-300 group-hover/search:translate-x-0.5 group-hover/search:-translate-y-0.5 rtl:group-hover/search:-translate-x-0.5 motion-reduce:transition-none"
            aria-hidden="true"
            size={18}
            strokeWidth={2}
          />
        </button>
      </form>

      <nav
        className="grid gap-1.5 px-1.5 pt-3 pb-0.5 text-[0.7rem] leading-relaxed text-[#567176] min-[641px]:flex min-[641px]:items-center min-[641px]:gap-3 min-[641px]:px-2 min-[641px]:pt-2.5 min-[641px]:pb-0"
        aria-label={t("popularLabel")}
      >
        <span className="shrink-0 font-[740]">{t("popularLabel")}</span>
        <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
          {POPULAR_SEARCHES.map((search) => (
            <Link
              className="font-[590] text-[#29464b] underline-offset-4 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
              href={search.href}
              key={search.key}
            >
              {t(`suggestions.${search.key}`)}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
