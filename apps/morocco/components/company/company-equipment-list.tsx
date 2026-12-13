import { useTranslations } from "next-intl";

import { OfferBadge, ProductCard, type ProductCardData } from "@/components/company/product-card";
import { pathnames } from "@/routing/pathnames";

/** The Company's products, on the public page and its private preview. */
export function CompanyEquipmentList({
  equipment,
  companySlug,
}: {
  equipment: readonly ProductCardData[];
  /** Links each card to its public page; left out of the private preview. */
  companySlug?: string;
}) {
  const t = useTranslations("companyProfile");
  const saleCount = equipment.filter((item) => item.offersSale).length;
  const rentalCount = equipment.filter((item) => item.offersRental).length;

  return (
    <>
      {saleCount > 0 || rentalCount > 0 ? (
        <p className="m-0 mb-4 flex flex-wrap gap-2">
          {saleCount > 0 ? (
            <OfferBadge kind="sale" label={t("saleCount", { count: saleCount })} />
          ) : null}
          {rentalCount > 0 ? (
            <OfferBadge kind="rental" label={t("rentalCount", { count: rentalCount })} />
          ) : null}
        </p>
      ) : null}
      <ul className="m-0 grid list-none gap-4 p-0 min-[640px]:grid-cols-2 min-[1280px]:grid-cols-3">
        {equipment.map((item) => (
          <li className="min-w-0" key={item.productSlug}>
            <ProductCard
              href={
                companySlug ? pathnames.companyProduct(companySlug, item.productSlug) : undefined
              }
              product={item}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
