import { buildCanonicalUrl } from "@annuaire-sante/seo/canonical";
import type {
  BreadcrumbItem,
  IndexabilityStatus,
  PublicEntityType,
  SeoDocument,
} from "@annuaire-sante/seo/contracts";
import {
  robotsForIndexability,
  robotsForSearchOrFilters,
} from "@annuaire-sante/seo/robots";

import { createRoutes } from "@/routing/routes";
import { getSiteOrigin } from "@/routing/site";
import { buildHreflang } from "@/seo/hreflang";
import { getSeoCopy } from "@/seo/messages";

export type MetadataInput = {
  readonly locale: string;
  readonly title: string;
  readonly description: string;
  readonly path: `/${string}`;
  readonly breadcrumbs: readonly BreadcrumbItem[];
  readonly entityType: PublicEntityType;
  readonly indexability?: IndexabilityStatus;
  readonly openGraphType?: SeoDocument["openGraphType"];
  readonly treatAsSearch?: boolean;
  readonly hreflangLocales?: readonly string[];
};

export function createSeoDocument(input: MetadataInput): SeoDocument {
  const robots = input.treatAsSearch
    ? robotsForSearchOrFilters()
    : robotsForIndexability(input.indexability ?? "noindex");

  return {
    title: input.title,
    description: input.description,
    canonicalPath: input.path,
    robots,
    openGraphType: input.openGraphType ?? "website",
    hreflang: buildHreflang(input.path, input.hreflangLocales),
    breadcrumbs: input.breadcrumbs,
    structuredData: {
      entityType: input.entityType,
      breadcrumbs: input.breadcrumbs,
    },
  };
}

export function canonicalAbsolute(path: string): string {
  return buildCanonicalUrl({
    origin: getSiteOrigin(),
    path,
  });
}

export function homeCrumbs(locale: string): BreadcrumbItem {
  return {
    name: getSeoCopy(locale).homeCrumb,
    path: createRoutes(locale).home(),
  };
}
