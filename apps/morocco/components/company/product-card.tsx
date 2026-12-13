import { CalendarClock, CircleCheck, Package, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { countryConfig } from "@/config/country";
import type { PublicProductCard } from "@/convex/publicDirectory/validators";
import { formatCurrency } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { isLoopbackImageUrl } from "@/lib/convex-image-host";
import { cn } from "@/lib/utils";

/** What a product card shows; public queries and the workspace both provide it. */
export type ProductCardData = Omit<PublicProductCard, "key" | "slug">;

/** Sale and rental get distinct colors and icons so they read at a glance. */
export function OfferBadge({ kind, label }: { kind: "sale" | "rental"; label: string }) {
  const Icon = kind === "sale" ? ShoppingBag : CalendarClock;
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold text-white",
        kind === "sale" ? "bg-[#087f78]" : "bg-[#3f4fa0]",
      )}
    >
      <Icon aria-hidden="true" size={13} strokeWidth={2.25} />
      {label}
    </span>
  );
}

export function ProductOfferBadges({
  product,
}: {
  product: Pick<ProductCardData, "offersSale" | "offersRental">;
}) {
  const t = useTranslations("companyProfile");
  if (!product.offersSale && !product.offersRental) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {product.offersSale ? <OfferBadge kind="sale" label={t("sale")} /> : null}
      {product.offersRental ? <OfferBadge kind="rental" label={t("rental")} /> : null}
    </div>
  );
}

export function ProductServices({
  product,
}: {
  product: Pick<ProductCardData, "offersDelivery" | "offersInstallation" | "offersMaintenance">;
}) {
  const t = useTranslations("companyProfile");
  const services = [
    product.offersDelivery ? t("delivery") : null,
    product.offersInstallation ? t("installation") : null,
    product.offersMaintenance ? t("maintenance") : null,
  ].filter((value): value is string => value !== null);
  if (services.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[0.82rem] text-[#3b5559]">
      {services.map((service) => (
        <li className="flex items-center gap-1" key={service}>
          <CircleCheck aria-hidden="true" className="text-[#087f78]" size={14} strokeWidth={2} />
          {service}
        </li>
      ))}
    </ul>
  );
}

/** Prices in the country currency; round amounts drop the decimals. */
export function useProductPrices(
  product: Pick<ProductCardData, "salePrice" | "rentalPrice" | "rentalPeriod">,
) {
  const t = useTranslations("companyProfile.product");
  const locale = useLocale();
  const format = (price: number) =>
    formatCurrency(
      price,
      locale,
      countryConfig.currency,
      Number.isInteger(price) ? { maximumFractionDigits: 0 } : undefined,
    );
  return {
    sale: product.salePrice === null ? null : format(product.salePrice),
    rental:
      product.rentalPrice === null
        ? null
        : t(`pricePer.${product.rentalPeriod ?? "month"}`, { price: format(product.rentalPrice) }),
    onRequest: t("priceOnRequest"),
  };
}

function ProductCardPrice({ product }: { product: ProductCardData }) {
  const prices = useProductPrices(product);
  if (!product.offersSale && !product.offersRental) return null;
  const known = [prices.sale, prices.rental].filter((price) => price !== null);
  return known.length > 0 ? (
    <p className="m-0 flex flex-wrap items-baseline gap-x-3 font-semibold text-[#171d1f]">
      {known.map((price) => (
        <bdi key={price}>{price}</bdi>
      ))}
    </p>
  ) : (
    <p className="m-0 text-sm text-[#567176]">{prices.onRequest}</p>
  );
}

export function ProductPhoto({
  image,
  alt,
  sizes,
  preload = false,
}: {
  image: { url: string } | null;
  alt: string;
  sizes: string;
  preload?: boolean;
}) {
  const t = useTranslations("companyProfile.product");
  if (image === null) {
    return (
      <span className="grid size-full place-items-center bg-[linear-gradient(160deg,#eef7f4_0%,#dcebe7_100%)] text-[#5d8a86]">
        <span className="grid justify-items-center gap-1.5 text-xs font-semibold">
          <Package aria-hidden="true" size={34} strokeWidth={1.4} />
          {t("noPhoto")}
        </span>
      </span>
    );
  }
  return (
    <Image
      alt={alt}
      className="object-contain"
      fill
      preload={preload}
      sizes={sizes}
      src={image.url}
      unoptimized={isLoopbackImageUrl(image.url)}
    />
  );
}

/** One piece of equipment as a product. The whole card opens `href` when it has one. */
export function ProductCard({
  product,
  href,
  company,
  footer,
}: {
  product: ProductCardData;
  href?: string | undefined;
  /** Shown when the card is outside its Company's own page. */
  company?: string | undefined;
  footer?: ReactNode;
}) {
  const t = useTranslations("companyProfile.product");
  return (
    <article
      className={cn(
        "relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.1)] transition-shadow duration-150 motion-reduce:transition-none",
        href &&
          "hover:shadow-[0_0_0_1px_rgba(8,127,120,0.45),0_14px_28px_-18px_rgba(20,45,50,0.35)] has-[h3_a:focus-visible]:outline-3 has-[h3_a:focus-visible]:outline-offset-2 has-[h3_a:focus-visible]:outline-[#087f7875]",
      )}
    >
      <div className="relative aspect-[4/3] w-full bg-[#f6f9f8]">
        <ProductPhoto
          alt=""
          image={product.image}
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 92vw"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="min-w-0">
          {product.name !== product.typeName && product.typeName ? (
            <p className="m-0 text-xs font-semibold text-[#087f78]">{product.typeName}</p>
          ) : null}
          <h3 className="m-0 font-semibold leading-6 text-[#171d1f] [overflow-wrap:anywhere]">
            {href ? (
              <Link
                className="text-inherit no-underline outline-none after:absolute after:inset-0"
                href={href}
              >
                <bdi>{product.name}</bdi>
              </Link>
            ) : (
              <bdi>{product.name}</bdi>
            )}
          </h3>
          {product.brand ? (
            <p className="m-0 text-sm text-[#567176] [overflow-wrap:anywhere]">
              <bdi>{product.brand}</bdi>
            </p>
          ) : null}
        </div>
        <ProductCardPrice product={product} />
        <ProductOfferBadges product={product} />
        <ProductServices product={product} />
        {company ? (
          <p className="m-0 text-sm text-[#3b5559] [overflow-wrap:anywhere]">
            {t("offeredBy")} <bdi className="font-semibold">{company}</bdi>
          </p>
        ) : null}
        {href && !footer ? (
          <span aria-hidden="true" className="mt-auto pt-1 text-sm font-bold text-[#09645f]">
            {t("details")}
          </span>
        ) : null}
        {footer ? (
          <div className="mt-auto border-t border-[#e3ebe9] pt-3">{footer}</div>
        ) : null}
      </div>
    </article>
  );
}
