import {
  ArrowUpRight,
  BadgeCheck,
  BedDouble,
  Building2,
  HeartPulse,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import Image from "next/image";

import { HeroSearch } from "@/components/home/hero-search";
import { Link } from "@/i18n/navigation";

export async function HomeHero() {
  const t = await getTranslations("hero");

  return (
    <section
      className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(0.55rem,2vw,1.8rem)] pb-12 "
      aria-labelledby="hero-title"
    >
      <div className="relative isolate mx-auto min-h-[46rem] max-w-[1800px] overflow-clip rounded-[1.5rem] border border-[#9a6a5e17] bg-[linear-gradient(145deg,#fff1df_0%,#f5e7e4_48%,#f3e4f2_100%)] p-4 shadow-[0_26px_75px_rgba(35,65,67,0.1)] min-[641px]:rounded-[2rem] min-[641px]:p-[clamp(1.5rem,3.4vw,3.25rem)] max-[1024px]:min-h-0">
        <div
          className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_82%_20%,rgba(255,255,255,0.8),transparent_20rem)]"
          aria-hidden="true"
        />
        <div
          className="absolute top-[11%] -z-10 size-[min(47rem,54vw)] rounded-full border border-white/60 bg-white/20 shadow-[0_0_0_4rem_rgba(255,255,255,0.1),0_0_0_8rem_rgba(255,255,255,0.06)] -inset-inline-end-[8%] max-[1024px]:top-[42%] max-[1024px]:-inset-inline-end-[20%] max-[1024px]:size-[46rem] max-[640px]:top-[51%] max-[640px]:-inset-inline-end-[61%] max-[640px]:size-[36rem]"
          aria-hidden="true"
        />

        <div className="grid min-h-[37rem] grid-cols-[minmax(0,1.08fr)_minmax(24rem,0.92fr)] items-center gap-[clamp(1.5rem,3.5vw,4rem)] pb-[7.2rem] max-[1279px]:min-h-[35rem] max-[1279px]:grid-cols-[minmax(0,1.06fr)_minmax(20rem,0.84fr)] max-[1279px]:gap-6 max-[1024px]:min-h-0 max-[1024px]:grid-cols-1 max-[1024px]:gap-0 max-[1024px]:pb-0">
          <div className="relative z-10 max-w-[49rem] ps-[clamp(0rem,1vw,0.8rem)] max-[1024px]:max-w-[47rem] max-[1024px]:px-0 max-[1024px]:pt-4 max-[640px]:pt-3">
            <p className="mb-6 inline-flex min-h-[2.35rem] w-fit items-center gap-2 rounded-full border border-[#087f7829] bg-white/75 px-3.5 text-[0.77rem] font-bold tracking-[0.015em] text-[#142d32] shadow-[0_8px_24px_rgba(68,63,64,0.05)] max-[640px]:mb-4 max-[640px]:min-h-[2.15rem] max-[640px]:px-3 max-[640px]:text-[0.68rem]">
              <Sparkles
                className="text-[#d57659]"
                aria-hidden="true"
                size={15}
                strokeWidth={2}
              />
              {t("badge")}
            </p>

            <h1
              id="hero-title"
              className="max-w-[18ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(3.1rem,4.25vw,4.45rem)] leading-[0.98] font-medium tracking-[-0.064em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance] max-[1279px]:text-[clamp(2.9rem,5.1vw,4.15rem)] max-[1024px]:text-[clamp(3rem,8vw,4.6rem)] max-[640px]:max-w-[16ch] max-[640px]:text-[clamp(2.35rem,11vw,3.2rem)] max-[640px]:leading-none max-[640px]:tracking-[-0.057em] max-[376px]:text-[2.18rem]"
            >
              {t.rich("title", {
                highlight: (chunks) => (
                  <span className="font-bold text-[#087f78]">{chunks}</span>
                ),
              })}
            </h1>

            <div className="mt-5 flex items-center gap-3.5 max-[640px]:mt-4 max-[640px]:items-start max-[640px]:gap-2.5">
              <div className="flex shrink-0 ps-1.5" aria-hidden="true">
                <span className="-ms-1.5 grid size-10 place-items-center rounded-full border-[3px] border-[#fff5eded] bg-[#59b9c3] text-white shadow-[0_7px_16px_rgba(67,57,58,0.12)] max-[640px]:size-9">
                  <Stethoscope size={18} strokeWidth={2} />
                </span>
                <span className="-ms-1.5 grid size-10 place-items-center rounded-full border-[3px] border-[#fff5eded] bg-[#42659a] text-white shadow-[0_7px_16px_rgba(67,57,58,0.12)] max-[640px]:size-9">
                  <Building2 size={18} strokeWidth={2} />
                </span>
                <span className="-ms-1.5 grid size-10 place-items-center rounded-full border-[3px] border-[#fff5eded] bg-[#df7f85] text-white shadow-[0_7px_16px_rgba(67,57,58,0.12)] max-[640px]:size-9">
                  <BedDouble size={18} strokeWidth={2} />
                </span>
                <span className="-ms-1.5 grid size-10 place-items-center rounded-full border-[3px] border-[#fff5eded] bg-[#dfa947] text-white shadow-[0_7px_16px_rgba(67,57,58,0.12)] max-[640px]:size-9">
                  <HeartPulse size={18} strokeWidth={2} />
                </span>
              </div>
              <p className="text-[0.77rem] leading-[1.45] text-[#567176] max-[640px]:text-[0.7rem] max-[376px]:hidden">
                <strong className="block font-[740] text-[#142d32]">
                  {t("journeyTitle")}
                </strong>
                {t("journeySubtitle")}
              </p>
            </div>

            <p className="mt-5 max-w-[39rem] text-[clamp(0.96rem,1.18vw,1.08rem)] leading-[1.68] text-[#29464b] max-[640px]:mt-4 max-[640px]:text-[0.94rem] max-[640px]:leading-[1.6]">
              {t("description")}
            </p>

            <div className="mt-6 flex flex-wrap gap-3 max-[640px]:mt-5 max-[640px]:grid max-[640px]:grid-cols-2 max-[640px]:gap-2 max-[376px]:grid-cols-1">
              <Link
                className="inline-flex min-h-[3.15rem] items-center justify-center gap-2 rounded-full border border-[#142d32b8] bg-white/40 px-4.5 text-[0.85rem] font-[730] text-[#142d32] no-underline transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-3 focus-visible:outline-[#087f7875] max-[640px]:min-w-0 max-[640px]:min-h-12 max-[640px]:px-2.5 max-[640px]:text-xs motion-reduce:transform-none motion-reduce:transition-none"
                href="#recherche"
              >
                <Search aria-hidden="true" size={18} strokeWidth={2} />
                {t("explore")}
              </Link>
              <Link
                className="inline-flex min-h-[3.15rem] items-center justify-center gap-2 rounded-full bg-[#171d1f] px-4.5 text-[0.85rem] font-[730] text-white no-underline shadow-[0_12px_25px_rgba(23,29,31,0.17)] transition hover:-translate-y-0.5 hover:bg-[#09645f] hover:shadow-[0_15px_30px_rgba(8,100,95,0.22)] focus-visible:outline-3 focus-visible:outline-[#087f7875] max-[640px]:min-w-0 max-[640px]:min-h-12 max-[640px]:px-2.5 max-[640px]:text-xs motion-reduce:transform-none motion-reduce:transition-none"
                href="#ajouter-activite"
              >
                {t("addActivity")}
                <ArrowUpRight
                  className="rtl:-scale-x-100"
                  aria-hidden="true"
                  size={18}
                  strokeWidth={2}
                />
              </Link>
            </div>

            <p className="mt-4 flex items-center gap-2 text-[0.76rem] font-semibold text-[#567176] max-[640px]:text-[0.69rem]">
              <BadgeCheck
                className="shrink-0 text-[#087f78]"
                aria-hidden="true"
                size={17}
                strokeWidth={2}
              />
              {t("verifiedLine")}
            </p>
          </div>

          <div className="relative min-h-[36rem] self-stretch overflow-clip max-[1024px]:mt-[-1.5rem] max-[1024px]:min-h-[clamp(28rem,64vw,37rem)] max-[640px]:mt-[-0.4rem] max-[640px]:min-h-[25rem]">
            <div
              className="absolute bottom-15 start-1/2 aspect-square w-[min(33rem,38vw)] -translate-x-[46%] rounded-full border border-white/75 bg-[radial-gradient(circle_at_50%_42%,rgba(255,255,255,0.82),rgba(238,216,220,0.3)_58%,rgba(216,233,229,0.48))] shadow-[0_0_0_2.7rem_rgba(255,255,255,0.1),0_28px_60px_rgba(64,68,67,0.1)] rtl:translate-x-[46%] max-[1024px]:bottom-6 max-[1024px]:w-[min(34rem,72vw)] max-[640px]:bottom-5 max-[640px]:w-[23rem]"
              aria-hidden="true"
            />
            <Image
              alt={t("imageAlt")}
              className="z-[2] translate-y-36 scale-[1.34] object-contain object-bottom drop-shadow-[0_24px_24px_rgba(50,54,53,0.16)] max-[1024px]:translate-y-32 max-[1024px]:scale-[1.25] max-[640px]:translate-y-28"
              fill
              priority
              sizes="(max-width: 767px) 88vw, (max-width: 1279px) 42vw, 38vw"
              src="/images/hero-doctor-morocco-v2.png"
            />
            <div className="absolute bottom-[8.6rem] z-[3] flex max-w-64 items-center gap-3 rounded-2xl border border-white/70 bg-white/90 px-3.5 py-3 text-[0.7rem] leading-[1.35] text-[#567176] shadow-[0_14px_34px_rgba(42,58,59,0.14)] backdrop-blur-xl inset-inline-start-0 max-[1024px]:bottom-20 max-[1024px]:inset-inline-start-[6%] max-[640px]:bottom-14 max-[640px]:inset-inline-start-0 max-[640px]:max-w-[calc(100%-1rem)] max-[640px]:px-2.5 max-[640px]:py-2.5">
              <span
                className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-[#087f78] text-white"
                aria-hidden="true"
              >
                <ShieldCheck size={19} strokeWidth={2} />
              </span>
              <span>
                <strong className="mb-0.5 block text-[0.8rem] font-[760] text-[#142d32]">
                  {t("trustTitle")}
                </strong>
                {t("trustText")}
              </span>
            </div>
          </div>
        </div>

        <HeroSearch />
      </div>
    </section>
  );
}
