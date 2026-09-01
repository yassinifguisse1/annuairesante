import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import Image from "next/image";

import { CompanyVerifiedBadge } from "@/components/company/company-verified-badge";
import type { CompanyProfile } from "@/domain/company";
import { isCompanyPubliclyVerified } from "@/domain/company";
import type { LocalizedCompanyCopy } from "@/domain/company";

export type CompanyCapabilityLabel = {
  key: string;
  label: string;
};

export type CompanyProfileHeaderCopy = {
  verifiedLabel: string;
  verifiedAria: string;
  lastUpdatedLabel: string;
  contactLabel: string;
  callLabel: string;
  callNameLabel: string;
  viewSiteLabel: string;
  visitWebsiteLabel: string;
};

export type CompanyProfileHeaderProps = {
  company: CompanyProfile;
  copy: LocalizedCompanyCopy;
  coverAlt: string;
  logoAlt: string;
  capabilityLabels: readonly CompanyCapabilityLabel[];
  labels: CompanyProfileHeaderCopy;
};

export function CompanyProfileHeader({
  company,
  copy,
  coverAlt,
  logoAlt,
  capabilityLabels,
  labels,
}: CompanyProfileHeaderProps) {
  const verified = isCompanyPubliclyVerified(company.verificationStatus);

  return (
    <header className="overflow-hidden rounded-[1.35rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)]">
      <div className="relative aspect-[16/7] min-h-[12rem] bg-[#eef4f3] min-[768px]:aspect-[21/8]">
        <Image
          alt={coverAlt}
          className="object-cover"
          fill
          priority
          sizes="(max-width: 767px) 100vw, 72rem"
          src={company.coverImage.src}
        />
      </div>

      <div className="px-4 pt-0 pb-5 min-[768px]:px-6 min-[768px]:pb-6">
        <div className="relative -mt-8 flex flex-wrap items-end gap-4 min-[768px]:-mt-10">
          <span className="relative grid size-16 place-items-center overflow-hidden rounded-[1rem] border border-white bg-[#eefaf7] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[0.95rem] font-[780] tracking-[-0.04em] text-[#087f78] shadow-[0_10px_20px_rgba(35,65,67,0.12)] min-[768px]:size-20">
            {company.logo.src ? (
              <Image
                alt={logoAlt}
                className="object-cover"
                fill
                sizes="80px"
                src={company.logo.src}
              />
            ) : (
              <span aria-hidden="true">{company.logo.initials}</span>
            )}
            <span className="sr-only">{logoAlt}</span>
          </span>
          {verified ? (
            <CompanyVerifiedBadge
              ariaLabel={labels.verifiedAria}
              label={labels.verifiedLabel}
            />
          ) : null}
        </div>

        <h1 className="mt-4 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,3vw,2.55rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {company.name}
        </h1>
        <p className="mt-2 text-[1.05rem] font-[650] text-[#087f78] [overflow-wrap:anywhere]">
          {copy.primaryCategory}
        </p>
        <p className="mt-2 flex min-w-0 items-center gap-2 text-[0.92rem] text-[#29464b]">
          <MapPin
            className="shrink-0 text-[#087f78]"
            aria-hidden="true"
            size={16}
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">{copy.city}</span>
        </p>
        <p className="mt-4 max-w-[46rem] text-[1rem] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
          {copy.shortDescription}
        </p>

        {capabilityLabels.length > 0 ? (
          <ul className="mt-4 m-0 flex list-none flex-wrap gap-2 p-0">
            {capabilityLabels.map((item) => (
              <li
                className="rounded-full bg-[#eefaf7] px-3 py-1.5 text-[0.78rem] font-[650] text-[#09645f]"
                key={item.key}
              >
                {item.label}
              </li>
            ))}
          </ul>
        ) : null}

        <p className="mt-4 text-[0.78rem] font-[590] text-[#567176]">
          {labels.lastUpdatedLabel}
        </p>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <a
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-5 text-[0.86rem] font-[740] text-white no-underline shadow-[0_8px_20px_rgba(8,127,120,0.18)] transition hover:-translate-y-px hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transform-none"
            href="#contact"
          >
            {labels.contactLabel}
          </a>
          {company.phone ? (
            <a
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#142d321c] bg-white px-5 text-[0.86rem] font-[740] text-[#142d32] no-underline transition hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={`tel:${company.phone}`}
              aria-label={labels.callNameLabel}
            >
              <Phone aria-hidden="true" size={16} />
              {labels.callLabel}
            </a>
          ) : null}
          {company.website ? (
            <a
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#142d321c] bg-white px-5 text-[0.86rem] font-[740] text-[#142d32] no-underline transition hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={company.website}
              rel="noopener noreferrer"
              target="_blank"
              aria-label={labels.visitWebsiteLabel}
            >
              {labels.viewSiteLabel}
              <ArrowUpRight
                className="rtl:-scale-x-100"
                aria-hidden="true"
                size={16}
              />
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
