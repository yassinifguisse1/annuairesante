import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";

export type CitySectionHeaderProps = {
  title: string;
  ctaLabel?: string;
  ctaHref?: `/${string}`;
};

export function CitySectionHeader({
  title,
  ctaLabel,
  ctaHref,
}: CitySectionHeaderProps) {
  return (
    <header className="mb-5 flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-end min-[720px]:justify-between">
      <h2 className="max-w-[24ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.45rem,2.6vw,1.9rem)] font-medium tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
        {title}
      </h2>
      {ctaHref && ctaLabel ? (
        <Link
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[0.85rem] font-[650] text-[#087f78] no-underline transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={ctaHref}
        >
          {ctaLabel}
          <ArrowRight
            aria-hidden="true"
            className="rtl:rotate-180"
            size={16}
            strokeWidth={2}
          />
        </Link>
      ) : null}
    </header>
  );
}
