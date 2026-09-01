import { ArrowRight, MapPin, Stethoscope } from "lucide-react";
import { getTranslations } from "next-intl/server";

import type {
  ProfessionalCityDefinition,
  ProfessionalSpecialtyDefinition,
} from "@/domain/professional-directory";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type DirectoryRelatedLinksProps = {
  locale: AppLocale;
  specialties: readonly ProfessionalSpecialtyDefinition[];
  cities: readonly ProfessionalCityDefinition[];
  specialtySlug?: string;
  citySlug?: string;
};

export async function DirectoryRelatedLinks({
  locale,
  specialties,
  cities,
  specialtySlug,
  citySlug,
}: DirectoryRelatedLinksProps) {
  const t = await getTranslations("professionalDirectory.related");

  return (
    <section className="grid gap-5 border-t border-[#142d3214] pt-8 min-[860px]:grid-cols-2">
      <div>
        <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
          <MapPin aria-hidden="true" size={19} className="text-[#087f78]" />
          {t("cities")}
        </h2>
        <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
          {cities
            .filter((city) => city.slug !== citySlug)
            .map((city) => {
              const href = specialtySlug
                ? pathnames.specialtyCity(specialtySlug, city.slug)
                : pathnames.city(city.slug);
              return (
                <li key={city.slug}>
                  <Link
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                    href={href}
                  >
                    {city.name[locale]}
                    <ArrowRight
                      className="rtl:rotate-180"
                      aria-hidden="true"
                      size={14}
                    />
                  </Link>
                </li>
              );
            })}
        </ul>
      </div>

      <div>
        <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
          <Stethoscope
            aria-hidden="true"
            size={19}
            className="text-[#087f78]"
          />
          {t("specialties")}
        </h2>
        <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
          {specialties
            .filter((specialty) => specialty.slug !== specialtySlug)
            .map((specialty) => {
              const href = citySlug
                ? pathnames.specialtyCity(specialty.slug, citySlug)
                : pathnames.specialty(specialty.slug);
              return (
                <li key={specialty.slug}>
                  <Link
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                    href={href}
                  >
                    {specialty.name[locale]}
                    <ArrowRight
                      className="rtl:rotate-180"
                      aria-hidden="true"
                      size={14}
                    />
                  </Link>
                </li>
              );
            })}
        </ul>
      </div>
    </section>
  );
}
