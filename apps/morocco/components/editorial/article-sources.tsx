import { ExternalLink } from "lucide-react";

import type { ArticleSource } from "@/domain/editorial";

export function ArticleSources({
  sources,
  title,
}: {
  sources?: readonly ArticleSource[];
  title: string;
}) {
  if (!sources?.length) return null;

  return (
    <section
      aria-labelledby="article-sources-heading"
      className="mt-12 border-t border-[#142d3218] pt-8"
    >
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-2xl font-semibold tracking-[-0.04em] text-[#171d1f]"
        id="article-sources-heading"
      >
        {title}
      </h2>
      <ol className="mt-4 grid gap-3 ps-5 text-sm leading-6 text-[#567176]">
        {sources.map((source) => (
          <li key={source.url}>
            <a
              className="inline-flex items-start gap-1 font-bold text-[#087f78] underline decoration-[#087f7850] underline-offset-4 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={source.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              {source.title} — {source.organization}
              <ExternalLink
                aria-hidden="true"
                className="mt-1 shrink-0"
                size={14}
              />
            </a>
            {source.publicationDate ? (
              <span> ({source.publicationDate})</span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
