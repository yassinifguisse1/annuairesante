import type { AppLocale } from "../i18n/locales.ts";

export const ARTICLE_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "published",
  "rejected",
  "archived",
] as const;

export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export type EditorialImage = {
  readonly src: string;
  readonly alt: string;
};

export type ArticleBodyBlock =
  | {
      readonly type: "heading";
      readonly level: 2 | 3;
      readonly id: string;
      readonly text: string;
    }
  | { readonly type: "paragraph"; readonly text: string }
  | {
      readonly type: "list";
      readonly style: "ordered" | "unordered";
      readonly items: readonly string[];
    }
  | { readonly type: "callout"; readonly title: string; readonly text: string }
  | {
      readonly type: "quote";
      readonly text: string;
      readonly attribution?: string;
    }
  | {
      readonly type: "table";
      readonly caption: string;
      readonly columns: readonly string[];
      readonly rows: readonly (readonly string[])[];
    };

export type ArticleSource = {
  readonly title: string;
  readonly organization: string;
  readonly url: string;
  readonly publicationDate?: string;
};

export type RelatedEntityLink = {
  readonly id: string;
  readonly kind:
    | "equipment"
    | "equipment-city"
    | "home-care-service"
    | "specialty"
    | "specialty-city"
    | "home-care-service-city"
    | "professional"
    | "company"
    | "city";
  readonly primarySlug: string;
  readonly citySlug?: string;
};

export type LocalizedArticleContent = {
  readonly title: string;
  readonly excerpt: string;
  readonly introduction: string;
  readonly body: readonly ArticleBodyBlock[];
  readonly image: EditorialImage;
  readonly relatedEntityLabels: Readonly<Record<string, string>>;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly sources?: readonly ArticleSource[];
};

/**
 * French and Arabic editorial copy is required. English remains optional until
 * an approved translation exists — do not invent article bodies.
 */
export type ReviewedLocaleCopy<T> = {
  readonly fr: T;
  readonly ar: T;
  readonly en?: T;
};

export type GuideArticle = {
  readonly id: string;
  readonly slug: string;
  readonly status: ArticleStatus;
  readonly categoryId: string;
  readonly authorId: string;
  readonly publishedAt?: string;
  readonly updatedAt: string;
  readonly readingTimeMinutes: number;
  readonly featured: boolean;
  readonly relatedArticleIds: readonly string[];
  readonly relatedEntityLinks: readonly RelatedEntityLink[];
  readonly translations: ReviewedLocaleCopy<LocalizedArticleContent>;
};

export type LocalizedEditorialCategory = {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
};

export type EditorialCategory = {
  readonly id: string;
  readonly slug: string;
  readonly translations: Readonly<Record<AppLocale, { readonly name: string }>>;
};

export type LocalizedAuthorContent = {
  readonly professionalTitle: string;
  readonly biography: string;
  readonly expertiseAreas: readonly string[];
  readonly photoAlt: string;
};

export type EditorialAuthor = {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly photo: { readonly src: string };
  readonly type?: "person" | "organization";
  readonly linkedProfessionalSlug?: string;
  readonly linkedCompanySlug?: string;
  readonly linkedProfessionalId?: string;
  readonly linkedCompanyId?: string;
  readonly verifiedAuthorStatus?: "verified";
  readonly translations: ReviewedLocaleCopy<LocalizedAuthorContent>;
};

export type LocalizedGuideArticle = Omit<GuideArticle, "translations"> &
  LocalizedArticleContent & {
    readonly category: LocalizedEditorialCategory;
    readonly role?: "pillar" | "cluster" | "standalone";
    readonly searchVisibility?: "index" | "noindex";
    readonly editorialReviewedAt?: string;
  };

export type LocalizedEditorialAuthor = Omit<EditorialAuthor, "translations"> &
  LocalizedAuthorContent;

export type GuidesQuery = {
  readonly locale: AppLocale;
  readonly category?: string;
  readonly query?: string;
  readonly cursor?: string;
  readonly limit: number;
  readonly excludeFeatured?: boolean;
};

export type GuidesPageInfo = {
  readonly cursor: string | null;
  readonly nextCursor: string | null;
  readonly previousCursor: string | null;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
};

export type GuidesQueryResult = {
  readonly items: readonly LocalizedGuideArticle[];
  readonly total: number;
  readonly pageInfo: GuidesPageInfo;
};
