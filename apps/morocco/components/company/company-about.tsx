export type CompanyAboutProps = {
  title: string;
  description: string;
};

export function CompanyAbout({ title, description }: CompanyAboutProps) {
  return (
    <section aria-labelledby="a-propos-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="a-propos-entreprise"
      >
        {title}
      </h2>
      <p className="mt-3 max-w-[46rem] text-[1rem] leading-[1.7] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
        {description}
      </p>
    </section>
  );
}
