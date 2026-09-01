import type { CompanyBrand } from "@/domain/company";

export type CompanyBrandsProps = {
  title: string;
  brands: readonly CompanyBrand[];
};

export function CompanyBrands({ title, brands }: CompanyBrandsProps) {
  if (brands.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="marques-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="marques-entreprise"
      >
        {title}
      </h2>
      <ul className="mt-4 m-0 flex list-none flex-wrap gap-2 p-0">
        {brands.map((brand) => (
          <li
            className="rounded-full border border-[#142d3214] bg-white px-4 py-2 text-[0.88rem] font-[650] text-[#29464b]"
            key={brand.id}
          >
            {brand.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
