import { isValidSlug } from "@annuaire-sante/seo/slug";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { ProductPage } from "@/components/company/product-page";
import { getPublishedCompany, getPublishedProduct } from "@/lib/public-directory";
import { redirectCompanyIfNeeded, requireAppLocale } from "@/routing/resolve";
import { buildProductMetadata } from "@/seo/builders";
import { serializeJsonLd } from "@/seo/json-ld";
import { buildProductJsonLd } from "@/seo/product-json-ld";
import { toNextMetadata } from "@/seo/to-next-metadata";

export const dynamic = "force-dynamic";

type ProductRouteProps = {
  params: Promise<{ locale: string; slug: string; produit: string }>;
};

async function loadPage({ params }: ProductRouteProps) {
  const { locale: localeParam, slug, produit } = await params;
  const locale = requireAppLocale(localeParam);
  if (!isValidSlug(slug) || !isValidSlug(produit)) notFound();
  redirectCompanyIfNeeded(locale, slug);
  const [company, product] = await Promise.all([
    getPublishedCompany(slug, locale),
    getPublishedProduct(slug, produit, locale),
  ]);
  if (company === null || product === null) notFound();
  const name = product.name ?? product.slug ?? product.productSlug;
  const document = buildProductMetadata({
    locale,
    name,
    slug: product.productSlug,
    companyName: company.displayName,
    companySlug: company.slug,
    ...(product.description ? { description: product.description } : {}),
    indexability: product.hasOwnContent ? "indexable" : "noindex",
  });
  return { locale, company, product, name, document };
}

export async function generateMetadata(props: ProductRouteProps): Promise<Metadata> {
  const { document, product, name } = await loadPage(props);
  const metadata = toNextMetadata(document);
  const cover = product.images[0];
  return cover
    ? {
        ...metadata,
        openGraph: {
          ...metadata.openGraph,
          images: [{ url: cover.url, width: cover.width, height: cover.height, alt: name }],
        },
      }
    : metadata;
}

export default async function CompanyProductPage(props: ProductRouteProps) {
  const { locale, company, product, name, document } = await loadPage(props);
  setRequestLocale(locale);
  const jsonLd = buildProductJsonLd({
    product,
    name,
    companyName: company.displayName,
    canonicalPath: document.canonicalPath,
    breadcrumbs: document.breadcrumbs,
  });
  return (
    <main
      className="mx-auto max-w-[1500px] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id="contenu-principal"
    >
      <script
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        type="application/ld+json"
      />
      <ProductPage
        breadcrumbs={document.breadcrumbs}
        company={company}
        name={name}
        product={product}
      />
    </main>
  );
}
