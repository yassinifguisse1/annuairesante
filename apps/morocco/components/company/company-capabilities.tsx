import { Check, Minus } from "lucide-react";

export type CompanyCapabilityItem = {
  key: string;
  label: string;
  available: boolean;
};

export type CompanyCapabilitiesProps = {
  title: string;
  availableLabel: string;
  notAvailableLabel: string;
  items: readonly CompanyCapabilityItem[];
};

export function CompanyCapabilities({
  title,
  availableLabel,
  notAvailableLabel,
  items,
}: CompanyCapabilitiesProps) {
  return (
    <section aria-labelledby="capacites-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="capacites-entreprise"
      >
        {title}
      </h2>
      <ul className="mt-4 m-0 grid list-none gap-3 p-0 min-[640px]:grid-cols-2">
        {items.map((item) => (
          <li
            className="flex min-w-0 items-start gap-3 rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4"
            key={item.key}
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full ${
                item.available
                  ? "bg-[#eefaf7] text-[#087f78]"
                  : "bg-[#f3f5f5] text-[#7a8a8d]"
              }`}
              aria-hidden="true"
            >
              {item.available ? <Check size={16} /> : <Minus size={16} />}
            </span>
            <span className="min-w-0">
              <span className="block text-[1rem] font-[650] text-[#171d1f] [overflow-wrap:anywhere]">
                {item.label}
              </span>
              <span className="mt-1 block text-[0.82rem] text-[#567176]">
                {item.available ? availableLabel : notAvailableLabel}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
