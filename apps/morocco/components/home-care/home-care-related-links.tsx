import { ArrowRight, HeartHandshake, MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";

export type RelatedHomeCareLink = {
  slug: string;
  name: string;
  href: `/${string}`;
};

export type PopularHomeCareCityLink = {
  slug: string;
  name: string;
  href: `/${string}`;
};

export type HomeCareRelatedLinksProps = {
  relatedServices: readonly RelatedHomeCareLink[];
  popularCities: readonly PopularHomeCareCityLink[];
};

export async function HomeCareRelatedLinks({
  relatedServices,
  popularCities,
}: HomeCareRelatedLinksProps) {
  const t = await getTranslations("homeCareDirectory");

  return (
    <section className="grid gap-5 border-t border-[#142d3214] pt-8 min-[860px]:grid-cols-2">
      {popularCities.length > 0 ? (
        <div>
          <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
            <MapPin aria-hidden="true" className="text-[#087f78]" size={19} />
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
                    aria-hidden="true"
                    className="rtl:rotate-180"
                    size={14}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {relatedServices.length > 0 ? (
        <div>
          <h2 className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.035em] text-[#171d1f]">
            <HeartHandshake
              aria-hidden="true"
              className="text-[#087f78]"
              size={19}
            />
            {t("related.services")}
          </h2>
          <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
            {relatedServices.map((item) => (
              <li key={item.slug}>
                <Link
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#142d321c] bg-white px-3.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                  href={item.href}
                >
                  {item.name}
                  <ArrowRight
                    aria-hidden="true"
                    className="rtl:rotate-180"
                    size={14}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
