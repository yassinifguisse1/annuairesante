import { ArrowRight, BookOpen, MapPin, Package } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type RelatedEquipmentLink = {
  slug: string;
  name: string;
  href: `/${string}`;
};

export type PopularCityLink = {
  slug: string;
  name: string;
  href: `/${string}`;
};

export type EquipmentRelatedLinksProps = {
  relatedEquipment: readonly RelatedEquipmentLink[];
  popularCities: readonly PopularCityLink[];
  guideSlug?: string;
};

export async function EquipmentRelatedLinks({
  relatedEquipment,
  popularCities,
  guideSlug,
}: EquipmentRelatedLinksProps) {
  const t = await getTranslations("equipmentDirectory");

  return (
    <section className="grid gap-5 border-t border-[#142d3214] pt-8 min-[860px]:grid-cols-2">
      {popularCities.length > 0 ? (
        <div>
          <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
            <MapPin aria-hidden="true" size={19} className="text-[#087f78]" />
            {t("related.cities")}
          </h2>
          <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
            {popularCities.map((city) => (
              <li key={city.slug}>
                <Link
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                  href={city.href}
                >
                  {city.name}
                  <ArrowRight
                    className="rtl:rotate-180"
                    aria-hidden="true"
                    size={14}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {relatedEquipment.length > 0 ? (
        <div>
          <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
            <Package aria-hidden="true" size={19} className="text-[#087f78]" />
            {t("related.equipment")}
          </h2>
          <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
            {relatedEquipment.map((item) => (
              <li key={item.slug}>
                <Link
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                  href={item.href}
                >
                  {item.name}
                  <ArrowRight
                    className="rtl:rotate-180"
                    aria-hidden="true"
                    size={14}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {guideSlug ? (
        <div className="min-[860px]:col-span-2">
          <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
            <BookOpen aria-hidden="true" size={19} className="text-[#087f78]" />
            {t("guidesTitle")}
          </h2>
          <Link
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            href={pathnames.guide(guideSlug)}
          >
            {t("guideLit")}
            <ArrowRight
              className="rtl:rotate-180"
              aria-hidden="true"
              size={14}
            />
          </Link>
        </div>
      ) : null}
    </section>
  );
}
