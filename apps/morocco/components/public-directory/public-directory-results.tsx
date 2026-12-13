import { ArrowRight, SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ProductCard } from "@/components/company/product-card";
import {
  PublicCompanyCardView,
  PublicProfessionalCardView,
  type PublicProviderCardCopy,
} from "@/components/public-directory/public-provider-cards";
import { AppPageLink } from "@/components/routing/app-page-link";
import type { PublicProductSearch } from "@/convex/publicDirectory/validators";
import type {
  PublicCompanyDirectoryFilters,
  PublicCompanyDirectoryPage,
  PublicProfessionalDirectoryFilters,
  PublicProfessionalDirectoryPage,
} from "@/domain/public-directory";
import {
  serializePublicCompanyDirectoryParams,
  serializePublicProfessionalDirectoryParams,
} from "@/routing/filters";
import { pathnames } from "@/routing/pathnames";
import { withSearchParams } from "@/routing/routes";

export async function getPublicProviderCardCopy(): Promise<PublicProviderCardCopy> {
  const [common, company] = await Promise.all([
    getTranslations("publicDirectory"),
    getTranslations("companyDirectory.results"),
  ]);
  return {
    verified: common("verified"),
    viewProfile: common("viewProfile"),
    physicalLocation: common("physicalLocation"),
    serviceAreas: common("serviceAreas"),
    services: common("services"),
    equipment: common("equipment"),
    capabilities: {
      sale: company("capabilities.sale"),
      rental: company("capabilities.rental"),
      delivery: company("capabilities.delivery"),
      installation: company("capabilities.installation"),
      maintenance: company("capabilities.maintenance"),
    },
  };
}

function EmptyState({
  resetHref,
  title,
  description,
  resetLabel,
}: {
  resetHref: string;
  title: string;
  description: string;
  resetLabel: string;
}) {
  return (
    <div className="grid min-h-72 place-items-center rounded-[1.25rem] border border-dashed border-[#142d3230] bg-white p-8 text-center">
      <div className="grid max-w-md justify-items-center">
        <span
          className="grid size-14 place-items-center rounded-2xl bg-[#eefaf7] text-[#087f78]"
          aria-hidden="true"
        >
          <SearchX size={24} />
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[#171d1f]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#567176]">{description}</p>
        <AppPageLink
          className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[#142d32] px-5 text-sm font-bold text-white no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={resetHref}
        >
          {resetLabel}
        </AppPageLink>
      </div>
    </div>
  );
}

function NextPageLink({ href, label }: { href: string; label: string }) {
  return (
    <nav className="flex justify-end" aria-label={label}>
      <AppPageLink
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#142d32] px-5 text-sm font-bold text-white no-underline hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href={href}
      >
        {label}
        <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={17} />
      </AppPageLink>
    </nav>
  );
}

export async function PublicProfessionalResults({
  path,
  filters,
  result,
  emptyAction,
}: {
  path: Parameters<typeof withSearchParams>[0];
  filters: PublicProfessionalDirectoryFilters;
  result: PublicProfessionalDirectoryPage;
  /** Replaces "clear filters" when there is nothing to clear. */
  emptyAction?: { href: string; label: string } | undefined;
}) {
  const [t, copy] = await Promise.all([
    getTranslations("professionalDirectory"),
    getPublicProviderCardCopy(),
  ]);
  const nextHref = withSearchParams(
    path,
    serializePublicProfessionalDirectoryParams({
      filters,
      cursor: result.continueCursor,
    }),
  );

  return (
    <div className="@container grid gap-5">
      <p className="text-sm font-bold text-[#142d32]" aria-live="polite">
        {t("results.count", { count: result.items.length })}
      </p>
      {result.items.length > 0 ? (
        <ul
          className="grid list-none gap-4 p-0 @[36rem]:grid-cols-2 @[62rem]:grid-cols-3"
          role="list"
        >
          {result.items.map((professional) => (
            <li className="min-w-0" key={professional.slug}>
              <PublicProfessionalCardView
                copy={copy}
                professional={professional}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          description={t("results.emptyDescription")}
          resetHref={emptyAction?.href ?? path}
          resetLabel={emptyAction?.label ?? t("results.removeFilters")}
          title={t("results.emptyTitle")}
        />
      )}
      {!result.isDone ? (
        <NextPageLink href={nextHref} label={t("pagination.next")} />
      ) : null}
    </div>
  );
}

/** Products of several companies; each card opens the product page and names its company. */
export async function PublicProductResults({
  result,
}: {
  result: PublicProductSearch;
}) {
  const t = await getTranslations("searchResults");
  const count = result.items.length;
  return (
    <div className="@container grid gap-5">
      <p className="text-sm font-bold text-[#142d32]" aria-live="polite">
        {result.hasMore ? t("productsMore", { count }) : t("productsCount", { count })}
      </p>
      <ul
        className="grid list-none gap-4 p-0 @[36rem]:grid-cols-2 @[62rem]:grid-cols-3"
        role="list"
      >
        {result.items.map((product) => (
          <li
            className="min-w-0"
            key={`${product.company.slug}/${product.productSlug}`}
          >
            <ProductCard
              company={product.company.displayName}
              href={pathnames.companyProduct(
                product.company.slug,
                product.productSlug,
              )}
              product={product}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export async function PublicCompanyResults({
  path,
  filters,
  result,
  emptyAction,
}: {
  path: Parameters<typeof withSearchParams>[0];
  filters: PublicCompanyDirectoryFilters;
  result: PublicCompanyDirectoryPage;
  /** Replaces "clear filters" when there is nothing to clear. */
  emptyAction?: { href: string; label: string } | undefined;
}) {
  const [t, copy] = await Promise.all([
    getTranslations("companyDirectory"),
    getPublicProviderCardCopy(),
  ]);
  const nextHref = withSearchParams(
    path,
    serializePublicCompanyDirectoryParams({
      filters,
      cursor: result.continueCursor,
    }),
  );

  return (
    <div className="@container grid gap-5">
      <p className="text-sm font-bold text-[#142d32]" aria-live="polite">
        {t("results.count", { count: result.items.length })}
      </p>
      {result.items.length > 0 ? (
        <ul
          className="grid list-none gap-4 p-0 @[36rem]:grid-cols-2 @[62rem]:grid-cols-3"
          role="list"
        >
          {result.items.map((company) => (
            <li className="min-w-0" key={company.slug}>
              <PublicCompanyCardView
                company={company}
                copy={copy}
                equipmentSlug={filters.equipmentTypeSlug}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          description={t("results.emptyDescription")}
          resetHref={emptyAction?.href ?? path}
          resetLabel={emptyAction?.label ?? t("results.removeFilters")}
          title={t("results.emptyTitle")}
        />
      )}
      {!result.isDone ? (
        <NextPageLink href={nextHref} label={t("pagination.next")} />
      ) : null}
    </div>
  );
}
