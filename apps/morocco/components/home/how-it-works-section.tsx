import { getTranslations } from "next-intl/server";

import { ProcessStep } from "@/components/home/process-step";
import { HOW_IT_WORKS_STEP_DEFINITIONS } from "@/config/home-how-it-works";

export async function HowItWorksSection() {
  const t = await getTranslations("howItWorks");

  return (
    <section
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3.2vw,2.25rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      aria-labelledby="comment-ca-marche-heading"
      id="comment-ca-marche"
    >
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-[clamp(1.75rem,3.4vw,2.65rem)]">
          <p className="mb-3 text-[0.8rem] font-[740] tracking-[0.02em] text-[#087f78]">
            {t("eyebrow")}
          </p>
          <h2
            className="max-w-[22ch] min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.7vw,2.35rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
            id="comment-ca-marche-heading"
          >
            {t("title")}
          </h2>
          <p className="mt-3 max-w-[42rem] text-[clamp(0.94rem,1.1vw,1.02rem)] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
            {t("description")}
          </p>
        </header>

        <ol
          className="m-0 grid list-none grid-cols-1 gap-0 p-0 min-[768px]:grid-cols-2 min-[768px]:gap-x-8 min-[768px]:gap-y-10 min-[1180px]:grid-cols-4 min-[1180px]:gap-x-6 min-[1180px]:gap-y-0"
          aria-label={t("title")}
          role="list"
        >
          {HOW_IT_WORKS_STEP_DEFINITIONS.map((definition) => (
            <ProcessStep
              key={definition.id}
              step={{
                ...definition,
                number: t(`steps.${definition.id}.number`),
                title: t(`steps.${definition.id}.title`),
                description: t(`steps.${definition.id}.description`),
              }}
            />
          ))}
        </ol>
      </div>
    </section>
  );
}
