import { ArrowRight, House, MapPin, Package, Phone, Truck } from "lucide-react";
import Image from "next/image";

import { Link } from "@/i18n/navigation";

import { ServiceTag } from "@/components/home/service-tag";
import { VerifiedBadge } from "@/components/home/verified-badge";
import type {
  CompanyCapability,
  VerifiedCompany,
} from "@/config/home-companies";

const CAPABILITY_ICONS = {
  delivery: Truck,
  "home-visit": House,
  rental: Package,
} as const satisfies Record<
  CompanyCapability,
  typeof Truck | typeof House | typeof Package
>;

export type CompanyCardCopy = {
  verifiedLabel: string;
  viewProfileLabel: string;
  callLabel: string;
  capabilityLabel: string;
};

export type CompanyCardProps = {
  company: VerifiedCompany;
  copy: CompanyCardCopy;
};

export function CompanyCard({ company, copy }: CompanyCardProps) {
  const CapabilityIcon = CAPABILITY_ICONS[company.capability];
  const callAriaLabel = copy.callLabel;

  return (
    <article className="group/company relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.15rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_16px_36px_rgba(35,65,67,0.1)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#eef4f3]">
        <Image
          alt={company.image.alt}
          className="object-cover transition-transform duration-500 ease-out group-hover/company:scale-[1.04] motion-reduce:transition-none"
          fill
          sizes="(max-width: 767px) 100vw, (max-width: 1179px) 50vw, 25vw"
          src={company.image.src}
        />
        {company.verified ? (
          <div className="absolute top-3 end-3 z-10">
            <VerifiedBadge label={copy.verifiedLabel} />
          </div>
        ) : null}
      </div>

      <div className="relative flex flex-1 flex-col px-4 pt-8 pb-4 min-[641px]:px-[1.15rem] min-[641px]:pb-[1.15rem]">
        <span
          className="absolute start-4 -top-6 grid size-12 place-items-center overflow-hidden rounded-[0.85rem] border border-white bg-[#eefaf7] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[0.78rem] font-[780] tracking-[-0.04em] text-[#087f78] shadow-[0_10px_20px_rgba(35,65,67,0.12)]"
          aria-hidden={!company.logo.src}
        >
          {company.logo.src ? (
            <Image
              alt={company.logo.alt}
              className="rounded-[0.7rem] object-cover"
              fill
              sizes="48px"
              src={company.logo.src}
            />
          ) : (
            company.logo.initials
          )}
        </span>

        <p className="text-[0.72rem] font-[740] tracking-[0.01em] text-[#087f78]">
          {company.category}
        </p>
        <h3 className="mt-1 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.12rem] leading-snug font-[650] tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {company.name}
        </h3>
        <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[0.8rem] font-[590] text-[#567176]">
          <MapPin
            className="shrink-0 text-[#087f78]"
            aria-hidden="true"
            size={14}
            strokeWidth={2}
          />
          <span className="min-w-0 truncate">{company.city}</span>
        </p>

        <ul className="mt-3.5 m-0 flex min-w-0 list-none flex-wrap gap-1.5 p-0">
          {company.services.map((service) => (
            <ServiceTag key={service} label={service} />
          ))}
        </ul>

        <p className="mt-3.5 flex items-center gap-1.5 text-[0.75rem] font-[650] text-[#29464b]">
          <CapabilityIcon
            className="shrink-0 text-[#087f78]"
            aria-hidden="true"
            size={15}
            strokeWidth={2}
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {copy.capabilityLabel}
          </span>
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Link
            className="inline-flex min-h-10 items-center gap-1.5 text-[0.84rem] font-[740] text-[#087f78] no-underline transition-[color,gap] duration-200 before:absolute before:inset-0 before:z-[1] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] group-hover/company:gap-2 motion-reduce:transition-none"
            data-profile=""
            href={company.href}
          >
            {copy.viewProfileLabel}
            <ArrowRight
              className="transition-transform duration-200 group-hover/company:translate-x-0.5 rtl:rotate-180 rtl:group-hover/company:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
              aria-hidden="true"
              size={16}
              strokeWidth={2}
            />
          </Link>
          {company.phone ? (
            <a
              className="relative z-[2] grid size-10 shrink-0 place-items-center rounded-full border border-[#142d321c] bg-white text-[#142d32] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={`tel:${company.phone}`}
              aria-label={callAriaLabel}
            >
              <Phone aria-hidden="true" size={16} strokeWidth={2} />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
