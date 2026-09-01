/** Framework-neutral input for future country-owned metadata composition. */
export interface PageIdentity {
  readonly canonicalPath: `/${string}` | "/";
  readonly description: string;
  readonly title: string;
}

export type IndexabilityStatus =
  | "draft"
  | "noindex"
  | "indexable"
  | "archived";

export type PublicEntityType =
  | "professional"
  | "specialty"
  | "company"
  | "equipment"
  | "home-care-service"
  | "city"
  | "guide"
  | "author"
  | "search"
  | "hub";

export type RobotsDirective = {
  readonly index: boolean;
  readonly follow: boolean;
};

export type BreadcrumbItem = {
  readonly name: string;
  readonly path: `/${string}`;
};

export type AlternateLocale = {
  readonly locale: string;
  readonly path: `/${string}`;
};

export type StructuredDataHook = {
  readonly entityType: PublicEntityType;
  readonly breadcrumbs: readonly BreadcrumbItem[];
};

export type SeoDocument = PageIdentity & {
  readonly robots: RobotsDirective;
  readonly openGraphType: "website" | "article" | "profile";
  readonly hreflang: readonly AlternateLocale[];
  readonly breadcrumbs: readonly BreadcrumbItem[];
  readonly structuredData: StructuredDataHook;
};

export type SlugRedirect = {
  readonly entityType: PublicEntityType;
  readonly fromSlug: string;
  readonly toSlug: string;
};

export type PublicEntityRef = {
  readonly entityType: PublicEntityType;
  readonly slug: string;
  readonly indexability: IndexabilityStatus;
};
