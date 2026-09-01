import { ArrowUpRight } from "lucide-react";

import { Link } from "@/i18n/navigation";

export type ProviderJoinCTACopy = {
  eyebrow: string;
  title: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  trustText: string;
};

export type ProviderJoinCTAProps = {
  copy: ProviderJoinCTACopy;
};

export function ProviderJoinCTA({ copy }: ProviderJoinCTAProps) {
  return (
    <div className="flex h-full min-w-0 flex-col justify-center rounded-[1.25rem] bg-[#0d3f3c] px-[clamp(1.15rem,3.4vw,2.25rem)] py-[clamp(1.6rem,4vw,2.5rem)] text-[#e8eef0] min-[768px]:rounded-[1.4rem] min-[1280px]:rounded-[1.5rem] min-[1280px]:px-[clamp(1.5rem,2.6vw,2.4rem)]">
      <p className="mb-3 text-[0.8rem] font-[740] tracking-[0.04em] text-[#9ee0d8] uppercase">
        {copy.eyebrow}
      </p>
      <h2
        className="max-w-[16ch] min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,1.35rem+1.8vw,2.35rem)] leading-[1.14] font-medium tracking-[-0.045em] text-white [overflow-wrap:anywhere] [text-wrap:balance]"
        id="ajouter-activite-heading"
      >
        {copy.title}
      </h2>
      <p className="mt-4 max-w-[36rem] text-[1rem] leading-[1.65] text-[#d5e0e2] [overflow-wrap:anywhere] [text-wrap:pretty] min-[1280px]:text-[clamp(0.94rem,1.1vw,1.02rem)]">
        {copy.description}
      </p>

      <div className="mt-7">
        <Link
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-center text-[0.9rem] font-[740] text-[#0d3f3c] no-underline shadow-[0_10px_24px_rgba(8,20,22,0.16)] transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-px hover:bg-[#f4f7f6] hover:shadow-[0_14px_28px_rgba(8,20,22,0.2)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8] active:scale-[0.98] min-[768px]:w-auto motion-reduce:transform-none motion-reduce:transition-none"
          href={copy.primaryCtaHref}
        >
          {copy.primaryCtaLabel}
          <ArrowUpRight
            className="rtl:-scale-x-100"
            aria-hidden="true"
            size={17}
            strokeWidth={2}
          />
        </Link>
      </div>

      <p className="mt-4 text-[0.75rem] leading-snug font-[650] text-[#b7c6c8] [overflow-wrap:anywhere]">
        {copy.trustText}
      </p>
    </div>
  );
}
