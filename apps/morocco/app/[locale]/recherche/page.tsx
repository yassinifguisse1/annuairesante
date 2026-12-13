import { ArrowUpRight, Info } from "lucide-react";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { HeroSearch } from "@/components/home/hero-search";
import { SearchResultsSkeleton } from "@/components/loading/public-skeletons";
import {
  PublicCompanyResults,
  PublicProductResults,
  PublicProfessionalResults,
} from "@/components/public-directory/public-directory-results";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import {
  directoryForSearch,
  resolveHomeSearch,
  type HomeSearchIntent,
} from "@/domain/home-search";
import type { AppLocale } from "@/i18n/locales";
import {
  getPublicDirectoryCatalogs,
  getPublishedCompanyCards,
  getPublishedProfessionalCards,
  searchPublishedProducts,
} from "@/lib/public-directory";
import {
  serializePublicCompanyDirectoryParams,
  serializePublicProfessionalDirectoryParams,
} from "@/routing/filters";
import { requirePublishedLocale } from "@/routing/resolve";
import { createRoutes, withSearchParams } from "@/routing/routes";
import { buildSearchMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

function findProducts(intent: HomeSearchIntent, locale: AppLocale) {
  return intent.products
    ? searchPublishedProducts(
        intent.products.searchText,
        intent.products.physicalCitySlug,
        locale,
      )
    : null;
}

/** Each group shows a short preview; "see all" opens the full directory. */
const PREVIEW_SIZE = 6;

type SearchPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  params,
}: SearchPageProps): Promise<Metadata> {
  const locale = requirePublishedLocale((await params).locale);
  return toNextMetadata(buildSearchMetadata(locale));
}

export default async function SearchPage({
  params,
  searchParams,
}: SearchPageProps) {
  const locale = requirePublishedLocale((await params).locale) as AppLocale;
  setRequestLocale(locale);
  const query = await searchParams;
  const catalogs = await getPublicDirectoryCatalogs(locale);
  const intent = resolveHomeSearch(
    {
      q: single(query.q),
      where: single(query.ou),
      city: single(query.city),
      type: single(query.type),
    },
    catalogs,
  );

  const routes = createRoutes(locale);
  const professionalsHref = withSearchParams(
    routes.professionalsHub() as `/${string}`,
    serializePublicProfessionalDirectoryParams({
      filters: intent.professionals,
    }),
  );
  const companiesHref = withSearchParams(
    routes.companiesHub() as `/${string}`,
    serializePublicCompanyDirectoryParams({ filters: intent.companies }),
  );

  // A single type goes straight to its directory, with filters to refine.
  // Products are only awaited here when they can keep the visitor on this page.
  const hasProducts =
    directoryForSearch(intent, false) === "companies" &&
    ((await findProducts(intent, locale))?.items.length ?? 0) > 0;
  const directory = directoryForSearch(intent, hasProducts);
  if (directory === "professionals") redirect(professionalsHref as Route);
  if (directory === "companies") redirect(companiesHref as Route);

  const document = buildSearchMetadata(locale);
  return (
    <main
      className="px-[clamp(0.75rem,2vw,1.8rem)] pb-16"
      id="contenu-principal"
    >
      <div className="mx-auto max-w-[1500px]">
        <Breadcrumbs items={document.breadcrumbs} />
        <Suspense fallback={<SearchResultsSkeleton />}>
          <SearchResults
            companiesHref={companiesHref}
            intent={intent}
            locale={locale}
            professionalsHref={professionalsHref}
          />
        </Suspense>
      </div>
    </main>
  );
}

async function SearchResults({
  intent,
  locale,
  professionalsHref,
  companiesHref,
}: {
  intent: HomeSearchIntent;
  locale: AppLocale;
  professionalsHref: string;
  companiesHref: string;
}) {
  const routes = createRoutes(locale);
  const [t, professionals, companies, products] = await Promise.all([
    getTranslations("searchResults"),
    intent.type === "tous" || intent.type === "professionnels"
      ? getPublishedProfessionalCards({
          locale,
          filters: intent.professionals,
          pageSize: PREVIEW_SIZE,
        })
      : null,
    intent.type !== "professionnels"
      ? getPublishedCompanyCards({
          locale,
          filters: intent.companies,
          pageSize: PREVIEW_SIZE,
        })
      : null,
    findProducts(intent, locale),
  ]);
  const foundProducts = products !== null && products.items.length > 0;
  // Once products answer the search, a group without results would only
  // repeat "nothing found" around them.
  const showGroup = (group: { items: readonly unknown[] }) =>
    group.items.length > 0 || !foundProducts;

  const subject = intent.text ?? t("everything");
  const place = intent.city?.name ?? null;

  return (
    <>
      <header className="mt-5 rounded-[2rem] bg-[linear-gradient(150deg,#f1f8f6_0%,#f7faf8_45%,#fdf6ee_100%)] px-[clamp(1.1rem,4vw,3rem)] py-[clamp(1.5rem,3.5vw,2.75rem)] shadow-[0_0_0_1px_rgba(20,45,50,0.06)]">
        <h1 className="max-w-[30ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.1] font-semibold tracking-[-0.04em] text-[#11201f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {place
            ? t("titleWithCity", { subject, city: place })
            : t("title", { subject })}
        </h1>
        {intent.unknownCity && intent.where ? (
          <p className="mt-3 flex items-start gap-2 text-[0.9rem] text-[#7a5410]">
            <Info
              aria-hidden="true"
              className="mt-0.5 shrink-0"
              size={16}
              strokeWidth={2}
            />
            {t("unknownCity", { city: intent.where })}
          </p>
        ) : null}
        <div className="max-w-[56rem]">
          <HeroSearch
            defaults={{
              q: intent.text ?? "",
              where: intent.city?.name ?? intent.where ?? "",
              type: intent.type,
            }}
            showPopular={false}
          />
        </div>
      </header>

      {professionals && showGroup(professionals) ? (
        <ResultGroup
          href={professionalsHref}
          seeAll={t("seeAllProfessionals")}
          title={t("professionals")}
        >
          <PublicProfessionalResults
            filters={intent.professionals}
            path={routes.professionalsHub() as `/${string}`}
            result={professionals}
          />
        </ResultGroup>
      ) : null}

      {foundProducts ? (
        <ResultGroup title={t("products")}>
          <PublicProductResults result={products} />
        </ResultGroup>
      ) : null}

      {companies && showGroup(companies) ? (
        <ResultGroup
          href={companiesHref}
          seeAll={t("seeAllCompanies")}
          title={t("companies")}
        >
          <PublicCompanyResults
            filters={intent.companies}
            path={routes.companiesHub() as `/${string}`}
            result={companies}
          />
        </ResultGroup>
      ) : null}
    </>
  );
}

function ResultGroup({
  title,
  seeAll,
  href,
  children,
}: {
  title: string;
  /** The full directory behind the preview, when the group has one. */
  seeAll?: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10" aria-label={title}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.45rem] font-semibold tracking-[-0.03em] text-[#11201f]">
          {title}
        </h2>
        {href ? (
          <a
            className="inline-flex items-center gap-1 text-[0.9rem] font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            href={href}
          >
            {seeAll}
            <ArrowUpRight
              aria-hidden="true"
              className="rtl:-scale-x-100"
              size={15}
              strokeWidth={2}
            />
          </a>
        ) : null}
      </div>
      {children}
    </section>
  );
}
