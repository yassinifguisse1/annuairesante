import {
  ArrowRight,
  Building2,
  CalendarCheck,
  House,
  MapPin,
} from "lucide-react";
import Image from "next/image";

import { Link } from "@/i18n/navigation";

import { SpecialtyTag } from "@/components/home/specialty-tag";
import { VerifiedBadge } from "@/components/home/verified-badge";
import type {
  ProfessionalAvailability,
  VerifiedProfessional,
} from "@/config/home-professionals";

const AVAILABILITY_ICONS = {
  "home-visit": House,
  "this-week": CalendarCheck,
  clinic: Building2,
} as const satisfies Record<
  ProfessionalAvailability,
  typeof House | typeof CalendarCheck | typeof Building2
>;

export type ProfessionalCardCopy = {
  verifiedLabel: string;
  viewProfileLabel: string;
  availabilityLabel: string;
};

export type ProfessionalCardProps = {
  professional: VerifiedProfessional;
  copy: ProfessionalCardCopy;
};

export function ProfessionalCard({
  professional,
  copy,
}: ProfessionalCardProps) {
  const AvailabilityIcon = AVAILABILITY_ICONS[professional.availability];

  return (
    <article className="group/professional relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.15rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_16px_36px_rgba(35,65,67,0.1)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none">
      <div className="relative aspect-[3/4] overflow-hidden bg-[#eef4f3]">
        <Image
          alt={professional.portrait.alt}
          className="object-cover object-[center_18%] transition-transform duration-500 ease-out group-hover/professional:scale-[1.035] motion-reduce:transition-none"
          fill
          sizes="(max-width: 767px) 100vw, (max-width: 1179px) 50vw, 25vw"
          src={professional.portrait.src}
        />
        {professional.verified ? (
          <div className="absolute top-3 end-3 z-10">
            <VerifiedBadge label={copy.verifiedLabel} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 pb-4 min-[641px]:px-[1.15rem] min-[641px]:pt-[1.1rem] min-[641px]:pb-[1.15rem]">
        <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.14rem] leading-snug font-[650] tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          {professional.name}
        </h3>
        <p className="mt-1 text-[0.92rem] leading-snug font-[650] text-[#087f78] [overflow-wrap:anywhere]">
          {professional.profession}
        </p>
        <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[0.8rem] font-[590] text-[#567176]">
          <MapPin
            className="shrink-0 text-[#087f78]"
            aria-hidden="true"
            size={14}
            strokeWidth={2}
          />
          <span className="min-w-0 truncate">{professional.city}</span>
        </p>

        <ul className="mt-3.5 m-0 flex min-h-[2.75rem] min-w-0 list-none flex-wrap content-start gap-x-3 gap-y-1.5 p-0">
          {professional.specialties.map((specialty) => (
            <SpecialtyTag key={specialty} label={specialty} />
          ))}
        </ul>

        <p className="mt-3.5 flex items-center gap-1.5 text-[0.75rem] font-[650] text-[#29464b]">
          <AvailabilityIcon
            className="shrink-0 text-[#087f78]"
            aria-hidden="true"
            size={15}
            strokeWidth={2}
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {copy.availabilityLabel}
          </span>
        </p>

        <div className="mt-auto border-t border-[#142d3212] pt-3.5">
          <Link
            className="inline-flex min-h-10 items-center gap-1.5 text-[0.84rem] font-[740] text-[#087f78] no-underline transition-[color,gap] duration-200 before:absolute before:inset-0 before:z-[1] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] group-hover/professional:gap-2 motion-reduce:transition-none"
            data-profile=""
            href={professional.href}
          >
            {copy.viewProfileLabel}
            <ArrowRight
              className="transition-transform duration-200 group-hover/professional:translate-x-0.5 rtl:rotate-180 rtl:group-hover/professional:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
              aria-hidden="true"
              size={16}
              strokeWidth={2}
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
