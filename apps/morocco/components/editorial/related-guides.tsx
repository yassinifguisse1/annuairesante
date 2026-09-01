import { GuideCard } from "@/components/home/guide-card";
import type { LocalizedGuideArticle } from "@/domain/editorial";
import { pathnames } from "@/routing/pathnames";

export function RelatedGuides({
  articles,
  title,
  readGuide,
  readingTime,
}: {
  articles: readonly LocalizedGuideArticle[];
  title: string;
  readGuide: string;
  readingTime: string;
}) {
  if (!articles.length) return null;
  return (
    <section
      aria-labelledby="related-guides-heading"
      className="mt-14 border-t border-[#142d3218] pt-10"
    >
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.5rem,3vw,2.15rem)] font-semibold tracking-[-0.045em] text-[#171d1f]"
        id="related-guides-heading"
      >
        {title}
      </h2>
      <ul className="mt-5 grid list-none gap-5 p-0 min-[700px]:grid-cols-2">
        {articles.map((article) => (
          <li className="min-w-0" key={article.id}>
            <GuideCard
              copy={{ readGuideLabel: readGuide }}
              guide={{
                slug: article.slug,
                title: article.title,
                category: article.category.name,
                excerpt: article.excerpt,
                readingTime: readingTime.replace(
                  "{count}",
                  String(article.readingTimeMinutes),
                ),
                href: pathnames.guide(article.slug),
                image: article.image,
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
