import { ArrowUpRight, Package } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import type { LeadDto } from "@/convex/leads/validators";
import { Link } from "@/i18n/navigation";
import { isLoopbackImageUrl } from "@/lib/convex-image-host";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

/** The requested item's public page or, when it is unknown or removed, its Equipment Type's page. */
function equipmentPage({ context, provider }: Pick<LeadDto, "context" | "provider">) {
  if (context.product?.productSlug) return pathnames.companyProduct(provider.slug, context.product.productSlug);
  return context.equipmentType ? pathnames.equipment(context.equipmentType.slug) : null;
}

/** Marks a request about equipment in lists and opens its page; renders nothing for other requests. */
export function LeadEquipmentBadge({ className, lead }: { className?: string; lead: LeadDto }) {
  const t = useTranslations("leadsInbox");
  const { context } = lead;
  if (!context.equipmentType && !context.product && lead.source !== "medical_equipment") return null;
  const name = context.product?.name ?? context.equipmentType?.name;
  const href = equipmentPage(lead);
  const badgeClass = cn(
    "inline-flex w-fit max-w-full min-w-0 items-center gap-1.5 rounded-md bg-[#eceffa] px-2 py-1 text-xs font-semibold text-[#3f4fa0]",
    className,
  );
  const content = (
    <>
      <Package aria-hidden="true" className="shrink-0" size={13} />
      <span className="line-clamp-2 min-w-0 wrap-anywhere">
        {name ? <><span className="sr-only">{t("equipment")}: </span><bdi>{name}</bdi></> : t("equipment")}
      </span>
    </>
  );
  if (href === null) return <span className={badgeClass} data-testid="lead-equipment">{content}</span>;
  return (
    <Link
      className={cn(badgeClass, "hover:bg-[#dde2f6] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3f4fa0]")}
      data-testid="lead-equipment"
      draggable={false}
      href={href}
      prefetch={false}
      target="_blank"
    >
      {content}
      <ArrowUpRight aria-hidden="true" className="size-3 shrink-0 rtl:-scale-x-100" />
    </Link>
  );
}

/** The equipment a visitor asked about, with a link to its public page. */
export function LeadEquipmentCard({ lead }: { lead: LeadDto }) {
  const t = useTranslations("leadsInbox");
  const { equipmentType, product } = lead.context;
  const href = equipmentPage(lead);
  if (!product && !equipmentType) return null;
  const typeName = equipmentType?.name;
  const name = product?.name ?? typeName;
  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><Package aria-hidden="true" size={18} /></span>
        <CardTitle>{t("product.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 items-center gap-4">
        <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#dce6e3] bg-[#f4f8f7] text-[#50787a]">
          {product?.image ? (
            <Image
              alt=""
              className="object-contain"
              fill
              sizes="80px"
              src={product.image.url}
              unoptimized={isLoopbackImageUrl(product.image.url)}
            />
          ) : <Package aria-hidden="true" size={26} strokeWidth={1.5} />}
        </span>
        <div className="grid min-w-0 gap-1">
          {product?.name && typeName ? <p className="text-xs font-semibold text-[#087f78]">{typeName}</p> : null}
          <p className="font-semibold wrap-anywhere text-[#142d32]"><bdi>{name ?? t("equipment")}</bdi></p>
          {product && !product.productSlug ? <p className="text-sm text-[#50676b]">{t("product.removed")}</p> : null}
          {href ? (
            <Link
              className="w-fit rounded-sm text-sm font-semibold text-[#09645f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
              href={href}
              prefetch={false}
              target="_blank"
            >
              {t(product?.productSlug ? "product.view" : "product.viewType")}{" "}
              <ArrowUpRight aria-hidden="true" className="inline size-3.5 align-text-bottom rtl:-scale-x-100" />
            </Link>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
