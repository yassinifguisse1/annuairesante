import { ArrowRight, Clock } from "lucide-react";
import Image from "next/image";

import { Link } from "@/i18n/navigation";

export type GuideCardItem = {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  readingTime: string;
  href: string;
  image: {
    src: string;
    alt: string;
  };
};

export type GuideCardCopy = {
  readGuideLabel: string;
};

export type GuideCardProps = {
  guide: GuideCardItem;
  copy: GuideCardCopy;
};

export function GuideCard({ guide, copy }: GuideCardProps) {
  return (
    <article className="group/guide relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.15rem] border border-[#142d3214] bg-white shadow-[0_1px_0_rgba(20,45,50,0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#087f7859] hover:shadow-[0_16px_36px_rgba(35,65,67,0.1)] has-[a[data-guide]:focus-visible]:outline-3 has-[a[data-guide]:focus-visible]:outline-offset-2 has-[a[data-guide]:focus-visible]:outline-[#087f7875] motion-reduce:transform-none motion-reduce:transition-none min-[1180px]:group-not-first/guide-item:flex-row">
      <div
        className="relative aspect-[16/10] overflow-hidden bg-[#eef4f3] min-[1180px]:group-first/guide-item:aspect-auto min-[1180px]:group-first/guide-item:min-h-[18rem] min-[1180px]:group-first/guide-item:flex-1 min-[1180px]:group-not-first/guide-item:aspect-auto min-[1180px]:group-not-first/guide-item:h-auto min-[1180px]:group-not-first/guide-item:w-[44%] min-[1180px]:group-not-first/guide-item:min-h-[13.75rem] min-[1180px]:group-not-first/guide-item:flex-none"
        data-cover=""
      >
        <Image
          alt={guide.image.alt}
          className="object-cover transition-transform duration-500 ease-out group-hover/guide:scale-[1.04] motion-reduce:transition-none"
          fill
          sizes="(max-width: 767px) 100vw, (max-width: 1179px) 50vw, 42vw"
          src={guide.image.src}
        />
      </div>

      <div className="flex flex-1 flex-col px-4 py-4 min-[641px]:px-[1.15rem] min-[641px]:py-5 min-[1180px]:group-first/guide-item:flex-none">
        <p className="text-[0.72rem] font-[740] tracking-[0.01em] text-[#087f78]">
          {guide.category}
        </p>
        <h3 className="mt-1.5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.12rem] leading-snug font-[650] tracking-[-0.035em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance] min-[1180px]:group-first/guide-item:text-[clamp(1.28rem,1.6vw,1.55rem)] min-[1180px]:group-first/guide-item:tracking-[-0.04em]">
          <Link
            className="text-inherit no-underline before:absolute before:inset-0 before:z-[1] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            data-guide=""
            href={guide.href}
          >
            {guide.title}
          </Link>
        </h3>
        <p className="mt-2 max-w-[42ch] text-[0.88rem] leading-[1.55] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty] min-[1180px]:group-first/guide-item:text-[0.94rem]">
          {guide.excerpt}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <p className="flex min-w-0 items-center gap-1.5 text-[0.75rem] font-[650] text-[#567176]">
            <Clock
              className="shrink-0 text-[#087f78]"
              aria-hidden="true"
              size={14}
              strokeWidth={2}
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {guide.readingTime}
            </span>
          </p>
          <span className="relative z-[1] inline-flex items-center gap-1.5 text-[0.84rem] font-[740] text-[#087f78] transition-[color,gap] duration-200 group-hover/guide:gap-2 group-hover/guide:text-[#09645f] motion-reduce:transition-none">
            {copy.readGuideLabel}
            <ArrowRight
              className="rtl:rotate-180"
              aria-hidden="true"
              size={16}
              strokeWidth={2}
            />
          </span>
        </div>
      </div>
    </article>
  );
}
