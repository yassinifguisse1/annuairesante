import type { ArticleBodyBlock } from "@/domain/editorial";

export function ArticleTableOfContents({
  blocks,
  title,
}: {
  blocks: readonly ArticleBodyBlock[];
  title: string;
}) {
  const headings = blocks.filter(
    (block): block is Extract<ArticleBodyBlock, { type: "heading" }> =>
      block.type === "heading",
  );

  if (headings.length < 3) return null;

  const list = (
    <ol className="mt-3 grid list-none gap-2 p-0 text-sm leading-5">
      {headings.map((heading) => (
        <li
          className={heading.level === 3 ? "ps-4" : undefined}
          key={heading.id}
        >
          <a
            className="inline-flex min-h-8 items-center text-[#567176] no-underline transition-colors hover:text-[#087f78] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            href={`#${heading.id}`}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <details className="rounded-2xl border border-[#142d3218] bg-white p-4 min-[1024px]:hidden">
        <summary className="cursor-pointer font-extrabold text-[#142d32]">
          {title}
        </summary>
        {list}
      </details>
      <nav
        aria-label={title}
        className="sticky top-24 hidden rounded-2xl border border-[#142d3218] bg-white p-5 shadow-[0_14px_30px_rgba(35,65,67,0.06)] min-[1024px]:block"
      >
        <p className="font-extrabold text-[#142d32]">{title}</p>
        {list}
      </nav>
    </>
  );
}
