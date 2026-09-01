import { House, Languages, MapPin, Phone } from "lucide-react";
import Image from "next/image";

import { ProfessionalVerifiedBadge } from "@/components/professional/professional-verified-badge";
import type { LocalizedProfessionalCopy } from "@/domain/professional";
import type { ProfessionalProfile } from "@/domain/professional";
import { isPubliclyVerified } from "@/domain/professional";

export type ProfessionalProfileHeaderCopy = {
  verifiedLabel: string;
  verifiedAria: string;
  languagesLabel: string;
  homeVisitLabel: string;
  lastUpdatedLabel: string;
  contactLabel: string;
  callLabel: string;
  callNameLabel: string;
};

export type ProfessionalProfileHeaderProps = {
  professional: ProfessionalProfile;
  copy: LocalizedProfessionalCopy;
  imageAlt: string;
  labels: ProfessionalProfileHeaderCopy;
};

export function ProfessionalProfileHeader({
  professional,
  copy,
  imageAlt,
  labels,
}: ProfessionalProfileHeaderProps) {
  const verified = isPubliclyVerified(professional.verificationStatus);

  return (
    <header className="grid gap-6 rounded-[1.35rem] border border-[#142d3214] bg-white p-4 shadow-[0_1px_0_rgba(20,45,50,0.03)] min-[768px]:grid-cols-[minmax(14rem,18rem)_minmax(0,1fr)] min-[768px]:gap-8 min-[768px]:p-6">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[1.1rem] bg-[#eef4f3] min-[768px]:aspect-auto min-[768px]:min-h-[20rem]">
        <Image
          alt={imageAlt}
          className="object-cover object-[center_18%]"
          fill
          priority
          sizes="(max-width: 767px) 100vw, 18rem"
          src={professional.profileImage.src}
        />
      </div>

      <div className="flex min-w-0 flex-col justify-center">
        {verified ? (
          <div className="mb-3">
            <ProfessionalVerifiedBadge
              ariaLabel={labels.verifiedAria}
              label={labels.verifiedLabel}
            />
          </div>
        ) : null}

        <h1 className="max-w-[18ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,3vw,2.55rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {professional.displayName}
        </h1>
        <p className="mt-2 text-[1.05rem] font-[650] text-[#087f78] [overflow-wrap:anywhere]">
          {copy.profession}
        </p>
        <p className="mt-1 text-[0.95rem] text-[#29464b] [overflow-wrap:anywhere]">
          {copy.specialty}
        </p>

        <ul className="mt-5 m-0 grid list-none gap-2 p-0 text-[0.88rem] text-[#29464b]">
          <li className="flex min-w-0 items-center gap-2">
            <MapPin
              className="shrink-0 text-[#087f78]"
              aria-hidden="true"
              size={16}
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {copy.city}
            </span>
          </li>
          <li className="flex min-w-0 items-center gap-2">
            <Languages
              className="shrink-0 text-[#087f78]"
              aria-hidden="true"
              size={16}
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="sr-only">{labels.languagesLabel}: </span>
              {copy.languages.join(" · ")}
            </span>
          </li>
          {professional.homeVisit ? (
            <li className="flex min-w-0 items-center gap-2">
              <House
                className="shrink-0 text-[#087f78]"
                aria-hidden="true"
                size={16}
              />
              <span>{labels.homeVisitLabel}</span>
            </li>
          ) : null}
        </ul>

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
          {professional.phone ? (
            <a
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#142d321c] bg-white px-5 text-[0.86rem] font-[740] text-[#142d32] no-underline transition hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={`tel:${professional.phone}`}
              aria-label={labels.callNameLabel}
            >
              <Phone aria-hidden="true" size={16} />
              {labels.callLabel}
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
