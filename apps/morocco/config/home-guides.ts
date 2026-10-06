import type { GuideCardItem } from "@/components/home/guide-card";
import { listPublishedArticles } from "@/lib/editorial";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

export type HomeGuide = GuideCardItem;

export async function getHomeGuides(locale: AppLocale): Promise<GuideCardItem[]> {
  return (await listPublishedArticles(locale))
    .filter((article) =>
      [
        "comment-choisir-lit-medicalise",
        "comment-choisir-professionnel-sante-domicile",
        "location-ou-achat-fauteuil-roulant",
      ].includes(article.slug),
    )
    .map((article) => ({
      slug: article.slug,
      title: article.title,
      category: article.category.name,
      excerpt: article.excerpt,
      readingTime: `${article.readingTimeMinutes} min`,
      href: pathnames.guide(article.slug),
      image: article.image,
    }));
}
