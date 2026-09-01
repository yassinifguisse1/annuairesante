import { Building2, House, MapPin } from "lucide-react";

export type ProfessionalLocationsCopy = {
  title: string;
  mainCityLabel: string;
  zonesLabel: string;
  homeVisitLabel: string;
  cabinetLabel: string;
  availableLabel: string;
  notAvailableLabel: string;
  noPrivateAddress: string;
};

export type ProfessionalLocationsProps = {
  city: string;
  zones: readonly string[];
  homeVisit: boolean;
  cabinetAvailable: boolean;
  copy: ProfessionalLocationsCopy;
};

export function ProfessionalLocations({
  city,
  zones,
  homeVisit,
  cabinetAvailable,
  copy,
}: ProfessionalLocationsProps) {
  return (
    <section aria-labelledby="intervention">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="intervention"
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
          <p className="mt-3 text-[0.8rem] leading-snug text-[#567176]">
            {copy.noPrivateAddress}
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
        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="flex items-center gap-2 text-[0.78rem] font-[740] text-[#087f78]">
            <House aria-hidden="true" size={15} />
            {copy.homeVisitLabel}
          </p>
          <p className="mt-2 text-[1rem] font-[650] text-[#171d1f]">
            {homeVisit ? copy.availableLabel : copy.notAvailableLabel}
          </p>
        </div>
        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="flex items-center gap-2 text-[0.78rem] font-[740] text-[#087f78]">
            <Building2 aria-hidden="true" size={15} />
            {copy.cabinetLabel}
          </p>
          <p className="mt-2 text-[1rem] font-[650] text-[#171d1f]">
            {cabinetAvailable ? copy.availableLabel : copy.notAvailableLabel}
          </p>
        </div>
      </div>
    </section>
  );
}
