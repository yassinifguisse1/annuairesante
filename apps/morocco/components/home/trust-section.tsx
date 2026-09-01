import { Info } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { TrustItem } from "@/components/home/trust-item";
import { TRUST_ITEM_DEFINITIONS } from "@/config/home-trust";

export async function TrustSection() {
  const t = await getTranslations("trust");

  return (
    <section
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.75rem,3.8vw,2.75rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      aria-labelledby="confiance-heading"
      id="confiance"
    >
      <div className="mx-auto max-w-[1800px]">
        <div className="grid min-w-0 grid-cols-1 gap-10 min-[1024px]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] min-[1024px]:items-start min-[1024px]:gap-x-16 min-[1280px]:gap-x-20">
          <header className="min-w-0">
            <p className="mb-3 text-[0.8rem] font-[740] tracking-[0.02em] text-[#087f78]">
              {t("eyebrow")}
            </p>
            <h2
              className="max-w-[20ch] min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,1.5rem+1.8vw,2.35rem)] leading-[1.14] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
              id="confiance-heading"
            >
              {t("title")}
            </h2>
            <p className="mt-3 max-w-[38rem] text-[1rem] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty] min-[1280px]:text-[clamp(0.94rem,1.1vw,1.02rem)]">
              {t("description")}
            </p>
          </header>

          <ul
            className="m-0 grid list-none grid-cols-1 gap-8 p-0 min-[768px]:grid-cols-2 min-[768px]:gap-x-8 min-[768px]:gap-y-10"
            aria-label={t("eyebrow")}
            role="list"
          >
            {TRUST_ITEM_DEFINITIONS.map((definition) => (
              <TrustItem
                item={{
                  ...definition,
                  title: t(`items.${definition.id}.title`),
                  description: t(`items.${definition.id}.description`),
                }}
                key={definition.id}
              />
            ))}
          </ul>
        </div>

        <p
          className="mt-[clamp(1.75rem,3.4vw,2.5rem)] flex max-w-[46rem] items-start gap-2.5 border-t border-[#142d3212] pt-5 text-[0.84rem] leading-[1.6] text-[#567176] [overflow-wrap:anywhere] [text-wrap:pretty]"
          role="note"
        >
          <Info
            className="mt-0.5 shrink-0 text-[#087f78]"
            aria-hidden="true"
            size={16}
            strokeWidth={1.9}
          />
          <span>{t("note")}</span>
        </p>
      </div>
    </section>
  );
}
