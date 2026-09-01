import { Clock, MapPin, Phone } from "lucide-react";

import type { CompanyOpeningHours } from "@/domain/company";

export type CompanyLocationCopy = {
  title: string;
  addressLabel: string;
  openingHoursLabel: string;
  hoursUnavailable: string;
  mapPlaceholder: string;
  mapUnavailable: string;
  phoneLabel: string;
  websiteLabel: string;
  visitWebsiteLabel: string;
  callNameLabel: string;
};

export type CompanyLocationProps = {
  city: string;
  address: string;
  openingHours: readonly CompanyOpeningHours[];
  phone?: string;
  website?: string;
  copy: CompanyLocationCopy;
};

export function CompanyLocation({
  city,
  address,
  openingHours,
  phone,
  website,
  copy,
}: CompanyLocationProps) {
  return (
    <section aria-labelledby="adresse-entreprise">
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-[#171d1f]"
        id="adresse-entreprise"
      >
        {copy.title}
      </h2>
      <div className="mt-4 grid gap-3">
        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="flex items-center gap-2 text-[0.78rem] font-[740] text-[#087f78]">
            <MapPin aria-hidden="true" size={15} />
            {copy.addressLabel}
          </p>
          <p className="mt-2 text-[1rem] font-[650] text-[#171d1f] [overflow-wrap:anywhere]">
            {address}
          </p>
          <p className="mt-1 text-[0.9rem] text-[#29464b]">{city}</p>
        </div>

        <div
          className="grid min-h-[10rem] place-items-center rounded-[1.1rem] border border-dashed border-[#142d3226] bg-[#f4f7f6] px-4 py-6 text-center"
          role="img"
          aria-label={copy.mapUnavailable}
        >
          <div>
            <p className="text-[0.95rem] font-[650] text-[#29464b]">
              {copy.mapPlaceholder}
            </p>
            <p className="mt-1 text-[0.82rem] text-[#567176]">
              {copy.mapUnavailable}
            </p>
          </div>
        </div>

        <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
          <p className="flex items-center gap-2 text-[0.78rem] font-[740] text-[#087f78]">
            <Clock aria-hidden="true" size={15} />
            {copy.openingHoursLabel}
          </p>
          {openingHours.length > 0 ? (
            <ul className="mt-2 m-0 grid list-none gap-1.5 p-0">
              {openingHours.map((slot) => (
                <li
                  className="flex flex-wrap justify-between gap-2 text-[0.92rem] text-[#29464b]"
                  key={slot.id}
                >
                  <span>{slot.days}</span>
                  <span className="font-[650] text-[#171d1f]">
                    {slot.hours}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[0.92rem] text-[#567176]">
              {copy.hoursUnavailable}
            </p>
          )}
        </div>

        {phone || website ? (
          <div className="rounded-[1.1rem] border border-[#142d3214] bg-white px-4 py-4">
            {phone ? (
              <p className="flex min-w-0 items-center gap-2 text-[0.92rem]">
                <Phone
                  className="shrink-0 text-[#087f78]"
                  aria-hidden="true"
                  size={16}
                />
                <a
                  className="min-w-0 font-[650] text-[#087f78] no-underline [overflow-wrap:anywhere] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={`tel:${phone}`}
                  aria-label={copy.callNameLabel}
                >
                  <span className="sr-only">{copy.phoneLabel}: </span>
                  {phone}
                </a>
              </p>
            ) : null}
            {website ? (
              <p className={phone ? "mt-2" : undefined}>
                <a
                  className="text-[0.92rem] font-[650] text-[#087f78] no-underline [overflow-wrap:anywhere] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={website}
                  rel="noopener noreferrer"
                  target="_blank"
                  aria-label={copy.visitWebsiteLabel}
                >
                  {copy.websiteLabel}
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
