import { CitiesGrid } from "@/components/cities/cities-grid";
import type { PopularCity } from "@/config/home-cities";

export type RelatedCitiesProps = {
  title: string;
  cities: readonly PopularCity[];
  contextByKey: Record<PopularCity["contextKey"], string>;
};

export function RelatedCities({
  title,
  cities,
  contextByKey,
}: RelatedCitiesProps) {
  if (cities.length === 0) {
    return null;
  }

  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)] pb-[clamp(3rem,6vw,5rem)]">
      <div className="mx-auto max-w-[1500px]">
        <h2 className="mb-5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.45rem,2.6vw,1.9rem)] font-medium tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
          {title}
        </h2>
        <CitiesGrid
          cities={cities}
          contextByKey={contextByKey}
          label={title}
        />
      </div>
    </section>
  );
}
