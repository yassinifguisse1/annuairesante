export type ProfessionalAvailabilityProps = {
  title: string;
  description: string;
  price?: string;
};

export function ProfessionalAvailability({
  title,
  description,
  price,
}: ProfessionalAvailabilityProps) {
  return (
    <section aria-labelledby="disponibilite">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="disponibilite"
      >
        {title}
      </h2>
      <div className="mt-4 rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
        <p className="max-w-[42rem] text-[1rem] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
          {description}
        </p>
        {price ? (
          <p className="mt-3 text-[0.9rem] font-[650] text-[#09645f]">
            {price}
          </p>
        ) : null}
      </div>
    </section>
  );
}
