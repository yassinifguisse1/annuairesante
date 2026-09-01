import type { ProfessionalQualification } from "@/domain/professional";

export type ProfessionalQualificationsProps = {
  title: string;
  experienceLabel: string;
  experience: string;
  qualifications: readonly ProfessionalQualification[];
};

export function ProfessionalQualifications({
  title,
  experienceLabel,
  experience,
  qualifications,
}: ProfessionalQualificationsProps) {
  return (
    <section aria-labelledby="qualifications">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="qualifications"
      >
        {title}
      </h2>
      <div className="mt-4 grid gap-3">
        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="text-[0.78rem] font-[740] text-[#087f78]">
            {experienceLabel}
          </p>
          <p className="mt-2 text-[1rem] leading-snug font-[650] text-[#171d1f] [overflow-wrap:anywhere]">
            {experience}
          </p>
        </div>
        {qualifications.length > 0 ? (
          <ul className="m-0 grid list-none gap-3 p-0">
            {qualifications.map((item) => (
              <li
                className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4"
                key={item.id}
              >
                <h3 className="text-[1rem] font-[650] text-[#171d1f] [overflow-wrap:anywhere]">
                  {item.title}
                </h3>
                {item.issuer ? (
                  <p className="mt-1 text-[0.88rem] text-[#29464b] [overflow-wrap:anywhere]">
                    {item.issuer}
                  </p>
                ) : null}
                {item.year ? (
                  <p className="mt-1 text-[0.8rem] text-[#567176]">
                    {item.year}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
