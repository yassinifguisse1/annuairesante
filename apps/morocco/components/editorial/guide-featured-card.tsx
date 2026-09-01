import { ArrowRight, Clock } from "lucide-react";
import Image from "next/image";

import type { LocalizedGuideArticle } from "@/domain/editorial";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export function GuideFeaturedCard({
  article,
  labels,
}: {
  article: LocalizedGuideArticle;
  labels: { featured: string; read: string; minutes: string };
}) {
  return (
    <article className="group relative grid min-w-0 overflow-hidden rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#142d3214] bg-white shadow-[0_22px_55px_rgba(35,65,67,0.1)] min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
      <div className="relative aspect-[16/10] min-h-64 overflow-hidden bg-[#eef4f3] min-[900px]:aspect-auto">
        <Image
          alt={article.image.alt}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025] motion-reduce:transition-none"
          fill
          loading="eager"
          priority
          sizes="(max-width: 899px) 100vw, 58vw"
          src={article.image.src}
        />
      </div>
      <div className="flex min-w-0 flex-col justify-center p-[clamp(1.25rem,4vw,3.5rem)]">
        <p className="text-xs font-extrabold tracking-[0.04em] text-[#087f78]">
          {labels.featured} · {article.category.name}
        </p>
        <h2 className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.65rem,3.4vw,3rem)] leading-[1.05] font-semibold tracking-[-0.055em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]">
          <Link
            className="text-inherit no-underline before:absolute before:inset-0 focus-visible:outline-3 focus-visible:outline-offset-[-5px] focus-visible:outline-[#087f7875]"
            href={pathnames.guide(article.slug)}
          >
            {article.title}
          </Link>
        </h2>
        <p className="mt-4 max-w-[48ch] text-[0.98rem] leading-7 text-[#29464b] [text-wrap:pretty]">
          {article.excerpt}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#142d3212] pt-5 text-sm font-bold">
          <span className="inline-flex items-center gap-2 text-[#567176]">
            <Clock aria-hidden="true" className="text-[#087f78]" size={17} />
            {labels.minutes.replace(
              "{count}",
              String(article.readingTimeMinutes),
            )}
          </span>
          <span className="inline-flex items-center gap-2 text-[#087f78]">
            {labels.read}
            <ArrowRight
              aria-hidden="true"
              className="rtl:rotate-180"
              size={17}
            />
          </span>
        </div>
      </div>
    </article>
  );
}
