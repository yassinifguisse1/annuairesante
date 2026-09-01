export type ProfessionalAboutProps = {
  title: string;
  bio: string;
};

export function ProfessionalAbout({ title, bio }: ProfessionalAboutProps) {
  return (
    <section aria-labelledby="a-propos">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="a-propos"
      >
        {title}
      </h2>
      <p className="mt-3 max-w-[46rem] text-[1rem] leading-[1.7] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
        {bio}
      </p>
    </section>
  );
}
