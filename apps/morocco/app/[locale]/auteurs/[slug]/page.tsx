import type { Metadata } from "next";
import { serializeJsonLd } from "@/seo/json-ld";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AuthorPage } from "@/components/editorial/author-page";
import { AuthorSkeleton } from "@/components/loading/public-skeletons";
import {
  getAuthorBySlug,
  listAuthorLocales,
  listPublishedArticlesByAuthor,
} from "@/lib/editorial";
import { getPublishedProfessional } from "@/lib/public-directory";
import { requireAppLocale } from "@/routing/resolve";
import { buildAuthorMetadata } from "@/seo/builders";
import { buildAuthorJsonLd } from "@/seo/editorial-json-ld";
import { toNextMetadata } from "@/seo/to-next-metadata";

type AuthorPageProps = { params: Promise<{ locale: string; slug: string }> };

async function resolveAuthor(localeValue: string, slug: string) {
  const locale = requireAppLocale(localeValue);
  const author = await getAuthorBySlug(slug, locale);
  if (!author) notFound();
  const articles = await listPublishedArticlesByAuthor(author.id, locale);
  if (!articles.length) notFound();
  return { locale, author, articles };
}

export async function generateMetadata({
  params,
}: AuthorPageProps): Promise<Metadata> {
  const { locale: localeValue, slug } = await params;
  const { author, locale, articles } = await resolveAuthor(localeValue, slug);
  return toNextMetadata(
    buildAuthorMetadata({
      locale,
      name: author.displayName,
      description: author.biography,
      slug: author.slug,
      indexability: articles.some(item => item.searchVisibility === "index") ? "indexable" : "noindex",
      hreflangLocales: await listAuthorLocales(author.slug),
    }),
  );
}

export default async function PublicAuthorPage({ params }: AuthorPageProps) {
  const { locale: localeValue, slug } = await params;
  const resolved = await resolveAuthor(localeValue, slug);
  setRequestLocale(resolved.locale);
  return (
    <Suspense fallback={<AuthorSkeleton />}>
      <AuthorContent {...resolved} />
    </Suspense>
  );
}

async function AuthorContent({ author, articles, locale }: Awaited<ReturnType<typeof resolveAuthor>>) {
  const document = buildAuthorMetadata({
    locale,
    name: author.displayName,
    description: author.biography,
    slug: author.slug,
    indexability: articles.some(item => item.searchVisibility === "index") ? "indexable" : "noindex",
    hreflangLocales: await listAuthorLocales(author.slug),
  });
  const professional = author.linkedProfessionalSlug
    ? await getPublishedProfessional(author.linkedProfessionalSlug, locale)
    : null;
  const t = await getTranslations("editorial.author");
  const jsonLd = buildAuthorJsonLd({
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
      <AuthorPage
        articles={articles}
        author={author}
        breadcrumbs={document.breadcrumbs}
        labels={{
          eyebrow: t("eyebrow"),
          expertise: t("expertise"),
          articlesTitle: t("articlesTitle"),
          articlesDescription: t("articlesDescription"),
          viewProfessional: t("viewProfessional"),
          readGuide: t("readGuide"),
          readingTime: t("readingTime", { count: "{count}" }),
        }}
        {...(professional ? { professionalSlug: professional.slug } : {})}
      />
    </>
  );
}
