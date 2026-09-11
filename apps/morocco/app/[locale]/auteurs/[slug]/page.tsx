import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { AuthorPage } from "@/components/editorial/author-page";
import {
  getAuthorBySlug,
  listAuthorLocales,
  listIndexableAuthors,
  listPublishedArticlesByAuthor,
} from "@/config/editorial";
import { routing } from "@/i18n/routing";
import { listProfessionalProfiles } from "@/config/professionals";
import { requireAppLocale } from "@/routing/resolve";
import { buildAuthorMetadata } from "@/seo/builders";
import { buildAuthorJsonLd } from "@/seo/editorial-json-ld";
import { toNextMetadata } from "@/seo/to-next-metadata";

type AuthorPageProps = { params: Promise<{ locale: string; slug: string }> };

function resolveAuthor(localeValue: string, slug: string) {
  const locale = requireAppLocale(localeValue);
  const author = getAuthorBySlug(slug, locale);
  if (!author) notFound();
  const articles = listPublishedArticlesByAuthor(author.id, locale);
  if (!articles.length) notFound();
  return { locale, author, articles };
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    listIndexableAuthors(locale).map((author) => ({
      locale,
      slug: author.slug,
    })),
  );
}

export async function generateMetadata({
  params,
}: AuthorPageProps): Promise<Metadata> {
  const { locale: localeValue, slug } = await params;
  const { author, locale } = resolveAuthor(localeValue, slug);
  return toNextMetadata(
    buildAuthorMetadata({
      locale,
      name: author.displayName,
      description: author.biography,
      slug: author.slug,
      indexability: "indexable",
      hreflangLocales: listAuthorLocales(author.slug),
    }),
  );
}

export default async function PublicAuthorPage({ params }: AuthorPageProps) {
  const { locale: localeValue, slug } = await params;
  const { author, articles, locale } = resolveAuthor(localeValue, slug);
  setRequestLocale(locale);
  const document = buildAuthorMetadata({
    locale,
    name: author.displayName,
    description: author.biography,
    slug: author.slug,
    indexability: "indexable",
    hreflangLocales: listAuthorLocales(author.slug),
  });
  const professional = author.linkedProfessionalId
    ? listProfessionalProfiles().find(
        (item) => item.id === author.linkedProfessionalId,
      )
    : undefined;
  const t = await getTranslations("editorial.author");
  const jsonLd = buildAuthorJsonLd({
    author,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
