import { MapPin, Truck } from "lucide-react";

export type CompanyCoverageCopy = {
  title: string;
  mainCityLabel: string;
  zonesLabel: string;
  deliveryZonesLabel: string;
};

export type CompanyCoverageProps = {
  city: string;
  zones: readonly string[];
  deliveryZones: readonly string[];
  copy: CompanyCoverageCopy;
};

export function CompanyCoverage({
  city,
  zones,
  deliveryZones,
  copy,
}: CompanyCoverageProps) {
  return (
    <section aria-labelledby="zones-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="zones-entreprise"
      >
        {copy.title}
      </h2>
      <div className="mt-4 grid gap-3 min-[768px]:grid-cols-2">
        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="flex items-center gap-2 text-[0.78rem] font-[740] text-[#087f78]">
            <MapPin aria-hidden="true" size={15} />
            {copy.mainCityLabel}
          </p>
          <p className="mt-2 text-[1rem] font-[650] text-[#171d1f] [overflow-wrap:anywhere]">
            {city}
          </p>
        </div>
        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="text-[0.78rem] font-[740] text-[#087f78]">
            {copy.zonesLabel}
          </p>
          <ul className="mt-2 m-0 flex list-none flex-wrap gap-2 p-0">
            {zones.map((zone) => (
              <li
                className="rounded-full bg-[#eefaf7] px-3 py-1.5 text-[0.8rem] font-[590] text-[#09645f]"
                key={zone}
              >
                {zone}
              </li>
            ))}
          </ul>
        </div>
        {deliveryZones.length > 0 ? (
          <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4 min-[768px]:col-span-2">
            <p className="flex items-center gap-2 text-[0.78rem] font-[740] text-[#087f78]">
              <Truck aria-hidden="true" size={15} />
              {copy.deliveryZonesLabel}
            </p>
            <ul className="mt-2 m-0 flex list-none flex-wrap gap-2 p-0">
              {deliveryZones.map((zone) => (
                <li
                  className="rounded-full bg-[#eefaf7] px-3 py-1.5 text-[0.8rem] font-[590] text-[#09645f]"
                  key={zone}
                >
                  {zone}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
