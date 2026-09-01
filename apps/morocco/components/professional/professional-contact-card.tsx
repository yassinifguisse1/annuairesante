import { ArrowUpRight, Phone } from "lucide-react";

export type ProfessionalContactCardCopy = {
  title: string;
  description: string;
  contactLabel: string;
  callLabel: string;
  callNameLabel: string;
  websiteLabel: string;
  visitWebsiteLabel: string;
};

export type ProfessionalContactCardProps = {
  name: string;
  phone?: string;
  website?: string;
  copy: ProfessionalContactCardCopy;
};

export function ProfessionalContactCard({
  name,
  phone,
  website,
  copy,
}: ProfessionalContactCardProps) {
  return (
    <aside
      className="rounded-[1.25rem] bg-[#0d3f3c] px-5 py-6 text-[#e8eef0] min-[768px]:px-6"
      id="contact"
    >
      <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.35rem] leading-snug font-medium tracking-[-0.035em] text-white [overflow-wrap:anywhere]">
        {copy.title}
      </h2>
      <p className="mt-3 text-[0.92rem] leading-[1.65] text-[#d5e0e2] [overflow-wrap:anywhere] [text-wrap:pretty]">
        {copy.description}
      </p>

      <div className="mt-5 grid gap-2.5">
        {phone ? (
          <a
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-5 text-center text-[0.88rem] font-[740] text-[#0d3f3c] no-underline transition hover:bg-[#f4f7f6] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
            href={`tel:${phone}`}
            aria-label={copy.callNameLabel}
          >
            <Phone aria-hidden="true" size={17} />
            {copy.callLabel}
          </a>
        ) : (
          <a
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-5 text-center text-[0.88rem] font-[740] text-[#0d3f3c] no-underline transition hover:bg-[#f4f7f6] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
            href="#contact"
          >
            {copy.contactLabel}
          </a>
        )}
        {website ? (
          <a
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 px-5 text-center text-[0.84rem] font-[650] text-white no-underline transition hover:bg-white/8 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
            href={website}
            rel="noopener noreferrer"
            target="_blank"
            aria-label={copy.visitWebsiteLabel}
          >
            {copy.websiteLabel}
            <ArrowUpRight
              className="rtl:-scale-x-100"
              aria-hidden="true"
              size={16}
            />
          </a>
        ) : null}
      </div>
      <p className="sr-only">{name}</p>
    </aside>
  );
}
