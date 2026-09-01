import {
  ArrowRight,
  Home,
  MapPin,
  PackageCheck,
  Phone,
  Settings,
  ShoppingBag,
  Truck,
  Wrench,
} from "lucide-react";
import Image from "next/image";

import { VerifiedBadge } from "@/components/home/verified-badge";
import { isCompanyPubliclyVerified } from "@/domain/company";
import type {
  CompanyDirectoryCapability,
  CompanyDirectoryItem,
} from "@/domain/company-directory";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

const CAPABILITY_ICONS = {
  sale: ShoppingBag,
  rental: PackageCheck,
  delivery: Truck,
  installation: Wrench,
  maintenance: Settings,
  homeIntervention: Home,
} as const satisfies Record<CompanyDirectoryCapability, typeof Truck>;

export type CompanyDirectoryCardCopy = {
  verified: string;
  viewProfile: string;
  call: string;
  capabilitiesLabel: string;
  capabilities: Record<CompanyDirectoryCapability, string>;
};

export type CompanyDirectoryCardProps = {
  company: CompanyDirectoryItem;
  copy: CompanyDirectoryCardCopy;
};

export function CompanyDirectoryCard({
  company,
  copy,
}: CompanyDirectoryCardProps) {
  return (
    <article className="group/company relative grid min-w-0 items-stretch overflow-hidden rounded-[1.3rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_18px_42px_rgba(35,65,67,0.1)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] min-[680px]:grid-cols-[15rem_minmax(0,1fr)] motion-reduce:transform-none motion-reduce:transition-none">
      <div className="relative mx-3 mt-3 aspect-[4/3] overflow-hidden rounded-[1rem] bg-[#eef4f3] ring-1 ring-inset ring-[#142d3214] min-[680px]:m-4 min-[680px]:me-0 min-[680px]:aspect-auto min-[680px]:self-stretch">
        <Image
          alt={company.coverImage.alt}
          className="object-cover transition-transform duration-500 group-hover/company:scale-[1.025] motion-reduce:transition-none"
          fill
          sizes="(max-width: 679px) calc(100vw - 3rem), 224px"
          src={company.coverImage.src}
        />
        <span
          className="absolute bottom-3 start-3 grid size-12 place-items-center overflow-hidden rounded-xl border-2 border-white bg-[#eefaf7] font-['Figtree_Variable','Avenir_Next',sans-serif] text-xs font-extrabold text-[#087f78] shadow-[0_8px_22px_rgba(20,45,50,0.18)]"
          aria-hidden={!company.logo.src}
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
      </div>

      <div className="flex min-w-0 flex-col p-4 min-[720px]:p-5">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#087f78]">
              {company.activity.name}
            </p>
            <h2 className="mt-1 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.25rem] leading-tight font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere]">
              {company.name}
            </h2>
          </div>
          {isCompanyPubliclyVerified(company.verificationStatus) ? (
            <VerifiedBadge label={copy.verified} />
          ) : null}
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#567176]">
          <MapPin aria-hidden="true" size={15} className="text-[#087f78]" />
          {company.city.name}
        </p>

        <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#29464b]">
          {company.shortDescription}
        </p>

        <ul className="mt-3 flex list-none flex-wrap gap-1.5 p-0">
          {company.services.map((service) => (
            <li
              className="rounded-full border border-[#087f7820] bg-[#eefaf7] px-2.5 py-1 text-[0.7rem] font-bold text-[#09645f]"
              key={service}
            >
              {service}
            </li>
          ))}
        </ul>

        <ul
          className="mt-4 grid list-none gap-x-4 gap-y-2 border-t border-[#142d3212] pt-3 text-xs text-[#29464b] min-[760px]:grid-cols-2"
          aria-label={copy.capabilitiesLabel}
        >
          {company.capabilities.map((capability) => {
            const CapabilityIcon = CAPABILITY_ICONS[capability];
            return (
              <li className="flex items-center gap-2" key={capability}>
                <CapabilityIcon
                  aria-hidden="true"
                  size={15}
                  className="shrink-0 text-[#087f78]"
                />
                <span className="font-semibold">
                  {copy.capabilities[capability]}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex items-center justify-end gap-2">
          {company.phone ? (
            <a
              className="relative z-10 grid size-11 shrink-0 touch-manipulation place-items-center rounded-full border border-[#142d3224] bg-white text-[#142d32] transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={`tel:${company.phone}`}
              aria-label={copy.call}
            >
              <Phone aria-hidden="true" size={17} />
            </a>
          ) : null}
          <Link
            className="inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-1.5 rounded-full bg-[#142d32] px-4 text-sm font-bold text-white no-underline transition-colors before:absolute before:inset-0 hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            data-profile=""
            href={pathnames.company(company.slug)}
          >
            {copy.viewProfile}
            <ArrowRight
              className="rtl:rotate-180"
              aria-hidden="true"
              size={16}
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
