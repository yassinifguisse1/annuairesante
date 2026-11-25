import type { ReactNode } from "react";

import { cardClassName } from "@/components/workspace/workspace-styles";

export function DashboardHeading({ title, type }: { title: string; type: string }) {
  return (
    <header className="border-s-4 border-[#15857a] py-1 ps-4 sm:ps-5">
      <p className="text-sm font-semibold wrap-anywhere text-[#50676b]"><bdi>{type}</bdi></p>
      <h1 className="mt-1 ltr:font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.85rem,4vw,2.6rem)] leading-tight font-semibold wrap-anywhere text-[#142d32] ltr:tracking-tight">
        <bdi>{title}</bdi>
      </h1>
    </header>
  );
}

export function DashboardSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className={cardClassName}>
      <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.25rem] font-medium tracking-[-0.03em] text-[#171d1f]">
        {title}
      </h2>
      {description ? (
        <p className="mt-1.5 text-sm leading-6 text-[#567176]">{description}</p>
      ) : null}
      <div className="mt-5 grid gap-4">{children}</div>
    </section>
  );
}
