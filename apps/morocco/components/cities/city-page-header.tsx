import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { MapPinned } from "lucide-react";

import {
  CityDiscoverySearch,
  type CityDiscoveryOption,
} from "@/components/cities/city-discovery-search";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";

export type CityPageHeaderProps = {
  breadcrumbs: readonly BreadcrumbItem[];
  eyebrow: string;
  title: string;
  intro: string;
  citySlug: string;
  cityName: string;
  intents: readonly CityDiscoveryOption[];
};

export function CityPageHeader({
  breadcrumbs,
  eyebrow,
  title,
  intro,
  citySlug,
  cityName,
  intents,
}: CityPageHeaderProps) {
  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)]">
      <div className="relative mx-auto max-w-[1800px] overflow-hidden rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4.5vw,4.5rem)] shadow-[0_18px_45px_rgba(73,65,60,0.08)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-20 size-[30rem] rounded-full border border-white/70 bg-white/20"
        />
        <div className="relative max-w-[64rem]">
          <Breadcrumbs items={breadcrumbs} />
          <p className="mt-7 flex items-center gap-2 text-xs font-bold tracking-[0.04em] text-[#09645f]">
            <MapPinned aria-hidden="true" size={16} />
            {eyebrow}
          </p>
          <h1 className="mt-3 max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2.15rem,5vw,4.35rem)] leading-[0.98] font-medium tracking-[-0.06em] text-[#171d1f] [text-wrap:balance]">
            {title}
          </h1>
          <p className="mt-5 max-w-[48rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
            {intro}
          </p>
          <CityDiscoverySearch
            cityName={cityName}
            citySlug={citySlug}
            intents={intents}
          />
        </div>
      </div>
    </section>
  );
}
