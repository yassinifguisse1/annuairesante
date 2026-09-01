import { Link } from "@/i18n/navigation";
import type { CompanyProduct } from "@/domain/company";

export type CompanyProductsProps = {
  title: string;
  products: readonly CompanyProduct[];
};

export function CompanyProducts({ title, products }: CompanyProductsProps) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="produits-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="produits-entreprise"
      >
        {title}
      </h2>
      <ul className="mt-4 m-0 grid list-none gap-3 p-0 min-[768px]:grid-cols-2">
        {products.map((product) => (
          <li
            className="min-w-0 rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4"
            key={product.id}
          >
            <h3 className="text-[1rem] font-[650] tracking-[-0.02em] text-[#171d1f] [overflow-wrap:anywhere]">
              {product.href ? (
                <Link
                  className="text-inherit no-underline hover:text-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={product.href}
                >
                  {product.name}
                </Link>
              ) : (
                product.name
              )}
            </h3>
            {product.description ? (
              <p className="mt-1.5 text-[0.9rem] leading-[1.55] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
                {product.description}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
