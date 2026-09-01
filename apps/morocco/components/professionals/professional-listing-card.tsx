import {
  ArrowRight,
  Building2,
  CalendarCheck,
  House,
  Languages,
  MapPin,
} from "lucide-react";
import Image from "next/image";

import { VerifiedBadge } from "@/components/home/verified-badge";
import { isPubliclyVerified } from "@/domain/professional";
import type { ProfessionalDirectoryItem } from "@/domain/professional-directory";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type ProfessionalListingCardCopy = {
  verified: string;
  homeVisit: string;
  cabinet: string;
  languages: string;
  availability: string;
  viewProfile: string;
};

export type ProfessionalListingCardProps = {
  professional: ProfessionalDirectoryItem;
  copy: ProfessionalListingCardCopy;
};

export function ProfessionalListingCard({
  professional,
  copy,
}: ProfessionalListingCardProps) {
  return (
    <article className="group/card relative grid min-w-0 items-stretch overflow-hidden rounded-[1.3rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_18px_42px_rgba(35,65,67,0.1)] has-[a[data-profile]:focus-visible]:outline-3 has-[a[data-profile]:focus-visible]:outline-offset-2 has-[a[data-profile]:focus-visible]:outline-[#087f7875] min-[640px]:grid-cols-[12rem_minmax(0,1fr)] motion-reduce:transform-none motion-reduce:transition-none">
      <div
        className="relative mx-3 mt-3 aspect-square overflow-hidden rounded-[1rem] bg-[#eef4f3] ring-1 ring-inset ring-[#142d3214] min-[640px]:m-4 min-[640px]:me-0 min-[640px]:aspect-auto min-[640px]:self-stretch"
        data-portrait=""
      >
        <Image
          alt={professional.profileImage.alt}
          className="object-cover object-[center_20%] transition-transform duration-500 group-hover/card:scale-[1.025] motion-reduce:transition-none"
          fill
          sizes="(max-width: 639px) calc(100vw - 3rem), 176px"
          src={professional.profileImage.src}
        />
      </div>

      <div className="flex min-w-0 flex-col p-4 min-[720px]:p-5">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.22rem] leading-tight font-semibold tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere]">
              {professional.displayName}
            </h2>
            <p className="mt-1 text-sm font-bold text-[#087f78]">
              {professional.profession}
            </p>
          </div>
          {isPubliclyVerified(professional.verificationStatus) ? (
            <VerifiedBadge label={copy.verified} />
          ) : null}
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#567176]">
          <MapPin aria-hidden="true" size={15} className="text-[#087f78]" />
          {professional.city.name}
        </p>

        <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#29464b]">
          {professional.shortBio}
        </p>

        <ul
          className="mt-3 flex list-none flex-wrap gap-1.5 p-0"
          aria-label={professional.specialty}
        >
          {professional.services.slice(0, 3).map((service) => (
            <li
              className="rounded-full border border-[#087f7820] bg-[#eefaf7] px-2.5 py-1 text-[0.7rem] font-bold text-[#09645f]"
              key={service}
            >
              {service}
            </li>
          ))}
        </ul>

        <dl className="mt-4 grid gap-x-4 gap-y-2 border-t border-[#142d3212] pt-3 text-xs text-[#29464b] min-[760px]:grid-cols-2">
          {professional.homeVisit ? (
            <div className="flex items-center gap-2">
              <House aria-hidden="true" size={15} className="text-[#087f78]" />
              <dt className="sr-only">{copy.homeVisit}</dt>
              <dd className="font-semibold">{copy.homeVisit}</dd>
            </div>
          ) : null}
          {professional.cabinetAvailable ? (
            <div className="flex items-center gap-2">
              <Building2
                aria-hidden="true"
                size={15}
                className="text-[#087f78]"
              />
              <dt className="sr-only">{copy.cabinet}</dt>
              <dd className="font-semibold">{copy.cabinet}</dd>
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <CalendarCheck
              aria-hidden="true"
              size={15}
              className="text-[#087f78]"
            />
            <dt className="sr-only">{copy.availability}</dt>
            <dd className="font-semibold">{copy.availability}</dd>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <Languages
              aria-hidden="true"
              size={15}
              className="shrink-0 text-[#087f78]"
            />
            <dt className="sr-only">{copy.languages}</dt>
            <dd className="truncate font-semibold">
              {professional.languages.join(" · ")}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex items-end justify-between gap-3">
          {professional.indicativePrice ? (
            <p className="text-xs font-semibold text-[#567176]">
              {professional.indicativePrice}
            </p>
          ) : (
            <span />
          )}
          <Link
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#142d32] px-4 text-sm font-bold text-white no-underline transition-colors before:absolute before:inset-0 hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            data-profile=""
            href={pathnames.professional(professional.slug)}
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
