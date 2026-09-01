import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { ArrowRight, BadgeCheck } from "lucide-react";
import Image from "next/image";

import { GuideCard } from "@/components/home/guide-card";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type {
  LocalizedEditorialAuthor,
  LocalizedGuideArticle,
} from "@/domain/editorial";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export function AuthorPage({
  author,
  articles,
  professionalSlug,
  breadcrumbs,
  labels,
}: {
  author: LocalizedEditorialAuthor;
  articles: readonly LocalizedGuideArticle[];
  professionalSlug?: string;
  breadcrumbs: readonly BreadcrumbItem[];
  labels: {
    eyebrow: string;
    expertise: string;
    articlesTitle: string;
    articlesDescription: string;
    viewProfessional: string;
    readGuide: string;
    readingTime: string;
  };
}) {
  return (
    <main
      className="mx-auto max-w-[1500px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.75rem,4vw,3.5rem)] pb-[clamp(3.5rem,7vw,6rem)]"
      id="contenu-principal"
    >
      <Breadcrumbs items={breadcrumbs} />
      <header className="mt-8 grid items-center gap-7 rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_50%,#f8edf5_100%)] p-[clamp(1.25rem,5vw,4rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)] min-[760px]:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-white shadow-[0_16px_35px_rgba(35,65,67,0.12)]">
          <Image
            alt={author.photoAlt}
            className="object-cover"
            fill
            priority
            sizes="(max-width: 759px) 70vw, 208px"
            src={author.photo.src}
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-extrabold tracking-[0.05em] text-[#087f78]">
            {labels.eyebrow}
          </p>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,4rem)] leading-none font-semibold tracking-[-0.06em] text-[#171d1f] [overflow-wrap:anywhere]">
            {author.displayName}
            {author.verifiedAuthorStatus === "verified" ? (
              <BadgeCheck
                aria-hidden="true"
                className="text-[#087f78]"
                size={28}
              />
            ) : null}
          </h1>
          <p className="mt-3 text-base font-extrabold text-[#087f78]">
            {author.professionalTitle}
          </p>
          <p className="mt-4 max-w-[50rem] text-base leading-7 text-[#29464b] [text-wrap:pretty]">
            {author.biography}
          </p>
          <div className="mt-5">
            <p className="text-xs font-extrabold tracking-[0.04em] text-[#567176]">
              {labels.expertise}
            </p>
            <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
              {author.expertiseAreas.map((area) => (
                <li
                  className="rounded-full border border-[#087f7828] bg-white/75 px-3 py-1.5 text-xs font-extrabold text-[#09645f]"
                  key={area}
                >
                  {area}
                </li>
              ))}
            </ul>
          </div>
          {professionalSlug ? (
            <Link
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#142d32] px-5 text-sm font-extrabold text-white no-underline transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={pathnames.professional(professionalSlug)}
            >
              {labels.viewProfessional}
              <ArrowRight
                aria-hidden="true"
                className="rtl:rotate-180"
                size={16}
              />
            </Link>
          ) : null}
        </div>
      </header>

      <section
        aria-labelledby="author-articles-heading"
        className="mt-[clamp(2.75rem,6vw,5rem)]"
      >
        <h2
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.65rem,3vw,2.55rem)] font-semibold tracking-[-0.05em] text-[#171d1f]"
          id="author-articles-heading"
        >
          {labels.articlesTitle}
        </h2>
        <p className="mt-2 max-w-[48rem] text-sm leading-6 text-[#567176] min-[640px]:text-base">
          {labels.articlesDescription}
        </p>
        <ul className="mt-6 grid list-none gap-5 p-0 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
          {articles.map((article) => (
            <li className="min-w-0" key={article.id}>
              <GuideCard
                copy={{ readGuideLabel: labels.readGuide }}
                guide={{
                  slug: article.slug,
                  title: article.title,
                  category: article.category.name,
                  excerpt: article.excerpt,
                  readingTime: labels.readingTime.replace(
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
    </main>
  );
}
