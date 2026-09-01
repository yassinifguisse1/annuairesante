import { ArrowRight, Building2, House, MapPin } from "lucide-react";
import Image from "next/image";

import { SpecialtyTag } from "@/components/home/specialty-tag";
import { VerifiedBadge } from "@/components/home/verified-badge";
import { isPubliclyVerified } from "@/domain/professional";
import type { ProfessionalDirectoryItem } from "@/domain/professional-directory";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type ProfessionalGridCardCopy = {
  verified: string;
  homeVisit: string;
  cabinet: string;
  viewProfile: string;
};

export type ProfessionalGridCardProps = {
  professional: ProfessionalDirectoryItem;
  copy: ProfessionalGridCardCopy;
};

export function ProfessionalGridCard({
  professional,
  copy,
}: ProfessionalGridCardProps) {
  const tags = professional.services.slice(0, 3);

  return (
    <article className="group/card relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.15rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow] duration-200 hover:border-[#087f7859] hover:shadow-[0_12px_28px_rgba(35,65,67,0.08)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transition-none">
      <div className="relative aspect-[3/4] overflow-hidden bg-[#eef4f3]">
        <Image
          alt={professional.profileImage.alt}
          className="object-cover object-[center_18%] transition-transform duration-500 group-hover/card:scale-[1.03] motion-reduce:transition-none"
          fill
          sizes="(max-width: 719px) calc(100vw - 2.5rem), (max-width: 1279px) 45vw, 28vw"
          src={professional.profileImage.src}
        />
        {isPubliclyVerified(professional.verificationStatus) ? (
          <div className="absolute top-3 end-3 z-10">
            <VerifiedBadge label={copy.verified} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 pb-4">
        <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.12rem] leading-snug font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {professional.displayName}
        </h2>
        <p className="mt-1 text-sm font-bold text-[#087f78] [overflow-wrap:anywhere]">
          {professional.profession}
        </p>
        <p className="mt-2 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#567176]">
          <MapPin
            aria-hidden="true"
            className="shrink-0 text-[#087f78]"
            size={14}
          />
          <span className="min-w-0 truncate">{professional.city.name}</span>
        </p>

        {tags.length > 0 ? (
          <ul
            aria-label={professional.specialty}
            className="mt-3 flex min-w-0 list-none flex-wrap gap-x-3 gap-y-1.5 p-0"
          >
            {tags.map((service) => (
              <SpecialtyTag key={service} label={service} />
            ))}
          </ul>
        ) : null}

        {professional.homeVisit || professional.cabinetAvailable ? (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] font-semibold text-[#29464b]">
            {professional.homeVisit ? (
              <span className="inline-flex items-center gap-1.5">
                <House
                  aria-hidden="true"
                  className="text-[#087f78]"
                  size={14}
                />
                {copy.homeVisit}
              </span>
            ) : null}
            {professional.cabinetAvailable ? (
              <span className="inline-flex items-center gap-1.5">
                <Building2
                  aria-hidden="true"
                  className="text-[#087f78]"
                  size={14}
                />
                {copy.cabinet}
              </span>
            ) : null}
          </p>
        ) : null}

        <div className="mt-auto border-t border-[#142d3212] pt-3.5">
          <Link
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-[#087f78] no-underline transition-[color,gap] duration-200 before:absolute before:inset-0 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] group-hover/card:gap-2 motion-reduce:transition-none"
            data-profile=""
            href={pathnames.professional(professional.slug)}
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
