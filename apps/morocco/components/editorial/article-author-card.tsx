import { ArrowRight, BadgeCheck } from "lucide-react";
import Image from "next/image";

import type { LocalizedEditorialAuthor } from "@/domain/editorial";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export function ArticleAuthorCard({
  author,
  title,
  viewProfile,
}: {
  author: LocalizedEditorialAuthor;
  title: string;
  viewProfile: string;
}) {
  return (
    <section
      aria-labelledby="article-author-heading"
      className="mt-12 rounded-3xl border border-[#142d3218] bg-[#f7faf9] p-[clamp(1.1rem,3vw,2rem)]"
    >
      <p
        className="text-xs font-extrabold tracking-[0.04em] text-[#087f78]"
        id="article-author-heading"
      >
        {title}
      </p>
      <div className="mt-4 flex flex-col gap-4 min-[560px]:flex-row min-[560px]:items-center">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-[#e8f2f0]">
          <Image
            alt={author.photoAlt}
            className="object-cover"
            fill
            sizes="80px"
            src={author.photo.src}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-[#171d1f]">
            {author.displayName}
            {author.verifiedAuthorStatus === "verified" ? (
              <BadgeCheck
                aria-hidden="true"
                className="text-[#087f78]"
                size={18}
              />
            ) : null}
          </h2>
          <p className="mt-0.5 text-sm font-bold text-[#087f78]">
            {author.professionalTitle}
          </p>
          <p className="mt-2 max-w-[62rem] text-sm leading-6 text-[#567176]">
            {author.biography}
          </p>
        </div>
        <Link
          className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] no-underline transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875] min-[560px]:self-center"
          href={pathnames.author(author.slug)}
        >
          {viewProfile}
          <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
        </Link>
      </div>
    </section>
  );
}
