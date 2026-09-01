import type { LucideIcon } from "lucide-react";

import type { ProviderBenefitTone } from "@/config/home-provider-cta";

export type ProviderBenefitCardData = {
  id: string;
  icon: LucideIcon;
  tone: ProviderBenefitTone;
  title: string;
  text: string;
};

export type ProviderBenefitCardProps = {
  benefit: ProviderBenefitCardData;
};

const TONE_SURFACE = {
  mint: "border-[#087f7818] bg-[#e7f1ee]",
  sand: "border-[#b9a88822] bg-[#f3efe6]",
  blush: "border-[#c4a8921c] bg-[#f3ece7]",
} as const;

const TONE_ICON = {
  mint: "border-[#087f7824] bg-white text-[#087f78]",
  sand: "border-[#b9a88828] bg-white text-[#8a7048]",
  blush: "border-[#c4a89228] bg-white text-[#8b5e4a]",
} as const;

export function ProviderBenefitCard({ benefit }: ProviderBenefitCardProps) {
  const Icon = benefit.icon;

  return (
    <article
      className={`flex h-full min-w-0 flex-col rounded-[1.15rem] border p-[clamp(1.15rem,2.2vw,1.45rem)] ${TONE_SURFACE[benefit.tone]}`}
    >
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-[0.9rem] border ${TONE_ICON[benefit.tone]}`}
        aria-hidden="true"
      >
        <Icon size={22} strokeWidth={1.8} />
      </span>
      <h3 className="mt-4 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.12rem] leading-snug font-[650] tracking-[-0.03em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
        {benefit.title}
      </h3>
      <p className="mt-2 text-[0.92rem] leading-[1.6] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
        {benefit.text}
      </p>
    </article>
  );
}
