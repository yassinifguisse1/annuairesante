import { getTranslations } from "next-intl/server";

import { ProviderBenefitCard } from "@/components/home/provider-benefit-card";
import { ProviderJoinCTA } from "@/components/home/provider-join-cta";
import { ProviderMediaPanel } from "@/components/home/provider-media-panel";
import {
  PROVIDER_BENEFIT_DEFINITIONS,
  PROVIDER_MEDIA_FRAMES,
} from "@/config/home-provider-cta";

export async function ProviderGrowthSection() {
  const t = await getTranslations("providerCTA");

  return (
    <section
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3.2vw,2.25rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      aria-labelledby="ajouter-activite-heading"
      id="ajouter-activite"
    >
      <div className="mx-auto max-w-[1800px]">
        <div className="grid min-w-0 grid-cols-1 gap-3 min-[768px]:gap-4 min-[1024px]:grid-cols-[minmax(0,1.12fr)_minmax(18rem,0.88fr)] min-[1024px]:items-stretch min-[1280px]:grid-cols-[minmax(0,1.18fr)_minmax(22rem,0.82fr)]">
          <ProviderMediaPanel
            frames={PROVIDER_MEDIA_FRAMES.map((frame) => ({
              src: frame.src,
              alt: t(`media.${frame.altKey}`),
            }))}
            playLabel={t("playLabel")}
          />
          <ProviderJoinCTA
            copy={{
              eyebrow: t("eyebrow"),
              title: t("title"),
              description: t("description"),
              primaryCtaLabel: t("primaryCta"),
              primaryCtaHref: "#inscription-activite",
              trustText: t("trustText"),
            }}
          />
        </div>

        <ul
          className="mt-3 m-0 grid list-none grid-cols-1 gap-3 p-0 min-[768px]:mt-4 min-[768px]:grid-cols-2 min-[768px]:gap-4 min-[1100px]:grid-cols-3"
          aria-label={t("benefitsLabel")}
          role="list"
        >
          {PROVIDER_BENEFIT_DEFINITIONS.map((definition) => (
            <li className="min-w-0" key={definition.id}>
              <ProviderBenefitCard
                benefit={{
                  ...definition,
                  title: t(`benefits.${definition.id}.title`),
                  text: t(`benefits.${definition.id}.text`),
                }}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
