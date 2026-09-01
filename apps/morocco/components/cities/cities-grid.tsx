import { CityCard } from "@/components/home/city-card";
import type { PopularCity } from "@/config/home-cities";
import { cn } from "@/lib/utils";

export type CitiesGridProps = {
  cities: readonly PopularCity[];
  contextByKey: Record<PopularCity["contextKey"], string>;
  label: string;
};

export function CitiesGrid({ cities, contextByKey, label }: CitiesGridProps) {
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 min-[640px]:grid-cols-2 min-[640px]:gap-4 min-[1180px]:grid-cols-4 min-[1180px]:gap-[1.15rem]"
      role="list"
    >
      {cities.map((city) => (
        <li
          className={cn("min-w-0", city.featured && "min-[1180px]:col-span-2")}
          key={city.slug}
        >
          <CityCard city={city} context={contextByKey[city.contextKey]} />
        </li>
      ))}
    </ul>
  );
}
