import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type {
  LocalizedEditorialAuthor,
  LocalizedGuideArticle,
} from "@/domain/editorial";
import { canonicalAbsolute } from "@/seo/document";

function breadcrumbList(breadcrumbs: readonly BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalAbsolute(item.path),
    })),
  };
}

export function buildArticleJsonLd(options: {
  article: LocalizedGuideArticle;
  author: LocalizedEditorialAuthor;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: options.article.title,
      description: options.article.seoDescription,
      image: canonicalAbsolute(options.article.image.src),
      datePublished: options.article.publishedAt,
      dateModified: options.article.updatedAt,
      mainEntityOfPage: canonicalAbsolute(options.canonicalPath),
      author: {
        "@type": options.author.type === "organization" ? "Organization" : "Person",
        name: options.author.displayName,
        url: canonicalAbsolute(
          options.canonicalPath.replace(
            `/guides/${options.article.slug}`,
            `/auteurs/${options.author.slug}`,
          ),
        ),
      },
      publisher: {
        "@type": "Organization",
        name: "Annuaire Santé — Maroc",
        url: canonicalAbsolute("/"),
      },
    },
    breadcrumbList(options.breadcrumbs),
  ];
}

export function buildAuthorJsonLd(options: {
  author: LocalizedEditorialAuthor;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  return [
    {
      "@context": "https://schema.org",
      "@type": options.author.type === "organization" ? "Organization" : "Person",
      name: options.author.displayName,
      ...(options.author.type !== "organization" ? { jobTitle: options.author.professionalTitle } : {}),
      description: options.author.biography,
      image: canonicalAbsolute(options.author.photo.src),
      url: canonicalAbsolute(options.canonicalPath),
      knowsAbout: options.author.expertiseAreas,
    },
    breadcrumbList(options.breadcrumbs),
  ];
}
