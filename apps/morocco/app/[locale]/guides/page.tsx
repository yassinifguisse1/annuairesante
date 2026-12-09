import type { Metadata } from "next";
import { Suspense } from "react";
import { GuidesSkeleton } from "@/components/loading/public-skeletons";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  GuidesHub,
  type GuidesHubLabels,
} from "@/components/editorial/guides-hub";
import {
  getFeaturedArticle,
  listLocalizedCategories,
  queryPublishedGuides,
} from "@/lib/editorial";
import {
  hasGuidesFilters,
  parseGuidesParams,
  type GuideSearchParams,
} from "@/routing/editorial-query";
import { requireAppLocale } from "@/routing/resolve";
import { buildGuidesHubMetadata, withFilterRobots } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type GuidesHubPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<GuideSearchParams>;
};

export async function generateMetadata({
  params,
  searchParams,
}: GuidesHubPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const document = buildGuidesHubMetadata(locale);
  return toNextMetadata(
    hasGuidesFilters(await searchParams)
      ? withFilterRobots(document)
      : document,
  );
}

export default async function GuidesHubPage({
  params,
  searchParams,
}: GuidesHubPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const query = parseGuidesParams(await searchParams);
  const filtered = Boolean(query.category || query.query);
  return (
    <Suspense fallback={<GuidesSkeleton showFeatured={!filtered} />}>
      <GuidesHubContent filtered={filtered} locale={locale} query={query} />
    </Suspense>
  );
}

async function GuidesHubContent({ filtered, locale, query }: {
  filtered: boolean;
  locale: ReturnType<typeof requireAppLocale>;
  query: ReturnType<typeof parseGuidesParams>;
}) {
  const result = await queryPublishedGuides({
    locale,
    limit: 3,
    excludeFeatured: !filtered,
    ...(query.category ? { category: query.category } : {}),
    ...(query.query ? { query: query.query } : {}),
    ...(query.cursor ? { cursor: query.cursor } : {}),
  });
  const document = buildGuidesHubMetadata(locale);
  const [featured, categories] = await Promise.all([
    getFeaturedArticle(locale),
    listLocalizedCategories(locale),
  ]);
  const t = await getTranslations("editorial.hub");
  const labels: GuidesHubLabels = {
    eyebrow: t("eyebrow"),
    title: t("title"),
    description: t("description"),
    featured: t("featured"),
    latest: t("latest"),
    latestDescription: t("latestDescription"),
    allCategories: t("allCategories"),
    categoryNavigation: t("categoryNavigation"),
    searchLabel: t("searchLabel"),
    searchPlaceholder: t("searchPlaceholder"),
    searchAction: t("searchAction"),
    clearFilters: t("clearFilters"),
    resultCount: t("resultCount", { count: result.total }),
    emptyTitle: t("emptyTitle"),
    emptyDescription: t("emptyDescription"),
    readGuide: t("readGuide"),
    readingTime: t("readingTime", { count: "{count}" }),
    pagination: {
      navigation: t("pagination.navigation"),
      previous: t("pagination.previous"),
      next: t("pagination.next"),
    },
  };

  return (
    <GuidesHub
      breadcrumbs={document.breadcrumbs}
      categories={categories}
      labels={labels}
      locale={locale}
      result={result}
      {...(featured ? { featured } : {})}
      {...(query.category ? { selectedCategory: query.category } : {})}
      {...(query.query ? { query: query.query } : {})}
    />
  );
}
