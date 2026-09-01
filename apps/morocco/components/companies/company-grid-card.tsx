import {
  ArrowRight,
  House,
  MapPin,
  PackageCheck,
  Truck,
  Wrench,
} from "lucide-react";
import Image from "next/image";

import { ServiceTag } from "@/components/home/service-tag";
import { VerifiedBadge } from "@/components/home/verified-badge";
import { isCompanyPubliclyVerified } from "@/domain/company";
import type {
  CompanyDirectoryCapability,
  CompanyDirectoryItem,
} from "@/domain/company-directory";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

import type { CompanyDirectoryCardCopy } from "@/components/companies/company-directory-card";

const FEATURED_CAPABILITIES = [
  "delivery",
  "rental",
  "installation",
  "homeIntervention",
] as const satisfies readonly CompanyDirectoryCapability[];

const FEATURED_CAPABILITY_ICONS = {
  delivery: Truck,
  rental: PackageCheck,
  installation: Wrench,
  homeIntervention: House,
} as const;

export type CompanyGridCardProps = {
  company: CompanyDirectoryItem;
  copy: CompanyDirectoryCardCopy;
};

export function CompanyGridCard({ company, copy }: CompanyGridCardProps) {
  const tags = company.services.slice(0, 3);
  const capabilities = FEATURED_CAPABILITIES.filter((capability) =>
    company.capabilities.includes(capability),
  );

  return (
    <article className="group/company relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.15rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow] duration-200 hover:border-[#087f7859] hover:shadow-[0_12px_28px_rgba(35,65,67,0.08)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transition-none">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#eef4f3]">
        <Image
          alt={company.coverImage.alt}
          className="object-cover transition-transform duration-500 group-hover/company:scale-[1.03] motion-reduce:transition-none"
          fill
          sizes="(max-width: 719px) calc(100vw - 2.5rem), (max-width: 1279px) 45vw, 28vw"
          src={company.coverImage.src}
        />
        {isCompanyPubliclyVerified(company.verificationStatus) ? (
          <div className="absolute top-3 end-3 z-10">
            <VerifiedBadge label={copy.verified} />
          </div>
        ) : null}
      </div>

      <div className="relative flex flex-1 flex-col px-4 pt-8 pb-4">
        <span
          aria-hidden={!company.logo.src}
          className="absolute start-4 -top-6 grid size-12 place-items-center overflow-hidden rounded-[0.85rem] border border-white bg-[#eefaf7] font-['Figtree_Variable','Avenir_Next',sans-serif] text-xs font-extrabold text-[#087f78] shadow-[0_8px_18px_rgba(20,45,50,0.12)]"
        >
          {company.logo.src ? (
            <Image
              alt={company.logo.alt}
              className="object-cover"
              fill
              sizes="48px"
              src={company.logo.src}
            />
          ) : (
            company.logo.initials
          )}
        </span>

        <p className="text-[0.72rem] font-bold tracking-[0.01em] text-[#087f78]">
          {company.activity.name}
        </p>
        <h2 className="mt-1 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.12rem] leading-snug font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {company.name}
        </h2>
        <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#567176]">
          <MapPin
            aria-hidden="true"
            className="shrink-0 text-[#087f78]"
            size={14}
          />
          <span className="min-w-0 truncate">{company.city.name}</span>
        </p>

        {tags.length > 0 ? (
          <ul className="mt-3 flex min-w-0 list-none flex-wrap gap-1.5 p-0">
            {tags.map((service) => (
              <ServiceTag key={service} label={service} />
            ))}
          </ul>
        ) : null}

        {capabilities.length > 0 ? (
          <ul
            aria-label={copy.capabilitiesLabel}
            className="mt-3 flex list-none flex-wrap gap-x-3 gap-y-1.5 p-0 text-[0.75rem] font-semibold text-[#29464b]"
          >
            {capabilities.map((capability) => {
              const CapabilityIcon = FEATURED_CAPABILITY_ICONS[capability];
              return (
                <li
                  className="inline-flex items-center gap-1.5"
                  key={capability}
                >
                  <CapabilityIcon
                    aria-hidden="true"
                    className="text-[#087f78]"
                    size={14}
                  />
                  {copy.capabilities[capability]}
                </li>
              );
            })}
          </ul>
        ) : null}

        <div className="mt-auto border-t border-[#142d3212] pt-3.5">
          <Link
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-[#087f78] no-underline transition-[color,gap] duration-200 before:absolute before:inset-0 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] group-hover/company:gap-2 motion-reduce:transition-none"
            data-profile=""
            href={pathnames.company(company.slug)}
          >
            {copy.viewProfile}
            <ArrowRight
              aria-hidden="true"
              className="rtl:rotate-180"
              size={16}
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
