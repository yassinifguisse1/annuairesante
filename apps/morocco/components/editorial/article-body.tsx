import type { ArticleBodyBlock } from "@/domain/editorial";

export function ArticleBody({
  blocks,
}: {
  blocks: readonly ArticleBodyBlock[];
}) {
  return (
    <div className="min-w-0 text-[1rem] leading-[1.8] text-[#29464b] min-[640px]:text-[1.05rem]">
      {blocks.map((block, index) => {
        const key = `${block.type}-${"id" in block ? block.id : index}`;

        if (block.type === "heading") {
          const classes =
            "scroll-mt-28 font-['Figtree_Variable','Avenir_Next',sans-serif] font-semibold tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]";
          return block.level === 2 ? (
            <h2
              className={`${classes} mt-12 text-[clamp(1.55rem,3vw,2.15rem)]`}
              id={block.id}
              key={key}
            >
              {block.text}
            </h2>
          ) : (
            <h3
              className={`${classes} mt-8 text-[clamp(1.25rem,2vw,1.55rem)]`}
              id={block.id}
              key={key}
            >
              {block.text}
            </h3>
          );
        }

        if (block.type === "paragraph") {
          return (
            <p className="mt-5 [text-wrap:pretty]" key={key}>
              {block.text}
            </p>
          );
        }

        if (block.type === "list") {
          const List = block.style === "ordered" ? "ol" : "ul";
          return (
            <List
              className="mt-5 grid gap-2 ps-6 marker:font-bold marker:text-[#087f78]"
              key={key}
            >
              {block.items.map((item) => (
                <li className="ps-1" key={item}>
                  {item}
                </li>
              ))}
            </List>
          );
        }

        if (block.type === "callout") {
          return (
            <aside
              className="mt-7 rounded-2xl border border-[#087f7830] bg-[#eefaf7] p-5"
              key={key}
            >
              <p className="font-extrabold text-[#09645f]">{block.title}</p>
              <p className="mt-1 text-sm leading-6 text-[#29464b] min-[640px]:text-base">
                {block.text}
              </p>
            </aside>
          );
        }

        if (block.type === "quote") {
          return (
            <figure className="mt-7 border-s-4 border-[#ef9a7a] ps-5" key={key}>
              <blockquote className="text-lg leading-8 font-medium text-[#142d32]">
                “{block.text}”
              </blockquote>
              {block.attribution ? (
                <figcaption className="mt-2 text-sm text-[#567176]">
                  — {block.attribution}
                </figcaption>
              ) : null}
            </figure>
          );
        }

        return (
          <div
            className="mt-7 max-w-full overflow-x-auto rounded-2xl border border-[#142d3218]"
            key={key}
          >
            <table className="w-full min-w-[36rem] border-collapse text-start text-sm">
              <caption className="bg-[#f5f8f7] px-4 py-3 text-start font-extrabold text-[#142d32]">
                {block.caption}
              </caption>
              <thead className="bg-[#eefaf7]">
                <tr>
                  {block.columns.map((column) => (
                    <th
                      className="border-t border-[#142d3218] px-4 py-3 text-start font-extrabold text-[#09645f]"
                      key={column}
                      scope="col"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr className="border-t border-[#142d3212]" key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td
                        className="px-4 py-3 align-top text-[#29464b]"
                        key={`${rowIndex}-${cellIndex}`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
