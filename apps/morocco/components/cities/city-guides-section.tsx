import { GuideCard } from "@/components/home/guide-card";
import type { HomeGuide } from "@/config/home-guides";

export type CityGuidesSectionProps = {
  title: string;
  readGuideLabel: string;
  guides: readonly HomeGuide[];
};

export function CityGuidesSection({
  title,
  readGuideLabel,
  guides,
}: CityGuidesSectionProps) {
  if (guides.length === 0) {
    return null;
  }

  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)]">
      <div className="mx-auto max-w-[1500px]">
        <h2 className="mb-5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.45rem,2.6vw,1.9rem)] font-medium tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
          {title}
        </h2>
        <ul
          className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[768px]:grid-cols-2"
          role="list"
        >
          {guides.map((guide) => (
            <li className="min-w-0" key={guide.slug}>
              <GuideCard
                copy={{ readGuideLabel }}
                guide={guide}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
