import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { ArrowRight, CalendarDays, Clock, RefreshCw } from "lucide-react";
import Image from "next/image";

import { ArticleAuthorCard } from "@/components/editorial/article-author-card";
import { ArticleBody } from "@/components/editorial/article-body";
import { ArticleSources } from "@/components/editorial/article-sources";
import { ArticleTableOfContents } from "@/components/editorial/article-table-of-contents";
import { RelatedGuides } from "@/components/editorial/related-guides";
import { AppPageLink } from "@/components/routing/app-page-link";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type {
  LocalizedEditorialAuthor,
  LocalizedGuideArticle,
} from "@/domain/editorial";
import type { AppLocale } from "@/i18n/locales";
import { toIntlLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { resolveRelatedEntityHref } from "@/routing/editorial-links";
import { pathnames } from "@/routing/pathnames";

export type ArticlePageLabels = {
  published: string;
  updated: string;
  readingTime: string;
  by: string;
  tableOfContents: string;
  sources: string;
  authorTitle: string;
  viewAuthor: string;
  related: string;
  readGuide: string;
  discoveryTitle: string;
  discoveryDescription: string;
  disclaimerTitle: string;
  disclaimer: string;
};

function formatDate(locale: AppLocale, date: string): string {
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Casablanca",
  }).format(new Date(`${date}T12:00:00+01:00`));
}

export function GuideArticlePage({
  locale,
  article,
  author,
  related,
  breadcrumbs,
  labels,
}: {
  locale: AppLocale;
  article: LocalizedGuideArticle;
  author: LocalizedEditorialAuthor;
  related: readonly LocalizedGuideArticle[];
  breadcrumbs: readonly BreadcrumbItem[];
  labels: ArticlePageLabels;
}) {
  return (
    <main id="contenu-principal">
      <article>
        <header className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.75rem,4vw,3.5rem)]">
          <div className="mx-auto max-w-[1280px]">
            <Breadcrumbs items={breadcrumbs} />
            <div className="mx-auto mt-[clamp(2rem,5vw,4.5rem)] max-w-[920px] text-center">
              <p className="text-xs font-extrabold tracking-[0.05em] text-[#087f78]">
                {article.category.name}
              </p>
              <h1 className="mt-4 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.25rem,5.5vw,5rem)] leading-[0.98] font-semibold tracking-[-0.065em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
                {article.title}
              </h1>
              <p className="mx-auto mt-6 max-w-[48rem] text-[clamp(1rem,1.7vw,1.2rem)] leading-8 text-[#29464b] [text-wrap:pretty]">
                {article.introduction}
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-sm font-semibold text-[#567176]">
                <span>
                  {labels.by}{" "}
                  <Link
                    className="font-extrabold text-[#087f78] underline decoration-[#087f7840] underline-offset-4 focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                    href={pathnames.author(author.slug)}
                  >
                    {author.displayName}
                  </Link>
                </span>
                {article.publishedAt ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays aria-hidden="true" size={16} />
                    {labels.published}{" "}
                    <time dateTime={article.publishedAt}>
                      {formatDate(locale, article.publishedAt)}
                    </time>
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw aria-hidden="true" size={15} />
                  {labels.updated}{" "}
                  <time dateTime={article.updatedAt}>
                    {formatDate(locale, article.updatedAt)}
                  </time>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock aria-hidden="true" size={16} />
                  {labels.readingTime.replace(
                    "{count}",
                    String(article.readingTimeMinutes),
                  )}
                </span>
              </div>
            </div>
            <div className="relative mt-[clamp(2rem,5vw,4rem)] aspect-[16/9] max-h-[680px] overflow-hidden rounded-[clamp(1.25rem,3vw,2rem)] bg-[#eef4f3] shadow-[0_24px_60px_rgba(35,65,67,0.12)]">
              <Image
                alt={article.image.alt}
                className="object-cover"
                fill
                loading="eager"
                priority
                sizes="(max-width: 1280px) 100vw, 1280px"
                src={article.image.src}
              />
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1180px] gap-7 px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.5rem,6vw,5rem)] min-[1024px]:grid-cols-[14rem_minmax(0,47rem)] min-[1024px]:justify-center min-[1024px]:gap-12">
          <aside className="min-w-0">
            <ArticleTableOfContents
              blocks={article.body}
              title={labels.tableOfContents}
            />
          </aside>
          <div className="min-w-0">
            <ArticleBody blocks={article.body} />
            <aside className="mt-10 rounded-2xl border border-[#ef9a7a55] bg-[#fff7f1] p-5">
              <p className="font-extrabold text-[#8b4a35]">
                {labels.disclaimerTitle}
              </p>
              <p className="mt-1 text-sm leading-6 text-[#6b4b42]">
                {labels.disclaimer}
              </p>
            </aside>
            <ArticleSources
              title={labels.sources}
              {...(article.sources ? { sources: article.sources } : {})}
            />
          </div>
        </div>
      </article>

      <div className="mx-auto max-w-[1180px] px-[clamp(0.75rem,2vw,1.8rem)] pb-[clamp(3rem,7vw,6rem)]">
        <ArticleAuthorCard
          author={author}
          title={labels.authorTitle}
          viewProfile={labels.viewAuthor}
        />

        {article.relatedEntityLinks.length ? (
          <section
            aria-labelledby="article-discovery-heading"
            className="mt-12 rounded-3xl bg-[#142d32] p-[clamp(1.25rem,4vw,2.5rem)] text-white"
          >
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.45rem,3vw,2.1rem)] font-semibold tracking-[-0.04em]"
              id="article-discovery-heading"
            >
              {labels.discoveryTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#dce8e7]">
              {labels.discoveryDescription}
            </p>
            <ul className="mt-5 flex list-none flex-wrap gap-3 p-0">
              {article.relatedEntityLinks.map((item) => (
                <li key={item.id}>
                  <AppPageLink
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-extrabold text-[#142d32] no-underline transition-colors hover:bg-[#d7f2ec] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
                    href={resolveRelatedEntityHref(locale, item)}
                  >
                    {article.relatedEntityLabels[item.id]}
                    <ArrowRight
                      aria-hidden="true"
                      className="rtl:rotate-180"
                      size={16}
                    />
                  </AppPageLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <RelatedGuides
          articles={related}
          readGuide={labels.readGuide}
          readingTime={labels.readingTime}
          title={labels.related}
        />
      </div>
    </main>
  );
}
