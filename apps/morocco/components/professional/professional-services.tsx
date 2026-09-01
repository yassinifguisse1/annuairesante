import type { ProfessionalService } from "@/domain/professional";

export type ProfessionalServicesProps = {
  title: string;
  services: readonly ProfessionalService[];
};

export function ProfessionalServices({
  title,
  services,
}: ProfessionalServicesProps) {
  return (
    <section aria-labelledby="services">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="services"
      >
        {title}
      </h2>
      <ul className="mt-4 m-0 grid list-none gap-3 p-0 min-[768px]:grid-cols-2">
        {services.map((service) => (
          <li
            className="min-w-0 rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4"
            key={service.id}
          >
            <h3 className="text-[1rem] font-[650] tracking-[-0.02em] text-[#171d1f] [overflow-wrap:anywhere]">
              {service.name}
            </h3>
            {service.description ? (
              <p className="mt-1.5 text-[0.9rem] leading-[1.55] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
                {service.description}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
