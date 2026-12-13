import { CalendarClock, CircleCheck, Package, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";

type CompanyEquipment = {
  key: string;
  name: string | null;
  offersSale: boolean;
  offersRental: boolean;
  offersDelivery: boolean;
  offersInstallation: boolean;
  offersMaintenance: boolean;
};

/** Equipment with its capabilities, on the public page and its private preview. */
export function CompanyEquipmentList({
  equipment,
}: {
  equipment: readonly CompanyEquipment[];
}) {
  const t = useTranslations("companyProfile");
  const saleCount = equipment.filter((item) => item.offersSale).length;
  const rentalCount = equipment.filter((item) => item.offersRental).length;

  return (
    <>
      {saleCount > 0 || rentalCount > 0 ? (
        <p className="m-0 mb-4 flex flex-wrap gap-2">
          {saleCount > 0 ? (
            <OfferBadge
              kind="sale"
              label={t("saleCount", { count: saleCount })}
            />
          ) : null}
          {rentalCount > 0 ? (
            <OfferBadge
              kind="rental"
              label={t("rentalCount", { count: rentalCount })}
            />
          ) : null}
        </p>
      ) : null}
      <ul className="m-0 grid list-none gap-2.5 p-0 min-[640px]:grid-cols-2">
        {equipment.map((item) => {
          const services = [
            item.offersDelivery ? t("delivery") : null,
            item.offersInstallation ? t("installation") : null,
            item.offersMaintenance ? t("maintenance") : null,
          ].filter((value): value is string => value !== null);
          return (
            <li
              className="flex min-w-0 flex-col gap-3 rounded-2xl bg-[#f5f9f8] p-4 shadow-[inset_0_0_0_1px_rgba(20,45,50,0.04)]"
              key={item.key}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#087f78] shadow-[0_0_0_1px_rgba(20,45,50,0.06)]">
                  <Package
                    aria-hidden="true"
                    size={18}
                    strokeWidth={1.75}
                  />
                </span>
                <p className="m-0 min-w-0 pt-2 font-semibold leading-6 text-[#171d1f] [overflow-wrap:anywhere]">
                  {item.name}
                </p>
              </div>
              {item.offersSale || item.offersRental ? (
                <div className="flex flex-wrap gap-1.5">
                  {item.offersSale ? (
                    <OfferBadge kind="sale" label={t("sale")} />
                  ) : null}
                  {item.offersRental ? (
                    <OfferBadge kind="rental" label={t("rental")} />
                  ) : null}
                </div>
              ) : null}
              {services.length > 0 ? (
                <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[0.82rem] text-[#3b5559]">
                  {services.map((service) => (
                    <li
                      className="flex items-center gap-1"
                      key={service}
                    >
                      <CircleCheck
                        aria-hidden="true"
                        className="text-[#087f78]"
                        size={14}
                        strokeWidth={2}
                      />
                      {service}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Sale and rental get distinct colors and icons so they read at a glance. */
function OfferBadge({
  kind,
  label,
}: {
  kind: "sale" | "rental";
  label: string;
}) {
  const Icon = kind === "sale" ? ShoppingBag : CalendarClock;
  return (
    <span
      className={
        kind === "sale"
          ? "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#087f78] px-2.5 text-xs font-bold text-white"
          : "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#3f4fa0] px-2.5 text-xs font-bold text-white"
      }
    >
      <Icon aria-hidden="true" size={13} strokeWidth={2.25} />
      {label}
    </span>
  );
}
