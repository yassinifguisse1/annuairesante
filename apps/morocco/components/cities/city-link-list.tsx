import { HomeCareCategoryLink } from "@/components/home-care/home-care-category-link";

export type CityLinkItem = {
  slug: string;
  name: string;
  href: `/${string}`;
};

export type CityLinkListProps = {
  title: string;
  label: string;
  links: readonly CityLinkItem[];
};

export function CityLinkList({ title, label, links }: CityLinkListProps) {
  if (links.length === 0) {
    return null;
  }

  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)]">
      <div className="mx-auto max-w-[1500px] rounded-[1.35rem] border border-[#142d3214] bg-white px-[clamp(1rem,3vw,1.75rem)] py-6 shadow-[0_1px_0_rgba(20,45,50,0.03)]">
        <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.35rem,2.4vw,1.75rem)] font-medium tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
          {title}
        </h2>
        <nav aria-label={label} className="mt-4">
          <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {links.map((link) => (
              <li className="min-w-0" key={link.slug}>
                <HomeCareCategoryLink href={link.href} name={link.name} />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
