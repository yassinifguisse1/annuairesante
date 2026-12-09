import { BookOpen, Search } from "lucide-react";

import { GuideFeaturedCard } from "@/components/editorial/guide-featured-card";
import { GuidesPagination } from "@/components/editorial/guides-pagination";
import { GuideCard } from "@/components/home/guide-card";
import { AppPageLink } from "@/components/routing/app-page-link";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type {
  LocalizedEditorialCategory,
  LocalizedGuideArticle,
  GuidesQueryResult,
} from "@/domain/editorial";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";
import { createRoutes } from "@/routing/routes";
import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

export type GuidesHubLabels = {
  eyebrow: string;
  title: string;
  description: string;
  featured: string;
  latest: string;
  latestDescription: string;
  allCategories: string;
  categoryNavigation: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchAction: string;
  clearFilters: string;
  resultCount: string;
  emptyTitle: string;
  emptyDescription: string;
  readGuide: string;
  readingTime: string;
  pagination: { navigation: string; previous: string; next: string };
};

export function GuidesHub({
  locale,
  breadcrumbs,
  categories,
  featured,
  result,
  selectedCategory,
  query,
  labels,
}: {
  locale: AppLocale;
  breadcrumbs: readonly BreadcrumbItem[];
  categories: readonly LocalizedEditorialCategory[];
  featured?: LocalizedGuideArticle;
  result: GuidesQueryResult;
  selectedCategory?: string;
  query?: string;
  labels: GuidesHubLabels;
}) {
  const routes = createRoutes(locale);
  const cardCopy = { readGuideLabel: labels.readGuide };
  const categoryHref = (category?: string) => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    const suffix = params.toString();
    return suffix ? `${routes.guidesHub()}?${suffix}` : routes.guidesHub();
  };

  return (
    <main id="contenu-principal">
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)]">
        <div className="relative mx-auto max-w-[1800px] overflow-hidden rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4.5vw,4.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-36 -right-20 size-[30rem] rounded-full border border-white/75 bg-white/20"
          />
          <div className="relative max-w-[70rem]">
            <Breadcrumbs items={breadcrumbs} />
            <p className="mt-7 flex items-center gap-2 text-xs font-extrabold tracking-[0.04em] text-[#09645f]">
              <BookOpen aria-hidden="true" size={16} />
              {labels.eyebrow}
            </p>
            <h1 className="mt-3 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.15rem,5vw,4.35rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [text-wrap:balance]">
              {labels.title}
            </h1>
            <p className="mt-5 max-w-[54rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
              {labels.description}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1500px] gap-[clamp(2.5rem,6vw,5rem)] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.25rem,5vw,4.5rem)]">
        {featured && !selectedCategory && !query ? (
          <GuideFeaturedCard
            article={featured}
            labels={{
              featured: labels.featured,
              read: labels.readGuide,
              minutes: labels.readingTime,
            }}
          />
        ) : null}

        <section aria-labelledby="latest-guides-heading" className="grid gap-6">
          <header className="grid gap-3 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[900px]:items-end">
            <div>
              <h2
                className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.65rem,3vw,2.55rem)] font-semibold tracking-[-0.05em] text-[#171d1f]"
                id="latest-guides-heading"
              >
                {labels.latest}
              </h2>
              <p className="mt-2 max-w-[48rem] text-sm leading-6 text-[#567176] min-[640px]:text-base">
                {labels.latestDescription}
              </p>
            </div>
            <form
              action={routes.guidesHub()}
              className="flex min-w-0 gap-2"
              method="get"
              role="search"
            >
              {selectedCategory ? (
                <input name="category" type="hidden" value={selectedCategory} />
              ) : null}
              <label className="sr-only" htmlFor="guides-search">
                {labels.searchLabel}
              </label>
              <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-[#142d3224] bg-white px-4 focus-within:border-[#087f78] focus-within:ring-3 focus-within:ring-[#087f7820] min-[900px]:w-80">
                <Search
                  aria-hidden="true"
                  className="shrink-0 text-[#087f78]"
                  size={18}
                />
                <input
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-sm text-[#142d32] outline-none placeholder:text-[#789095]"
                  defaultValue={query}
                  id="guides-search"
                  name="q"
                  placeholder={labels.searchPlaceholder}
                  type="search"
                />
              </div>
              <button
                className="min-h-11 touch-manipulation rounded-full bg-[#087f78] px-5 text-sm font-bold text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                type="submit"
              >
                {labels.searchAction}
              </button>
            </form>
          </header>

          <nav
            aria-label={labels.categoryNavigation}
            className="-mx-1 overflow-x-auto px-1 pb-1"
          >
            <ul className="flex min-w-max list-none gap-2 p-0">
              <li>
                <AppPageLink
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold no-underline transition-colors focus-visible:outline-3 focus-visible:outline-[#087f7875] ${selectedCategory ? "border-[#142d3220] bg-white text-[#29464b] hover:border-[#087f7859]" : "border-[#087f78] bg-[#087f78] text-white"}`}
                  href={categoryHref()}
                >
                  {labels.allCategories}
                </AppPageLink>
              </li>
              {categories.map((category) => (
                <li key={category.id}>
                  <AppPageLink
                    className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold no-underline transition-colors focus-visible:outline-3 focus-visible:outline-[#087f7875] ${selectedCategory === category.slug ? "border-[#087f78] bg-[#087f78] text-white" : "border-[#142d3220] bg-white text-[#29464b] hover:border-[#087f7859] hover:text-[#09645f]"}`}
                    href={categoryHref(category.slug)}
                  >
                    {category.name}
                  </AppPageLink>
                </li>
              ))}
            </ul>
          </nav>

          <p aria-live="polite" className="text-sm font-bold text-[#567176]">
            {labels.resultCount.replace("{count}", String(result.total))}
          </p>

          {result.items.length > 0 ? (
            <ul
              aria-label={labels.latest}
              className="grid list-none gap-5 p-0 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3"
            >
              {result.items.map((article) => (
                <li className="min-w-0" key={article.id}>
                  <GuideCard
                    copy={cardCopy}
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
          ) : (
            <div className="rounded-3xl border border-dashed border-[#142d3230] bg-[#f7faf9] p-8 text-center">
              <h3 className="text-lg font-bold text-[#171d1f]">
                {labels.emptyTitle}
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#567176]">
                {labels.emptyDescription}
              </p>
              <AppPageLink
                className="mt-5 inline-flex min-h-11 items-center rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                href={routes.guidesHub()}
              >
                {labels.clearFilters}
              </AppPageLink>
            </div>
          )}

          <GuidesPagination
            path={routes.guidesHub()}
            pageInfo={result.pageInfo}
            {...(selectedCategory ? { category: selectedCategory } : {})}
            {...(query ? { query } : {})}
            labels={labels.pagination}
          />
        </section>
      </div>
    </main>
  );
}
