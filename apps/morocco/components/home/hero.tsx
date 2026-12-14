import { ArrowUpRight, BadgeCheck, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Image from "next/image";

import { HeroSearch } from "@/components/home/hero-search";
import { Link } from "@/i18n/navigation";

/**
 * Search-first hero: one clear promise, the search right under it, and a
 * single portrait on wide screens. Everything a visitor needs to start sits
 * in the first viewport without overlapping layers.
 */
export async function HomeHero() {
  const t = await getTranslations("hero");

  return (
    <section
      aria-labelledby="hero-title"
      className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(0.75rem,2vw,1.5rem)] pb-12"
    >
      <div className="relative isolate mx-auto max-w-[1800px] overflow-clip rounded-[1.75rem] bg-[linear-gradient(150deg,#f1f8f6_0%,#f7faf8_45%,#fdf6ee_100%)] shadow-[0_0_0_1px_rgba(20,45,50,0.06),0_24px_60px_-30px_rgba(20,60,58,0.25)] min-[641px]:rounded-[2.25rem]">
        <div
          aria-hidden="true"
          className="absolute -top-40 -start-32 -z-10 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(8,127,120,0.10),rgba(8,127,120,0)_68%)]"
        />

        <div className="grid items-stretch min-[1024px]:grid-cols-[minmax(0,1.15fr)_minmax(22rem,0.85fr)]">
          <div className="flex min-w-0 flex-col justify-center px-[clamp(1.1rem,4vw,3.75rem)] pt-[clamp(1.75rem,5vw,4rem)] pb-[clamp(1.5rem,4vw,3.5rem)]">
            <p className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[0.78rem] font-semibold text-[#29464b] shadow-[0_0_0_1px_rgba(20,45,50,0.08)]">
              <BadgeCheck
                aria-hidden="true"
                className="text-[#087f78]"
                size={15}
                strokeWidth={2}
              />
              {t("badge")}
            </p>

            <h1
              className="mt-5 max-w-[20ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4.2vw,3.7rem)] leading-[1.04] font-semibold tracking-[-0.045em] text-[#11201f] [text-wrap:balance]"
              id="hero-title"
            >
              {t.rich("title", {
                highlight: (chunks) => (
                  <span className="text-[#087f78]">{chunks}</span>
                ),
              })}
            </h1>

            <p className="mt-4 max-w-[38rem] text-[clamp(1rem,1.2vw,1.1rem)] leading-7 text-[#3b5559] [text-wrap:pretty]">
              {t("description")}
            </p>

            <HeroSearch />

            <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.85rem] text-[#567176]">
              {t("providerPrompt")}
              <Link
                className="inline-flex items-center gap-1 font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                href="#ajouter-activite"
              >
                {t("addActivity")}
                <ArrowUpRight
                  aria-hidden="true"
                  className="rtl:-scale-x-100"
                  size={15}
                  strokeWidth={2}
                />
              </Link>
            </p>
          </div>

          {/* Portrait only where there is room beside the search. */}
          <div className="relative hidden min-h-[34rem] min-[1024px]:block">
            <div
              aria-hidden="true"
              className="absolute inset-x-[8%] top-[10%] bottom-0 rounded-t-full bg-[linear-gradient(180deg,#d9eeea_0%,#cfe8e3_55%,#c3e1db_100%)]"
            />
            <Image
              alt={t("imageAlt")}
              className="object-contain object-bottom"
              fill
              priority
              sizes="(max-width: 1023px) 0px, 36vw"
              src="/images/hero-doctor-morocco-v2.png"
            />
            <div className="absolute bottom-[14%] start-[2%] z-10 flex max-w-64 items-center gap-3 rounded-2xl bg-white/95 px-3.5 py-3 shadow-[0_0_0_1px_rgba(20,45,50,0.06),0_16px_36px_-12px_rgba(20,50,50,0.28)] backdrop-blur">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#087f78] text-white"
              >
                <ShieldCheck size={19} strokeWidth={2} />
              </span>
              <span className="text-[0.78rem] leading-5 text-[#567176]">
                <strong className="block text-[0.85rem] font-semibold text-[#142d32]">
                  {t("trustTitle")}
                </strong>
                {t("trustText")}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
