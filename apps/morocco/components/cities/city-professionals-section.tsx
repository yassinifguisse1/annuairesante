import { CitySectionHeader } from "@/components/cities/city-section-header";
import { ProfessionalGridCard } from "@/components/professionals/professional-grid-card";
import type { ProfessionalGridCardCopy } from "@/components/professionals/professional-grid-card";
import type { ProfessionalDirectoryItem } from "@/domain/professional-directory";

const PREVIEW_GRID_CLASS =
  "m-0 grid list-none grid-cols-1 items-stretch gap-3.5 p-0 min-[720px]:grid-cols-2 min-[720px]:gap-4 min-[1280px]:grid-cols-3";

export type CityProfessionalsSectionProps = {
  title: string;
  ctaLabel: string;
  ctaHref: `/${string}`;
  empty: string;
  professionals: readonly ProfessionalDirectoryItem[];
  copy: ProfessionalGridCardCopy;
};

export function CityProfessionalsSection({
  title,
  ctaLabel,
  ctaHref,
  empty,
  professionals,
  copy,
}: CityProfessionalsSectionProps) {
  return (
    <section className="px-[clamp(0.75rem,2vw,1.8rem)]">
      <div className="mx-auto max-w-[1500px]">
        <CitySectionHeader
          ctaHref={ctaHref}
          ctaLabel={ctaLabel}
          title={title}
        />
        {professionals.length === 0 ? (
          <p className="max-w-[48rem] text-[0.95rem] leading-7 text-[#29464b] [text-wrap:pretty]">
            {empty}
          </p>
        ) : (
          <ul className={PREVIEW_GRID_CLASS} role="list">
            {professionals.map((professional) => (
              <li className="min-w-0" key={professional.id}>
                <ProfessionalGridCard copy={copy} professional={professional} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
