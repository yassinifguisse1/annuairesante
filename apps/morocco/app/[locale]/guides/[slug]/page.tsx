import type { Metadata } from "next";
import { serializeJsonLd } from "@/seo/json-ld";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  GuideArticlePage,
  type ArticlePageLabels,
} from "@/components/editorial/guide-article-page";
import {
  getAuthorById,
  getPublishedArticleBySlug,
  listArticleLocales,
  listPublishedArticles,
  listRelatedArticles,
} from "@/config/editorial";
import { routing } from "@/i18n/routing";
import { requireAppLocale, redirectGuideIfNeeded } from "@/routing/resolve";
import { buildGuideMetadata } from "@/seo/builders";
import { buildArticleJsonLd } from "@/seo/editorial-json-ld";
import { toArticleMetadata } from "@/seo/editorial-metadata";

type GuidePageProps = { params: Promise<{ locale: string; slug: string }> };

function resolveArticle(localeValue: string, slug: string) {
  const locale = requireAppLocale(localeValue);
  redirectGuideIfNeeded(locale, slug);
  const article = getPublishedArticleBySlug(slug, locale);
  if (!article) notFound();
  const author = getAuthorById(article.authorId, locale);
  if (!author) notFound();
  return { locale, article, author };
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    listPublishedArticles(locale).map((article) => ({
      locale,
      slug: article.slug,
    })),
  );
}

export async function generateMetadata({
  params,
}: GuidePageProps): Promise<Metadata> {
  const { locale: localeValue, slug } = await params;
  const { article, locale } = resolveArticle(localeValue, slug);
  const document = buildGuideMetadata({
    locale,
    title: article.seoTitle,
    description: article.seoDescription,
    categoryName: article.category.name,
    slug: article.slug,
    indexability: "indexable",
    hreflangLocales: listArticleLocales(article.slug),
  });
  return toArticleMetadata(document, article);
}

export default async function GuidePage({ params }: GuidePageProps) {
  const { locale: localeValue, slug } = await params;
  const { article, author, locale } = resolveArticle(localeValue, slug);
  setRequestLocale(locale);
  const document = buildGuideMetadata({
    locale,
    title: article.title,
    description: article.seoDescription,
    categoryName: article.category.name,
    slug: article.slug,
    indexability: "indexable",
    hreflangLocales: listArticleLocales(article.slug),
  });
  const t = await getTranslations("editorial.article");
  const labels: ArticlePageLabels = {
    published: t("published"),
    updated: t("updated"),
    readingTime: t("readingTime", { count: "{count}" }),
    by: t("by"),
    tableOfContents: t("tableOfContents"),
    sources: t("sources"),
    authorTitle: t("authorTitle"),
    viewAuthor: t("viewAuthor"),
    related: t("related"),
    readGuide: t("readGuide"),
    discoveryTitle: t("discoveryTitle"),
    discoveryDescription: t("discoveryDescription"),
    disclaimerTitle: t("disclaimerTitle"),
    disclaimer: t("disclaimer"),
  };
  const jsonLd = buildArticleJsonLd({
    article,
    author,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <GuideArticlePage
        article={article}
        author={author}
        breadcrumbs={document.breadcrumbs}
        labels={labels}
        locale={locale}
        related={listRelatedArticles(article, locale)}
      />
    </>
  );
}
