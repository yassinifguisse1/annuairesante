import { getTranslations } from "next-intl/server";

import { CategoryCard } from "@/components/home/category-card";
import { getHomeCategories } from "@/config/home-categories";

export async function CategorySection() {
  const t = await getTranslations("categories");
  const categories = getHomeCategories();

  return (
    <section
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.75rem,5.8vw,5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      aria-labelledby="categories-heading"
      id="categories"
    >
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-[clamp(1.75rem,3.4vw,2.65rem)]">
          <p className="mb-3 text-[0.8rem] font-[740] tracking-[0.02em] text-[#087f78]">
            {t("eyebrow")}
          </p>
          <h2
            className="max-w-[22ch] min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.7vw,2.35rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
            id="categories-heading"
          >
            {t("title")}
          </h2>
          <p className="mt-3 max-w-[38rem] text-[clamp(0.94rem,1.1vw,1.02rem)] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
            {t("description")}
          </p>
        </header>

        <ul
          className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 min-[768px]:grid-cols-4 min-[768px]:gap-3 min-[1180px]:grid-cols-5 min-[1180px]:gap-3.5"
          aria-label={t("eyebrow")}
          role="list"
        >
          {categories.map((category) => (
            <li className="min-w-0" key={category.slug}>
              <CategoryCard
                href={category.href}
                icon={category.icon}
                name={t(`items.${category.slug}.name`)}
                label={t(`items.${category.slug}.label`)}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
