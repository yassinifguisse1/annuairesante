import { buildCanonicalUrl } from "@annuaire-sante/seo/canonical";
import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import { countryConfig } from "../config/country.ts";
import type { PublicProduct } from "../convex/publicDirectory/validators.ts";
import { getSiteOrigin } from "../routing/site.ts";

/** UN/CEFACT codes for the rental period. */
const PERIOD_UNIT_CODES = { day: "DAY", week: "WEE", month: "MON" } as const;

/** Offers appear only with a price the Company published. */
export function buildProductJsonLd(options: {
  product: PublicProduct;
  name: string;
  companyName: string;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  const { product, name } = options;
  const absoluteUrl = (path: `/${string}`) => buildCanonicalUrl({ origin: getSiteOrigin(), path });
  const url = absoluteUrl(options.canonicalPath);
  const seller = { "@type": "Organization", name: options.companyName };
  const priceCurrency = countryConfig.currency;
  const offers = [
    ...(product.salePrice === null
      ? []
      : [{ "@type": "Offer", url, price: product.salePrice, priceCurrency, seller }]),
    ...(product.rentalPrice === null
      ? []
      : [
          {
            "@type": "Offer",
            url,
            businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: product.rentalPrice,
              priceCurrency,
              unitCode: PERIOD_UNIT_CODES[product.rentalPeriod ?? "month"],
            },
            seller,
          },
        ]),
  ];
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name,
      url,
      ...(product.typeName ? { category: product.typeName } : {}),
      ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
      ...(product.description ? { description: product.description } : {}),
      ...(product.images.length > 0 ? { image: product.images.map((image) => image.url) } : {}),
      ...(offers.length > 0 ? { offers } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: options.breadcrumbs.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: absoluteUrl(item.path),
      })),
    },
  ];
}
